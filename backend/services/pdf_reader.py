import fitz  
import pdfplumber
import os

def extract_text_from_pdf(file_path: str) -> str:
    """
    Extracts text from a digital PDF using PyMuPDF (fitz) and falls back to pdfplumber.
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"PDF file not found at: {file_path}")
        
    text = ""
    
    
    try:
        doc = fitz.open(file_path)
        for page in doc:
            page_text = page.get_text()
            if page_text:
                text += page_text + "\n"
        doc.close()
    except Exception as e:
        print(f"PyMuPDF failed to read PDF: {str(e)}")
        
    
    if not text.strip():
        try:
            with pdfplumber.open(file_path) as pdf:
                for page in pdf.pages:
                    page_text = page.extract_text()
                    if page_text:
                        text += page_text + "\n"
        except Exception as e:
            print(f"pdfplumber failed to read PDF: {str(e)}")
            
    return text.strip()
