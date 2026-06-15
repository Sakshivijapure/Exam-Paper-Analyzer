import os
from dotenv import load_dotenv


load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), ".env"))

class Settings:
    PROJECT_NAME: str = "SmartExam AI"
    PROJECT_VERSION: str = "1.0.0"
    
    
    
    JWT_SECRET: str = os.getenv("JWT_SECRET", "super-secret-key-change-me-in-production-123456!")
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440")) 

settings = Settings()