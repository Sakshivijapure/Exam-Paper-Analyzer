from PIL import Image
import pytesseract
import os

def extract_text_from_image(file_path: str) -> str:
    """
    Extracts text from an image using pytesseract.
    If Tesseract is not installed on the system, catches the error and raises a friendly exception.
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Image file not found at: {file_path}")
        
    try:
        img = Image.open(file_path)
        text = pytesseract.image_to_string(img)
        return text.strip()
    except pytesseract.TesseractNotFoundError:
        raise RuntimeError(
            "Tesseract OCR engine is not installed or configured in the system PATH. "
            "Please upload a digitally generated PDF instead, or install Tesseract OCR."
        )
    except Exception as e:
        raise RuntimeError(f"Failed to perform OCR on image: {str(e)}")
