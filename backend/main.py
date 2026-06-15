from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

from routes import auth, upload, history, analyze

app = FastAPI(
    title="SmartExam AI Backend",
    description="API server for SmartExam AI - Chat-Based Previous Year Question Paper Analyzer",
    version="1.0.0"
)



origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(upload.router, prefix="/api/upload", tags=["Upload"])
app.include_router(history.router, prefix="/api/history", tags=["History"])
app.include_router(analyze.router, prefix="/api/analyze", tags=["Analysis"])

@app.get("/")
def read_root():
    return {
        "message": "Welcome to SmartExam AI Backend API",
        "status": "healthy"
    }

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)