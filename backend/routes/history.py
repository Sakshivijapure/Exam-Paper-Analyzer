from fastapi import APIRouter, Depends, HTTPException, status, Query
import psycopg2
from psycopg2.extras import RealDictCursor
from typing import List

from routes.auth import get_current_user
from database.db import get_db_connection

router = APIRouter()

@router.get("")
def get_history(current_user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                "SELECT id, file_name, subject, total_questions, uploaded_at FROM uploads WHERE user_id = %s ORDER BY uploaded_at DESC",
                (current_user["id"],)
            )
            uploads = cur.fetchall()
            return [dict(row) for row in uploads]
    except psycopg2.Error as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {str(e)}"
        )
    finally:
        conn.close()

@router.get("/aggregate")
def get_aggregated_details(ids: List[int] = Query(...), current_user: dict = Depends(get_current_user)):
    if not ids:
        raise HTTPException(status_code=400, detail="No paper IDs provided")
    conn = get_db_connection()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            format_strings = ",".join(["%s"] * len(ids))
            cur.execute(
                f"SELECT id, user_id, file_name, subject, total_questions, uploaded_at FROM uploads WHERE id IN ({format_strings})",
                tuple(ids)
            )
            uploads = cur.fetchall()
            if len(uploads) != len(ids):
                raise HTTPException(status_code=404, detail="One or more selected papers not found")
            for upload in uploads:
                if upload["user_id"] != current_user["id"]:
                    raise HTTPException(status_code=403, detail="Access denied to one or more selected papers")
            
            cur.execute(
                f"SELECT id, upload_id, question_text, predicted_topic, confidence, created_at FROM extracted_questions WHERE upload_id IN ({format_strings}) ORDER BY id ASC",
                tuple(ids)
            )
            questions = [dict(q) for q in cur.fetchall()]
            
            total_questions = len(questions)
            topic_data = {}
            for q in questions:
                predicted_topic = q.get("predicted_topic", "General / Unclassified")
                topics = [t.strip() for t in predicted_topic.split(",") if t.strip()]
                if not topics:
                    topics = ["General / Unclassified"]
                upload_id = q.get("upload_id")
                for topic in topics:
                    if topic not in topic_data:
                        topic_data[topic] = {
                            "frequency": 0,
                            "upload_ids": set()
                        }
                    topic_data[topic]["frequency"] += 1
                    if upload_id:
                        topic_data[topic]["upload_ids"].add(upload_id)
                
            weightages = []
            for topic, stats in topic_data.items():
                percentage = round((stats["frequency"] / max(total_questions, 1)) * 100, 2)
                weightages.append({
                    "topic": topic,
                    "frequency": stats["frequency"],
                    "percentage": percentage,
                    "paper_count": len(stats["upload_ids"]),
                    "total_papers": len(ids)
                })
            weightages.sort(key=lambda x: x["frequency"], reverse=True)
            
            subjects = list(set([u["subject"] for u in uploads]))
            combined_subject = " & ".join(subjects) if len(subjects) <= 2 else f"{subjects[0]} & {len(subjects)-1} others"
            
            combined_upload = {
                "id": 0,
                "file_name": f"{len(uploads)} papers combined",
                "subject": combined_subject,
                "total_questions": total_questions,
                "uploaded_at": uploads[0]["uploaded_at"] if uploads else None
            }
            return {
                "upload": combined_upload,
                "questions": questions,
                "weightages": weightages
            }
    except psycopg2.Error as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    finally:
        conn.close()

@router.get("/{upload_id}")
def get_upload_details(upload_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute(
                "SELECT id, user_id, file_name, subject, total_questions, uploaded_at FROM uploads WHERE id = %s",
                (upload_id,)
            )
            upload = cur.fetchone()
            if not upload:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Upload not found"
                )
                
            if upload["user_id"] != current_user["id"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Access denied"
                )
                
            cur.execute(
                "SELECT id, question_text, predicted_topic, confidence, created_at FROM extracted_questions WHERE upload_id = %s ORDER BY id ASC",
                (upload_id,)
            )
            questions = cur.fetchall()
            
            cur.execute(
                "SELECT id, topic, frequency, percentage FROM analysis_results WHERE upload_id = %s ORDER BY percentage DESC",
                (upload_id,)
            )
            weightages = cur.fetchall()
            
            return {
                "upload": dict(upload),
                "questions": [dict(q) for q in questions],
                "weightages": [dict(w) for w in weightages]
            }
    except psycopg2.Error as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {str(e)}"
        )
    finally:
        conn.close()

@router.delete("/{upload_id}")
def delete_upload(upload_id: int, current_user: dict = Depends(get_current_user)):
    conn = get_db_connection()
    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute("SELECT user_id FROM uploads WHERE id = %s", (upload_id,))
            upload = cur.fetchone()
            if not upload:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Upload not found"
                )
            if upload["user_id"] != current_user["id"]:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Access denied"
                )
                
            cur.execute("DELETE FROM uploads WHERE id = %s", (upload_id,))
            conn.commit()
            return {"success": True, "message": "Upload and all associated analysis deleted successfully"}
    except psycopg2.Error as e:
        conn.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {str(e)}"
        )
    finally:
        conn.close()
