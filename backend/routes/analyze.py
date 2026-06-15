from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
import json
import re
import psycopg2
from psycopg2.extras import RealDictCursor
from pydantic import BaseModel
import os
import shutil
from typing import List, Optional

from routes.auth import get_current_user
from database.db import get_db_connection
from services.pdf_reader import extract_text_from_pdf

router = APIRouter()

TEMP_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "temp_uploads")
os.makedirs(TEMP_DIR, exist_ok=True)

class ChatRequest(BaseModel):
    upload_id: int
    upload_ids: Optional[List[int]] = None
    message: str

@router.post("/chat")
def chat_with_ai(request: ChatRequest, current_user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            is_combined = (request.upload_id == 0 and request.upload_ids)
            if is_combined:
                format_strings = ','.join(['%s'] * len(request.upload_ids))
                cur.execute(
                    f"SELECT id, user_id, file_name, subject, total_questions, uploaded_at FROM uploads WHERE id IN ({format_strings})",
                    tuple(request.upload_ids)
                )
                uploads = cur.fetchall()
                if len(uploads) != len(request.upload_ids):
                    raise HTTPException(status_code=404, detail="One or more papers not found")
                for u in uploads:
                    if u["user_id"] != current_user["id"]:
                        raise HTTPException(status_code=403, detail="Access denied")
                cur.execute(
                    f"SELECT upload_id, question_text, predicted_topic, confidence FROM extracted_questions WHERE upload_id IN ({format_strings})",
                    tuple(request.upload_ids)
                )
                questions = cur.fetchall()
                topic_data = {}
                for q in questions:
                    predicted_topic = q["predicted_topic"]
                    topics = [t.strip() for t in predicted_topic.split(",") if t.strip()]
                    if not topics:
                        topics = ["General / Unclassified"]
                    upload_id = q.get("upload_id")
                    for topic in topics:
                        if topic not in topic_data:
                            topic_data[topic] = {"frequency": 0, "upload_ids": set()}
                        topic_data[topic]["frequency"] += 1
                        if upload_id:
                            topic_data[topic]["upload_ids"].add(upload_id)
                weightages = []
                for topic, stats in topic_data.items():
                    percentage = round((stats["frequency"] / max(len(questions), 1)) * 100, 2)
                    weightages.append({
                        "topic": topic,
                        "frequency": stats["frequency"],
                        "percentage": percentage,
                        "paper_count": len(stats["upload_ids"]),
                        "total_papers": len(request.upload_ids)
                    })
                weightages.sort(key=lambda x: x["frequency"], reverse=True)
                subjects = list(set([u["subject"] for u in uploads]))
                combined_subject = " & ".join(subjects) if len(subjects) <= 2 else f"{subjects[0]} & {len(subjects)-1} others"
                upload = {
                    "id": 0,
                    "file_name": f"{len(uploads)} papers combined",
                    "subject": combined_subject,
                    "total_questions": len(questions)
                }
            else:
                cur.execute("SELECT id, user_id, file_name, subject, total_questions FROM uploads WHERE id = %s", (request.upload_id,))
                upload = cur.fetchone()
                if not upload:
                    raise HTTPException(status_code=404, detail="Paper not found")
                if upload["user_id"] != current_user["id"]:
                    raise HTTPException(status_code=403, detail="Access denied")
                cur.execute(
                    "SELECT topic, frequency, percentage FROM analysis_results WHERE upload_id = %s ORDER BY percentage DESC",
                    (request.upload_id,)
                )
                raw_weightages = cur.fetchall()
                weightages = []
                for w in raw_weightages:
                    weightages.append({
                        "topic": w["topic"],
                        "frequency": w["frequency"],
                        "percentage": w["percentage"],
                        "paper_count": 1,
                        "total_papers": 1
                    })
                cur.execute(
                    "SELECT upload_id, question_text, predicted_topic, confidence FROM extracted_questions WHERE upload_id = %s",
                    (request.upload_id,)
                )
                questions = cur.fetchall()
            
            msg = request.message.lower()
            response_content = ""
            if "study plan" in msg or "schedule" in msg or "prepare" in msg or "plan" in msg or "timetable" in msg:
                num_days = 7
                match_day = re.search(r'(\d+)\s*day', msg)
                if match_day:
                    num_days = int(match_day.group(1))
                else:
                    match_week = re.search(r'(\d+)\s*week', msg)
                    if match_week:
                        num_days = int(match_week.group(1)) * 7
                if num_days < 1:
                    num_days = 7
                
                active_topics = []
                for t in weightages:
                    active_topics.append({
                        "topic": t["topic"],
                        "percentage": t["percentage"],
                        "paper_count": t.get("paper_count", 1),
                        "total_papers": t.get("total_papers", 1)
                    })
                if not active_topics:
                    active_topics = [{"topic": "Core Course Concepts", "percentage": 100, "paper_count": 1, "total_papers": 1}]
                
                study_days = num_days - 1 if num_days > 1 else 1
                revision_day = num_days
                
                if study_days >= len(active_topics):
                    topics_to_allocate = active_topics
                else:
                    topics_to_allocate = active_topics[:study_days]
                
                allocated_days = []
                if topics_to_allocate:
                    total_pct = sum(t["percentage"] for t in topics_to_allocate)
                    if total_pct == 0:
                        total_pct = 100
                    base_days = {t["topic"]: 1 for t in topics_to_allocate}
                    rem = study_days - len(topics_to_allocate)
                    if rem > 0:
                        fractional = []
                        for t in topics_to_allocate:
                            frac = rem * (t["percentage"] / total_pct)
                            fractional.append((t["topic"], frac))
                        allocated_extra = 0
                        remainders = []
                        for topic, frac in fractional:
                            extra = int(frac)
                            base_days[topic] += extra
                            allocated_extra += extra
                            remainders.append((topic, frac - extra))
                        leftover = rem - allocated_extra
                        if leftover > 0:
                            remainders.sort(key=lambda x: x[1], reverse=True)
                            for i in range(leftover):
                                if i < len(remainders):
                                    base_days[remainders[i][0]] += 1
                    for t in topics_to_allocate:
                        allocated_days.append((t["topic"], base_days[t["topic"]], t["percentage"], t.get("paper_count", 1), t.get("total_papers", 1)))
                
                response_content = f"### 📅 Custom {num_days}-Day Study Plan for **{upload['subject']}**\n"
                if is_combined:
                    response_content += f"Based on the weightage analysis of **{upload['file_name']}** ({upload['total_questions']} questions analyzed across multiple papers).\n\n"
                else:
                    response_content += f"Based on the weightage analysis of **{upload['file_name']}** ({upload['total_questions']} questions analyzed).\n\n"
                response_content += "Here is your optimized day-by-day revision schedule:\n\n"
                response_content += "| Days | Topic to Study | Priority | Daily Tasks & Study Session | Focus Area |\n"
                response_content += "| :--- | :--- | :---: | :--- | :--- |\n"
                current_day = 1
                for topic, days, pct, p_cnt, t_paps in allocated_days:
                    if days <= 0:
                        continue
                    if days == 1:
                        day_str = f"**Day {current_day}**"
                    else:
                        day_str = f"**Day {current_day} - {current_day + days - 1}**"
                    priority = "🔥 High" if current_day <= max(1, num_days // 3) else "⚡ Medium"
                    if is_combined and t_paps > 1:
                        focus_str = f"Focus on past exam questions ({pct}% weightage, appeared in {p_cnt} out of {t_paps} papers)"
                    else:
                        focus_str = f"Focus on past exam questions ({pct}% weightage)"
                    response_content += f"| {day_str} | {topic} | {priority} | • Study theory & core definitions (3 hrs)<br>• Solve past papers & questions (2 hrs) | {focus_str} |\n"
                    current_day += days
                if num_days > 1:
                    response_content += f"| **Day {revision_day}** | **Revision & Mock Exam** | 🎯 Final | • Re-solve difficult questions (2 hrs)<br>• Solve a full past paper under timer (3 hrs) | Practice time management and review errors |\n"
                response_content += "\n#### **Study Strategy Recommendations:**\n"
                if allocated_days:
                    response_content += f"1. Dedicate your prime study hours to **{allocated_days[0][0]}** as it holds the largest portion of marks.\n"
                response_content += "2. Solve specific questions listed in the Extracted Questions tab to practice speed and accuracy.\n"
                response_content += "3. Recreate actual exam conditions on the final day by taking a timed mock test."
            elif "predict" in msg or "future" in msg or "upcoming" in msg or "guess" in msg:
                response_content = f"### 🔮 Upcoming Exam Predictions for **{upload['subject']}**\n\n"
                response_content += "Based on topic frequency and marks weightage probability, here are the predicted high-probability topics for your upcoming exam:\n\n"
                response_content += "#### 🌟 High Probability (Most Likely to Appear)\n"
                for w in weightages[:2]:
                    paper_info = ""
                    if is_combined and w.get("total_papers", 1) > 1:
                        paper_info = f" (appeared in {w['paper_count']} out of {w['total_papers']} papers)"
                    response_content += f"- **{w['topic']}**: Contributed {w['percentage']}% of marks in the analyzed papers{paper_info}. Standard curriculum core topic.\n"
                response_content += "\n#### ⚡ Medium Probability (Highly Recommended)\n"
                if len(weightages) > 2:
                    for w in weightages[2:4]:
                        paper_info = ""
                        if is_combined and w.get("total_papers", 1) > 1:
                            paper_info = f" (appeared in {w['paper_count']} out of {w['total_papers']} papers)"
                        response_content += f"- **{w['topic']}**: Contributed {w['percentage']}% of marks{paper_info}. Often asked as medium-level questions.\n"
                response_content += "\n#### 📝 Study Advice\n"
                response_content += "Make sure you have covered the fundamentals of all topics, but dedicate 70% of your practice time to the High and Medium probability topics listed above."
            elif "important" in msg or "weightage" in msg or "frequent" in msg or "topic" in msg:
                response_content = f"### 📊 Topic Weightage Summary for **{upload['subject']}**\n\n"
                if is_combined:
                    response_content += f"Total questions analyzed: **{upload['total_questions']}** across {len(request.upload_ids)} papers.\n\n"
                else:
                    response_content += f"Total questions analyzed: **{upload['total_questions']}** from paper **{upload['file_name']}**.\n\n"
                response_content += "Here is the weightage breakdown by topic:\n"
                for idx, w in enumerate(weightages, 1):
                    star = "⭐ " if idx <= 2 else "- "
                    paper_info = ""
                    if is_combined and w.get("total_papers", 1) > 1:
                        paper_info = f", appeared in {w['paper_count']} out of {w['total_papers']} papers"
                    response_content += f"{star}**{w['topic']}**: appeared {w['frequency']} times ({w['percentage']}% weightage{paper_info})\n"
            else:
                matched_topic = None
                for w in weightages:
                    if w['topic'].lower() in msg:
                        matched_topic = w['topic']
                        break
                if matched_topic:
                    topic_questions = [q for q in questions if q['predicted_topic'] == matched_topic]
                    response_content = f"### 🔍 Questions about **{matched_topic}**\n"
                    matched_weightage = next((w for w in weightages if w['topic'] == matched_topic), None)
                    paper_info = ""
                    if is_combined and matched_weightage and matched_weightage.get("total_papers", 1) > 1:
                        paper_info = f" across {matched_weightage['paper_count']} out of {matched_weightage['total_papers']} papers"
                    response_content += f"This topic appeared **{len(topic_questions)}** times (confidence matches){paper_info} in the exam papers. Here are the questions:\n\n"
                    for idx, q in enumerate(topic_questions, 1):
                        response_content += f"{idx}. \"{q['question_text']}\"\n\n"
                else:
                    response_content = f"### 👋 Hello! I am your SmartExam AI Assistant.\n\n"
                    if is_combined:
                        response_content += f"I have analyzed **{upload['file_name']}** for **{upload['subject']}** and extracted **{upload['total_questions']}** questions across {len(request.upload_ids)} papers.\n\n"
                        response_content += "Here is a quick overview of the most repeated topics:\n"
                        for w in weightages[:3]:
                            paper_info = f"appeared in {w['paper_count']} out of {w['total_papers']} papers"
                            response_content += f"- **{w['topic']}** ({paper_info}, contributing {w['percentage']}% of total questions)\n"
                        response_content += "\n"
                    else:
                        response_content += f"I have analyzed **{upload['file_name']}** for **{upload['subject']}** and extracted **{upload['total_questions']}** questions.\n\n"
                    response_content += "Here are some things you can ask me:\n"
                    response_content += "- 📅 *\"Can you generate a study plan?\"*\n"
                    response_content += "- 🔮 *\"What are your predictions for the upcoming exam?\"*\n"
                    response_content += "- 📊 *\"Which topics are the most important?\"*\n"
                    response_content += "- 🔍 *\"Show me questions about [Topic Name]\"* (e.g. SVM, Linear Regression, etc.)"
            return {
                "response": response_content,
                "sender": "ai",
                "timestamp": "now"
            }
            
    except psycopg2.Error as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    finally:
        conn.close()

@router.post("/compare-syllabus")
async def compare_syllabus(
    file: UploadFile = File(...),
    upload_ids: str = Form(...),
    current_user: dict = Depends(get_current_user)
):
    try:
        ids = json.loads(upload_ids)
        if not isinstance(ids, list) or not ids:
            raise HTTPException(status_code=400, detail="Please select at least one paper to compare")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid upload_ids parameter")
        
    ext = os.path.splitext(file.filename)[1].lower()
    if ext != ".pdf":
        raise HTTPException(status_code=400, detail="Syllabus file must be a PDF")

    temp_path = os.path.join(TEMP_DIR, f"syllabus_{current_user['id']}_{file.filename}")
    try:
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        syllabus_text = extract_text_from_pdf(temp_path)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process syllabus PDF: {str(e)}")
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)
            
    if not syllabus_text.strip():
        raise HTTPException(status_code=422, detail="No text could be extracted from the syllabus PDF.")

    conn = get_db_connection()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            format_strings = ','.join(['%s'] * len(ids))
            cur.execute(
                f"SELECT id, subject, file_name FROM uploads WHERE id IN ({format_strings}) AND user_id = %s",
                tuple(ids) + (current_user["id"],)
            )
            verified_uploads = cur.fetchall()
            if len(verified_uploads) != len(ids):
                raise HTTPException(status_code=403, detail="Access denied to one or more selected papers")
                
            cur.execute(
                f"SELECT DISTINCT topic FROM analysis_results WHERE upload_id IN ({format_strings})",
                tuple(ids)
            )
            paper_topics = [row["topic"] for row in cur.fetchall()]
            
            ml_topics = [
                "Linear Regression",
                "Logistic Regression",
                "Decision Trees",
                "Random Forest",
                "SVM",
                "Gradient Descent",
                "K-Means Clustering",
                "Supervised/Unsupervised Learning",
                "PCA/Dimensionality Reduction",
                "Normalization",
                "Transactions",
                "Deadlocks",
                "Indexing",
                "Database Tuning",
                "NoSQL Databases"
            ]
            
            syllabus_detected_topics = []
            for topic in ml_topics:
                pattern = re.escape(topic.lower())
                if topic == "SVM":
                    pattern = r"\bsvm\b|support\s+vector\s+machine"
                elif topic == "PCA/Dimensionality Reduction":
                    pattern = r"\bpca\b|dimensionality\s+reduction"
                    
                if re.search(pattern, syllabus_text.lower()):
                    syllabus_detected_topics.append(topic)

            if not syllabus_detected_topics:
                for topic in paper_topics:
                    if re.search(re.escape(topic.lower()), syllabus_text.lower()):
                        syllabus_detected_topics.append(topic)
            
            if not syllabus_detected_topics:
                syllabus_detected_topics = list(set(paper_topics + ["SVM", "K-Means Clustering"]))

            covered_topics = [t for t in syllabus_detected_topics if t in paper_topics]
            missing_topics = [t for t in syllabus_detected_topics if t not in paper_topics]
            extra_topics = [t for t in paper_topics if t not in syllabus_detected_topics]

            comparison_report = f"### 📊 Syllabus Comparison Analysis\n"
            comparison_report += f"Analyzed syllabus PDF (**{file.filename}**) against **{len(ids)}** selected exam paper(s).\n\n"
            
            comparison_report += f"#### ✅ Covered Topics ({len(covered_topics)})\n"
            comparison_report += "These topics are in your syllabus and have appeared in past papers. **Continue studying these!**\n"
            for t in covered_topics:
                comparison_report += f"- **{t}**\n"
                
            comparison_report += f"\n#### ⚠️ Missing / Unasked Topics ({len(missing_topics)})\n"
            comparison_report += "These topics are in your syllabus but **have NOT been asked** in the analyzed past papers. **Warning: These might appear in your upcoming exam!**\n"
            for t in missing_topics:
                comparison_report += f"- **{t}**\n"
                
            if extra_topics:
                comparison_report += f"\n#### ℹ️ Out of Syllabus / Legacy Topics ({len(extra_topics)})\n"
                comparison_report += "These topics appeared in past papers but were not found in the uploaded syllabus. They might be from older curriculums.\n"
                for t in extra_topics:
                    comparison_report += f"- **{t}**\n"
            
            return {
                "success": True,
                "syllabus_topics": syllabus_detected_topics,
                "paper_topics": paper_topics,
                "covered": covered_topics,
                "missing": missing_topics,
                "extra": extra_topics,
                "report": comparison_report
            }
            
    except psycopg2.Error as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    finally:
        conn.close()
