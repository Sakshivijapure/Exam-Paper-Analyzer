# SmartExam AI

## Overview

SmartExam AI is a full-stack web application designed to help students analyze past exam papers. By uploading past papers (PDFs or images), the system automatically extracts individual questions, classifies them into relevant syllabus topics using a machine learning model, and calculates the weightage of each topic.

It also features an interactive AI Study Assistant that can generate custom revision timetables, predict high-probability exam topics, and run a syllabus coverage audit against an uploaded syllabus PDF.

---

# Features

## Analysis & Dashboard Features

* **Past Paper Upload**: Upload one or more question papers (PDFs, PNG, JPG).
* **Automated Question Extraction**: Running OCR and text parsing to split papers into structured questions and extract marks.
* **Topic Classification**: Classify questions into topics using a Multi-Label classifier.
* **Stats Dashboard**: Interactive charts (Bar & Pie) displaying topic frequency and mark weightage share.
* **Cross-Paper Repeated Topics**: When comparing multiple files, see which topics appeared across multiple papers
## AI Study Assistant Features

* **Unified Chat History**: Continuous chat session that tracks across different paper analyses.
* **Optimized Study Planner**: Generates logical day-by-day revision timetables based on topic weightages and study duration.
* **Exam Predictions**: Predicts high-probability topics for upcoming exams.
* **Topic Search**: Ask the AI to retrieve and list all past questions for a specific topic.

## Syllabus Audit Features

* **Syllabus Coverage Audit**: Compare past paper questions against your official syllabus PDF.
* **Covered vs. Missing Topics**: Highlights topics in the syllabus that have never been asked, warning students of potential exam surprises.

---

# Machine Learning Features

## 1. Multi-Label Classification
Powered by:
* **Vectorizer**: `TfidfVectorizer` (TF-IDF extraction)
* **Model**: `OneVsRestClassifier` (Logistic Regression wrappers)
* **Encoder**: `MultiLabelBinarizer`

## 2. Text Extraction & OCR
* **PDF Extraction**: PyPDF/pdfplumber text extraction.
* **Image OCR**: Tesseract OCR for scanned question papers.

---

# Technology Stack

## Frontend
* React.js
* Tailwind CSS
* Recharts (Data Visualization)
* Lucide React Icons

## Backend
* FastAPI
* Uvicorn
* PostgreSQL

## Machine Learning
* Scikit-Learn
* Joblib
* NumPy
* Pandas

---

# Database Design

### Major Tables
* **uploads**: Metadata for each uploaded question paper (subject, file name, total questions).
* **extracted_questions**: Individual question texts, predicted topics, and match confidence.
* **analysis_results**: Topic frequencies and mark weightage percentages per upload.
* **users**: User credentials and authentication data.

---

# Installation Guide

## Prerequisites
* Node.js
* Python
* PostgreSQL Database Server

---

## Step 1: Database Setup
Create the database:
```sql
CREATE DATABASE smartexamai_db;
```

Import schema and database tables (configured in `backend/database/db.py`).

---

## Step 2: Configure Environment Variables
Create a `.env` file inside the `backend` folder:
```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=smartexamai_db
```

---

# Running the Application

## Backend Setup
```bash
cd backend
```

Create virtual environment:
**Windows**
```bash
python -m venv venv
venv\Scripts\activate
```
**macOS/Linux**
```bash
python3 -m venv venv
source venv/bin/activate
```

Install dependencies:
```bash
pip install -r requirements.txt
```

Run FastAPI server:
```bash
uvicorn main:app --reload
```
Backend URL: `http://127.0.0.1:8000`

---

## Frontend Setup
```bash
cd frontend
```

Install dependencies:
```bash
npm install
```

Run dev server:
```bash
npm run dev
```
Frontend URL: `http://localhost:5173`

## Quick Start (Recommended)

From the project root directory:

```bash
npm start
```