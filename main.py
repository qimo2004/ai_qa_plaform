from fastapi import FastAPI

app = FastAPI(title="AI 智能问答平台", version="1.0.0")


@app.get("/health")
def health_check():
    return {"status": "ok", "message": "AI QA Platform is running"}