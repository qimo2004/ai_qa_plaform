from datetime import datetime
from typing import Dict, List, Optional

from sqlalchemy import and_, desc, func
from sqlalchemy.orm import Session

from models.conversation import ChatSession, User


class HistoryService:
    def get_conversation_messages(
        self, db: Session, user_id: int, conversation_id: str
    ) -> List[ChatSession]:
        """获取会话的所有消息

        Args:
            db: 数据库会话
            user_id: 用户ID
            conversation_id: 会话UUID

        Returns:
            List[ChatSession]: 消息列表
        """
        messages = (
            db.query(ChatSession)
            .filter(
                and_(
                    ChatSession.user_id == user_id,
                    ChatSession.conversation_id == conversation_id,
                    ChatSession.deleted_at.is_(None),
                )
            )
            .order_by(ChatSession.created_at.asc())
            .all()
        )
        return messages

    def get_conversation_list(
        self,
        db: Session,
        user_id: int,
        page: int = 1,
        page_size: int = 20,
    ) -> Dict[str, any]:
        """获取用户的会话列表（分页）

        Args:
            db: 数据库会话
            user_id: 用户ID
            page: 当前页码，默认1
            page_size: 每页大小，默认20

        Returns:
            Dict[str, any]: 包含会话列表和分页信息的字典
        """
        if page < 1:
            page = 1
        if page_size < 1:
            page_size = 20
        if page_size > 100:
            page_size = 100

        subquery = (
            db.query(
                ChatSession.conversation_id,
                func.max(ChatSession.id).label("latest_id"),
            )
            .filter(
                and_(
                    ChatSession.user_id == user_id,
                    ChatSession.deleted_at.is_(None),
                )
            )
            .group_by(ChatSession.conversation_id)
            .subquery()
        )

        query = (
            db.query(ChatSession)
            .join(subquery, ChatSession.id == subquery.c.latest_id)
            .order_by(ChatSession.created_at.desc())
        )

        total = query.count()
        offset = (page - 1) * page_size
        conversations = query.offset(offset).limit(page_size).all()

        return {
            "conversations": conversations,
            "total": total,
            "page": page,
            "page_size": page_size,
        }

    def get_message_by_id(
        self, db: Session, user_id: int, message_id: int
    ) -> Optional[ChatSession]:
        """根据ID获取单条消息

        Args:
            db: 数据库会话
            user_id: 用户ID
            message_id: 消息ID

        Returns:
            Optional[ChatSession]: 消息对象，不存在则返回None
        """
        message = db.get(ChatSession, message_id)
        if message and message.user_id == user_id and not message.deleted_at:
            return message
        return None

    def delete_conversation(
        self, db: Session, user_id: int, conversation_id: str
    ) -> bool:
        """删除会话（软删除）

        Args:
            db: 数据库会话
            user_id: 用户ID
            conversation_id: 会话UUID

        Returns:
            bool: 是否删除成功
        """
        exists = (
            db.query(ChatSession)
            .filter(
                and_(
                    ChatSession.user_id == user_id,
                    ChatSession.conversation_id == conversation_id,
                )
            )
            .first()
        )

        if not exists:
            return False

        affected_rows = (
            db.query(ChatSession)
            .filter(
                and_(
                    ChatSession.user_id == user_id,
                    ChatSession.conversation_id == conversation_id,
                    ChatSession.deleted_at.is_(None),
                )
            )
            .update({"deleted_at": datetime.now()})
        )

        db.commit()
        return True

    def delete_single_message(
        self, db: Session, user_id: int, message_id: int
    ) -> bool:
        """删除单条消息（软删除）

        Args:
            db: 数据库会话
            user_id: 用户ID
            message_id: 消息ID

        Returns:
            bool: 是否删除成功
        """
        message = db.get(ChatSession, message_id)
        if not message or message.user_id != user_id or message.deleted_at:
            return False

        message.deleted_at = datetime.now()
        db.commit()
        return True
