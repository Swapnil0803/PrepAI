@echo off
echo Starting PrepAI RAG Service...
cd rag_service

:: Install dependencies if not already installed
if not exist "venv" (
    echo Creating virtual environment...
    python -m venv venv
    call venv\Scripts\activate
    echo Installing dependencies...
    pip install -r requirements.txt
) else (
    call venv\Scripts\activate
)

echo RAG Service starting on port 5002...
python app.py
