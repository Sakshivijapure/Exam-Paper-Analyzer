from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, status
import shutil
import os
import psycopg2
from psycopg2.extras import RealDictCursor

from routes.auth import get_current_user
from database.db import get_db_connection
from services.pdf_reader import extract_text_from_pdf
from services.image_reader import extract_text_from_image
from services.question_extractor import extract_questions_from_text
from services.topic_predictor import predict_question_topic
from services.weightage_calculator import calculate_topic_weightages

router = APIRouter()


TEMP_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "temp_uploads")
os.makedirs(TEMP_DIR, exist_ok=True)

@router.post("")
async def upload_file(
    file: UploadFile = File(...),
    subject: str = Form(...),
    current_user: dict = Depends(get_current_user)
):
    if not file.filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No file selected"
        )
        
    
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in [".pdf", ".png", ".jpg", ".jpeg"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file format. Please upload a PDF or Image (PNG/JPG)"
        )

    
    temp_file_path = os.path.join(TEMP_DIR, f"user_{current_user['id']}_{file.filename}")
    try:
        with open(temp_file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )

    
    try:
        
        raw_text = ""
        if ext == ".pdf":
            raw_text = extract_text_from_pdf(temp_file_path)
        else:
            raw_text = extract_text_from_image(temp_file_path)
            
        if not raw_text.strip():
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="No text could be extracted from the file. Please upload a clear digital document."
            )
            
        
        questions = extract_questions_from_text(raw_text)
        if not questions:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="No structured questions could be parsed from the text."
            )
            
        
        for q in questions:
            prediction = predict_question_topic(q["question_text"])
            q["predicted_topic"] = prediction["predicted_topic"]
            q["confidence"] = prediction["confidence"]
            
        
        weightages = calculate_topic_weightages(questions)
        
        
        conn = get_db_connection()
        try:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                
                cur.execute(
                    "INSERT INTO uploads (user_id, file_name, subject, total_questions) VALUES (%s, %s, %s, %s) RETURNING id, file_name, subject, total_questions, uploaded_at",
                    (current_user["id"], file.filename, subject, len(questions))
                )
                upload_record = cur.fetchone()
                upload_id = upload_record["id"]
                
                
                for q in questions:
                    cur.execute(
                        "INSERT INTO extracted_questions (upload_id, question_text, predicted_topic, confidence) VALUES (%s, %s, %s, %s)",
                        (upload_id, q["question_text"], q["predicted_topic"], q["confidence"])
                    )
                    
                
                for w in weightages:
                    cur.execute(
                        "INSERT INTO analysis_results (upload_id, topic, frequency, percentage) VALUES (%s, %s, %s, %s)",
                        (upload_id, w["topic"], w["frequency"], w["percentage"])
                    )
                
                conn.commit()
                
                return {
                    "success": True,
                    "upload": dict(upload_record),
                    "questions": questions,
                    "weightages": weightages
                }
        except psycopg2.Error as e:
            conn.rollback()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Database error while saving analysis: {str(e)}"
            )
        finally:
            conn.close()
            
    except HTTPException as he:
        raise he
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error processing paper: {str(e)}"
        )
    finally:
        
        if os.path.exists(temp_file_path):
            try:
                os.remove(temp_file_path)
            except Exception:
                pass
