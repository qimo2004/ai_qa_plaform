from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.mysql import LONGTEXT
from sqlalchemy.orm import relationship

from database.session import Base


class User(Base):
    __tablename__ = "users"
    __table_args__ = {"comment": "用户表"}

    id = Column(Integer, primary_key=True, index=True, comment="主键，自增")
    username = Column(String(50), nullable=False, unique=True, comment="用户名，唯一")
    email = Column(String(100), nullable=False, unique=True, comment="邮箱，唯一")
    hashed_password = Column(String(255), nullable=False, comment="密码哈希")
    created_at = Column(DateTime, default=datetime.now, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now, comment="更新时间")

    sessions = relationship("ChatSession", back_populates="user")
    logs = relationship("APILog", back_populates="user")
    files = relationship("File", back_populates="user")
    templates = relationship("PromptTemplate", back_populates="user")


class ChatSession(Base):
    __tablename__ = "chat_sessions"
    __table_args__ = {"comment": "问答历史表"}

    id = Column(Integer, primary_key=True, index=True, comment="主键，自增")
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, comment="外键 -> users.id")
    conversation_id = Column(String(36), nullable=False, comment="会话 UUID，同一对话的多条记录共享")
    parent_id = Column(Integer, ForeignKey("chat_sessions.id"), nullable=True, comment="外键 -> chat_sessions.id，指向上一条问答")
    model_name = Column(String(100), nullable=False, comment="使用的模型名称")
    question = Column(Text, nullable=False, comment="用户问题")
    answer = Column(Text, nullable=True, comment="AI 回答")
    image_url = Column(String(500), nullable=True, comment="图片路径，支持多模态")
    created_at = Column(DateTime, default=datetime.now, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now, comment="更新时间")
    deleted_at = Column(DateTime, nullable=True, comment="软删除标记，NULL 表示未删除")

    user = relationship("User", back_populates="sessions")
    parent = relationship("ChatSession", remote_side=[id], uselist=False)
    logs = relationship("APILog", back_populates="session")


class APILog(Base):
    __tablename__ = "api_logs"
    __table_args__ = {"comment": "模型调用日志表"}

    id = Column(Integer, primary_key=True, index=True, comment="主键，自增")
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, comment="外键 -> users.id")
    session_id = Column(Integer, ForeignKey("chat_sessions.id"), nullable=True, comment="外键 -> chat_sessions.id，关联具体问答记录")
    model_name = Column(String(100), nullable=False, comment="调用的模型名称")
    status = Column(String(20), nullable=False, comment="调用状态（success/failed）")
    latency_ms = Column(Integer, default=0, comment="延迟时间（毫秒）")
    request_body = Column(LONGTEXT, nullable=True, comment="请求体内容")
    response_body = Column(LONGTEXT, nullable=True, comment="响应体内容")
    error_message = Column(LONGTEXT, default="", comment="错误信息")
    created_at = Column(DateTime, default=datetime.now, comment="创建时间")

    user = relationship("User", back_populates="logs")
    session = relationship("ChatSession", back_populates="logs")


class PromptTemplate(Base):
    __tablename__ = "prompt_templates"
    __table_args__ = {"comment": "Prompt 模板表"}

    id = Column(Integer, primary_key=True, index=True, comment="主键，自增")
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, comment="外键 -> users.id，NULL 表示公共模板")
    title = Column(String(100), nullable=False, comment="模板标题")
    content = Column(Text, nullable=False, comment="模板内容")
    category = Column(String(50), nullable=True, comment="分类")
    created_at = Column(DateTime, default=datetime.now, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now, comment="更新时间")

    user = relationship("User", back_populates="templates")


class ModelConfig(Base):
    __tablename__ = "model_config"
    __table_args__ = {"comment": "模型配置表"}

    id = Column(Integer, primary_key=True, index=True, comment="主键，自增")
    name = Column(String(100), nullable=False, unique=True, comment="模型名称")
    provider = Column(String(50), nullable=False, comment="提供者：volcengine/modelscope")
    api_key = Column(String(255), nullable=False, comment="API 密钥")
    base_url = Column(String(500), nullable=False, comment="API 地址")
    max_tokens = Column(Integer, default=4096, comment="最大 Token 数")
    enabled = Column(Integer, default=1, comment="是否启用")
    created_at = Column(DateTime, default=datetime.now, comment="创建时间")
    updated_at = Column(DateTime, default=datetime.now, onupdate=datetime.now, comment="更新时间")


class File(Base):
    __tablename__ = "files"
    __table_args__ = {"comment": "文件存储表"}

    id = Column(Integer, primary_key=True, index=True, comment="主键，自增")
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, comment="外键 -> users.id")
    filename = Column(String(255), nullable=False, comment="存储文件名，UUID")
    original_name = Column(String(255), nullable=False, comment="原始文件名")
    file_path = Column(String(500), nullable=False, comment="文件路径")
    mime_type = Column(String(100), nullable=True, comment="MIME 类型")
    size = Column(Integer, default=0, comment="文件大小（字节）")
    created_at = Column(DateTime, default=datetime.now, comment="创建时间")
    deleted_at = Column(DateTime, nullable=True, comment="软删除标记，NULL 表示未删除")

    user = relationship("User", back_populates="files")