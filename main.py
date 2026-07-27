import os

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from api.routes import router as api_router
from core.config import settings
from database.session import Base, engine
from models.conversation import APILog, ChatSession, User

Base.metadata.create_all(bind=engine)

app = FastAPI(title="AI 智能问答平台")

# Serve uploaded files
upload_dir = getattr(settings, 'upload_dir', './uploads')
os.makedirs(upload_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=upload_dir), name="uploads")

app.include_router(api_router)


@app.get("/health")
def health_check():
    return {"status": "ok", "message": "AI QA Platform is running"}