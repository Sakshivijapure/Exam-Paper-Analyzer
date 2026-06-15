import re
from typing import List, Dict, Any

def extract_questions_from_text(text: str) -> List[Dict[str, Any]]:
    """
    Parses exam paper text and extracts individual questions,
    returning a list of dicts with 'question_text' and 'marks'.
    """
    if not text or not text.strip():
        return []

    lines = text.split('\n')
    questions = []
    current_question = []
    
    
    
    
    q_starter_patterns = [
        r'^\s*(?:Q|q)(?:uestion|\.)?\s*[-#\.]?\s*(\d+)\b',
        r'^\s*(\d+)[\.\)\-]\s+'
    ]
    
    combined_pattern = re.compile('|'.join(q_starter_patterns))
    
    def is_question_start(line: str) -> bool:
        stripped = line.strip()
        if not stripped:
            return False
            
        match = combined_pattern.match(stripped)
        if match:
            words = stripped.split()
            if len(words) <= 2:
                if any(w.lower() in stripped.lower() for w in ['question', 'q']):
                    return True
                if len(words) == 1:
                    return False
            return True
        return False

    for line in lines:
        if is_question_start(line):
            if current_question:
                q_text = "\n".join(current_question).strip()
                if len(q_text) > 10:
                    questions.append(q_text)
            current_question = [line]
        else:
            if current_question:
                current_question.append(line)
                
    if current_question:
        q_text = "\n".join(current_question).strip()
        if len(q_text) > 10:
            questions.append(q_text)

    
    if not questions:
        paragraphs = text.split('\n\n')
        for p in paragraphs:
            p_clean = p.strip()
            if len(p_clean) > 20:
                questions.append(p_clean)

    processed_questions = []
    
    marks_pattern = re.compile(r'\[\s*(\d+)\s*(?:marks|mark|m)\s*\]|\(\s*(\d+)\s*(?:marks|mark|m)\s*\)', re.IGNORECASE)

    for q in questions:
        marks = 10  
        match = marks_pattern.search(q)
        if match:
            marks_str = match.group(1) or match.group(2)
            if marks_str:
                try:
                    marks = int(marks_str)
                except ValueError:
                    pass
        
        clean_q = re.sub(r'\s+', ' ', q).strip()
        processed_questions.append({
            "question_text": clean_q,
            "marks": marks
        })

    return processed_questions
