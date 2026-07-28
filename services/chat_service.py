import uuid
from typing import Dict, List, Optional

from sqlalchemy import and_
from sqlalchemy.orm import Session

from core.config import settings
from models.conversation import APILog, ChatSession, PromptTemplate, User
from services.llm_client import LLMClient


class ChatService:
    def __init__(self):
        self.llm_client = LLMClient()
        self.max_history_length = 20

    def send_message(
        self,
        db: Session,
        user_id: int,
        question: str,
        model_name: str = settings.default_model,
        conversation_id: Optional[str] = None,
        parent_id: Optional[int] = None,
        image_url: Optional[str] = None,
        template_id: Optional[int] = None,
    ) -> ChatSession:
        user = db.get(User, user_id)
        if not user:

            raise ValueError(f"用户不存在: {user_id}")

        if not conversation_id:
            conversation_id = str(uuid.uuid4())

        history = self._build_history_context(db, user_id, conversation_id)

        # 如果传入了模板ID，获取模板内容作为系统提示词
        system_prompt = None
        if template_id:
            template = db.query(PromptTemplate).filter(
                PromptTemplate.id == template_id,
                (PromptTemplate.user_id == user_id) | (PromptTemplate.user_id.is_(None)),
            ).first()
            if template and template.content:
                system_prompt = template.content

        result = self.llm_client.chat(
            question=question,
            model_name=model_name,
            image_url=image_url,
            history=history,
            system_prompt=system_prompt,
        )

        session = ChatSession(
            user_id=user_id,
            conversation_id=conversation_id,
            parent_id=parent_id,
            model_name=model_name,
            question=question,
            answer=result.answer,
            image_url=image_url,
        )
        db.add(session)
        db.flush()

        log = APILog(
            user_id=user_id,
            session_id=session.id,
            model_name=model_name,
            status=result.status,
            latency_ms=result.latency_ms,
            request_body=result.request_body,
            response_body=result.response_body,
            error_message=result.error_message,
        )
        db.add(log)

        db.commit()
        db.refresh(session)
        return session

    def _build_history_context(
        self, db: Session, user_id: int, conversation_id: str
    ) -> List[Dict[str, str]]:
        history = (
            db.query(ChatSession)
            .filter(
                and_(
                    ChatSession.user_id == user_id,
                    ChatSession.conversation_id == conversation_id,
                    ChatSession.deleted_at.is_(None),
                )
            )
            .order_by(ChatSession.created_at.asc())
            .limit(self.max_history_length)
            .all()
        )

        messages: List[Dict[str, str]] = []
        for record in history:
            # 跳过占位记录（question为空字符）
            if not record.question:
                continue
            messages.append({"role": "user", "content": record.question})
            if record.answer:
                messages.append({"role": "assistant", "content": record.answer})

        return messages

    def create_conversation(
        self,
        db: Session,
        user_id: int,
        model_name: str = settings.default_model,
    ) -> str:
        user = db.get(User, user_id)
        if not user:
            raise ValueError(f"用户不存在: {user_id}")

        conversation_id = str(uuid.uuid4())
        # 创建占位记录，使会话在数据库中可见
        session = ChatSession(
            user_id=user_id,
            conversation_id=conversation_id,
            model_name=model_name,
            question="",
            answer=None,
        )
        db.add(session)
        db.commit()
        db.refresh(session)
        return conversation_id
