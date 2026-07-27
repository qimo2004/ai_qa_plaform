from fastapi import FastAPI

from api.routes import router as api_router
from database.session import Base, engine
from models.conversation import APILog, ChatSession, User

Base.metadata.create_all(bind=engine)

app = FastAPI(title="AI 智能问答平台")
app.include_router(api_router)


@app.get("/health")
def health_check():
    return {"status": "ok", "message": "AI QA Platform is running"}