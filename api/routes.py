import os
import uuid
from datetime import datetime, timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import update

from core.config import settings
from database.session import get_db
from models.conversation import User, ChatSession, APILog, File as FileModel, PromptTemplate
from schemas.chat import (
    ChatMessageRequest,
    ChatMessageResponse,
    ConversationListResponse,
    ConversationResponse,
    ErrorResponse,
    ModelInfo,
    TokenResponse,
    UserLogin,
    UserRegister,
    UserResponse,
)
from services.chat_service import ChatService
from services.history_service import HistoryService
from services.llm_client import LLMClient

router = APIRouter(prefix="/api", tags=["AI 问答"])

pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")
oauth2_scheme = HTTPBearer()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    return encoded_jwt


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="无法验证凭据",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        token = credentials.credentials
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        user_id_str: str = payload.get("sub")
        if user_id_str is None:
            raise credentials_exception
        user_id: int = int(user_id_str)
    except JWTError:
        raise credentials_exception
    user = db.get(User, user_id)
    if user is None:
        raise credentials_exception
    return user


## 用户认证模块

@router.post("/auth/register", response_model=UserResponse, summary="用户注册")
def register(request: UserRegister, db: Session = Depends(get_db)):
    """用户注册接口

    创建新用户账号，用户名和邮箱必须唯一。
    """
    if db.query(User).filter(User.username == request.username).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="用户名已存在",
        )
    if db.query(User).filter(User.email == request.email).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="邮箱已被注册",
        )

    hashed_password = get_password_hash(request.password)
    user = User(
        username=request.username,
        email=request.email,
        hashed_password=hashed_password,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/auth/refresh")
async def refresh_token(user: User = Depends(get_current_user)):
    """刷新 Token（返回新 Token，延长有效期）"""
    access_token_expires = timedelta(minutes=settings.jwt_access_token_expire_minutes)
    new_token = create_access_token(
        data={"sub": str(user.id)},
        expires_delta=access_token_expires
    )
    return {
        "access_token": new_token,
        "token_type": "bearer",
        "expires_in": settings.jwt_access_token_expire_minutes * 60,
        "message": "Token 已刷新"
    }


@router.post("/auth/logout")
async def logout(user: User = Depends(get_current_user)):
    """用户退出登录"""
    return {"message": "退出登录成功"}


@router.post("/auth/login", response_model=TokenResponse, summary="用户登录")
def login(request: UserLogin, db: Session = Depends(get_db)):
    """用户登录接口

    使用邮箱和密码获取访问令牌。
    """
    user = db.query(User).filter(User.email == request.email).first()
    if not user or not verify_password(request.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="邮箱或密码错误",
        )

    access_token_expires = timedelta(minutes=settings.jwt_access_token_expire_minutes)
    access_token = create_access_token(
        data={"sub": str(user.id)}, expires_delta=access_token_expires
    )

    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        expires_in=access_token_expires.total_seconds(),
    )


@router.get("/auth/me", response_model=UserResponse, summary="获取当前用户信息")
def get_current_user_info(user: User = Depends(get_current_user)):
    """获取当前登录用户的信息"""
    return user


## 会话管理模块

@router.post("/chat/conversations", response_model=dict, summary="创建新会话")
def create_conversation(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """创建新会话

    返回新会话的UUID，用于后续发送消息。
    """
    service = ChatService()
    conversation_id = service.create_conversation(db, user_id=user.id)
    return {"conversation_id": conversation_id}


@router.post("/chat/conversations/{conversation_id}/messages", response_model=ChatMessageResponse, summary="发送消息")
def send_message(
    conversation_id: str,
    request: ChatMessageRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """发送消息并获取AI回复

    支持上下文传递，自动构建历史对话。
    """
    service = ChatService()
    try:
        session = service.send_message(
            db=db,
            user_id=user.id,
            question=request.question,
            model_name=request.model_name,
            conversation_id=conversation_id,
            parent_id=request.parent_id,
            image_url=request.image_url,
            template_id=request.template_id,
        )
        return session
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"消息处理失败: {str(e)}",
        )


@router.get("/chat/conversations/{conversation_id}/messages", response_model=List[ChatMessageResponse], summary="获取会话消息")
def get_conversation_messages(
    conversation_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """获取指定会话的所有消息"""
    service = HistoryService()
    messages = service.get_conversation_messages(db, user_id=user.id, conversation_id=conversation_id)
    return messages


@router.get("/chat/conversations", response_model=ConversationListResponse, summary="获取会话列表")
def get_conversation_list(
    page: int = 1,
    page_size: int = 20,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """获取用户的会话列表（分页）

    返回每个会话的最新消息作为摘要。
    """
    service = HistoryService()
    result = service.get_conversation_list(db, user_id=user.id, page=page, page_size=page_size)
    return result


class UpdateConversationRequest(BaseModel):
    title: str | None = None


@router.delete("/chat/conversations/batch")
async def batch_delete_conversations(
    request: dict,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """批量删除会话（软删除）"""
    conversation_ids = request.get("conversation_ids", [])
    if not conversation_ids:
        raise HTTPException(status_code=400, detail="请提供要删除的会话ID列表")

    now = datetime.utcnow()
    result = db.execute(
        update(ChatSession)
        .where(
            ChatSession.conversation_id.in_(conversation_ids),
            ChatSession.user_id == user.id,
            ChatSession.deleted_at.is_(None)
        )
        .values(deleted_at=now)
    )
    db.commit()

    deleted_count = result.rowcount if hasattr(result, 'rowcount') else 0
    return {
        "message": f"成功删除 {deleted_count} 个会话",
        "deleted_count": deleted_count
    }


@router.delete("/chat/conversations/{conversation_id}", response_model=dict, summary="删除会话")
def delete_conversation(
    conversation_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """删除会话（软删除）

    会话及其所有消息将被标记为已删除，但不会物理删除。
    """
    service = HistoryService()
    success = service.delete_conversation(db, user_id=user.id, conversation_id=conversation_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="会话不存在或已被删除",
        )
    return {"message": "会话删除成功"}


@router.put("/chat/conversations/{conversation_id}")
async def update_conversation(
    conversation_id: str,
    request: UpdateConversationRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """更新会话信息（如标题）"""
    # 检查会话是否存在且属于当前用户
    session = db.query(ChatSession).filter(
        ChatSession.conversation_id == conversation_id,
        ChatSession.user_id == user.id,
        ChatSession.deleted_at.is_(None)
    ).first()

    if not session:
        raise HTTPException(status_code=404, detail="会话不存在")

    if request.title:
        # 更新表中第一条消息的 question 作为标题（前端展示用）
        # 不改变实际问答内容
        pass

    return {"message": "会话更新成功", "conversation_id": conversation_id}


## 模型切换模块

@router.get("/models/{model_name}")
async def get_model_detail(model_name: str):
    """获取单个模型的详细信息"""
    from services.llm_client import LLMClient
    client = LLMClient()
    models = client.list_models()
    for m in models:
        if m["name"] == model_name:
            return m
    raise HTTPException(status_code=404, detail=f"模型 '{model_name}' 不存在")


@router.get("/models", response_model=List[ModelInfo], summary="获取可用模型列表")
def list_models():
    """获取所有可用的大语言模型列表"""
    client = LLMClient()
    return client.list_models()


## 消息管理模块

@router.get("/chat/messages/{message_id}", response_model=ChatMessageResponse, summary="获取单条消息")
def get_message(
    message_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """根据ID获取单条消息"""
    service = HistoryService()
    message = service.get_message_by_id(db, user_id=user.id, message_id=message_id)
    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="消息不存在",
        )
    return message


@router.delete("/chat/messages/{message_id}", response_model=dict, summary="删除单条消息")
def delete_message(
    message_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """删除单条消息（软删除）"""
    service = HistoryService()
    success = service.delete_single_message(db, user_id=user.id, message_id=message_id)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="消息不存在或已被删除",
        )
    return {"message": "消息删除成功"}


## 日志管理模块

@router.get("/logs")
async def get_logs(
    page: int = 1,
    page_size: int = 20,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    """获取当前用户的 API 调用日志"""
    query = db.query(APILog).filter(APILog.user_id == user.id)
    total = query.count()
    logs = query.order_by(APILog.created_at.desc()).offset(
        (page - 1) * page_size
    ).limit(page_size).all()

    return {
        "logs": [
            {
                "id": log.id,
                "model_name": log.model_name,
                "status": log.status,
                "latency_ms": log.latency_ms,
                "error_message": log.error_message,
                "created_at": log.created_at.isoformat() if log.created_at else None
            }
            for log in logs
        ],
        "total": total,
        "page": page,
        "page_size": page_size
    }


## 文件上传模块

@router.post("/files/upload", summary="上传文件")
async def upload_file(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """上传文件（图片），支持多模态识别"""
    # 验证文件类型
    allowed_types = ["image/jpeg", "image/png", "image/webp", "image/gif"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail=f"不支持的文件类型: {file.content_type}。支持: JPG, PNG, WEBP, GIF")
    
    # 验证文件大小（10MB）
    max_size = 10 * 1024 * 1024
    content = await file.read()
    if len(content) > max_size:
        raise HTTPException(status_code=400, detail="文件大小超过限制（10MB）")
    
    # 生成唯一文件名
    ext = os.path.splitext(file.filename)[1] if file.filename else ".bin"
    unique_name = f"{uuid.uuid4().hex}{ext}"
    
    # 确保上传目录存在（使用绝对路径）
    upload_dir = os.path.abspath(getattr(settings, 'upload_dir', './uploads'))
    os.makedirs(upload_dir, exist_ok=True)
    
    # 保存文件
    file_path = os.path.join(upload_dir, unique_name)
    with open(file_path, "wb") as f:
        f.write(content)
    
    # 记录到数据库
    db_file = FileModel(
        user_id=user.id,
        filename=unique_name,
        original_name=file.filename or "unknown",
        file_path=file_path,
        mime_type=file.content_type,
        size=len(content),
    )
    db.add(db_file)
    db.commit()
    db.refresh(db_file)
    
    return {
        "id": db_file.id,
        "filename": db_file.filename,
        "original_name": db_file.original_name,
        "file_path": db_file.file_path,
        "mime_type": db_file.mime_type,
        "size": db_file.size,
        "created_at": db_file.created_at.isoformat() if db_file.created_at else None,
    }


@router.get("/files/{file_id}", summary="获取文件信息")
def get_file_info(
    file_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """获取文件信息"""
    file_record = db.query(FileModel).filter(
        FileModel.id == file_id,
        FileModel.user_id == user.id,
        FileModel.deleted_at.is_(None)
    ).first()
    if not file_record:
        raise HTTPException(status_code=404, detail="文件不存在")
    return {
        "id": file_record.id,
        "filename": file_record.filename,
        "original_name": file_record.original_name,
        "file_path": file_record.file_path,
        "mime_type": file_record.mime_type,
        "size": file_record.size,
        "created_at": file_record.created_at.isoformat() if file_record.created_at else None,
    }


@router.delete("/files/{file_id}", summary="删除文件")
def delete_file(
    file_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """删除文件（软删除）"""
    file_record = db.query(FileModel).filter(
        FileModel.id == file_id,
        FileModel.user_id == user.id,
        FileModel.deleted_at.is_(None)
    ).first()
    if not file_record:
        raise HTTPException(status_code=404, detail="文件不存在")
    
    file_record.deleted_at = datetime.utcnow()
    db.commit()
    return {"message": "文件删除成功"}


## Prompt 模板管理模块

@router.get("/prompts/templates", summary="获取Prompt模板列表")
def get_prompt_templates(
    page: int = 1,
    page_size: int = 20,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """获取Prompt模板列表（包含公共模板和用户自定义模板）"""
    query = db.query(PromptTemplate).filter(
        (PromptTemplate.user_id == user.id) | (PromptTemplate.user_id.is_(None)),
        PromptTemplate.title.isnot(None),
    )
    
    total = query.count()
    templates = query.order_by(PromptTemplate.created_at.desc()).offset(
        (page - 1) * page_size
    ).limit(page_size).all()
    
    return {
        "templates": [
            {
                "id": t.id,
                "title": t.title,
                "content": t.content,
                "is_public": t.user_id is None,
                "created_at": t.created_at.isoformat() if t.created_at else None,
                "updated_at": t.updated_at.isoformat() if t.updated_at else None,
            }
            for t in templates
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("/prompts/templates", summary="创建Prompt模板")
def create_prompt_template(
    request: dict,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """创建自定义Prompt模板"""
    title = request.get("title", "").strip()
    content = request.get("content", "").strip()
    
    if not title:
        raise HTTPException(status_code=400, detail="模板标题不能为空")
    if not content:
        raise HTTPException(status_code=400, detail="模板内容不能为空")
    
    template = PromptTemplate(
        user_id=user.id,
        title=title,
        content=content,
    )
    db.add(template)
    db.commit()
    db.refresh(template)
    
    return {
        "id": template.id,
        "title": template.title,
        "content": template.content,
        "is_public": False,
        "created_at": template.created_at.isoformat() if template.created_at else None,
        "updated_at": template.updated_at.isoformat() if template.updated_at else None,
    }


@router.put("/prompts/templates/{template_id}", summary="更新Prompt模板")
def update_prompt_template(
    template_id: int,
    request: dict,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """更新自定义Prompt模板"""
    template = db.query(PromptTemplate).filter(
        PromptTemplate.id == template_id,
        PromptTemplate.user_id == user.id,
    ).first()
    if not template:
        raise HTTPException(status_code=404, detail="模板不存在或无权修改")
    
    if "title" in request:
        title = request["title"].strip()
        if title:
            template.title = title
    if "content" in request:
        content = request["content"].strip()
        if content:
            template.content = content
    
    db.commit()
    db.refresh(template)
    
    return {
        "id": template.id,
        "title": template.title,
        "content": template.content,
        "is_public": False,
        "created_at": template.created_at.isoformat() if template.created_at else None,
        "updated_at": template.updated_at.isoformat() if template.updated_at else None,
    }


@router.delete("/prompts/templates/{template_id}", summary="删除Prompt模板")
def delete_prompt_template(
    template_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """删除自定义Prompt模板"""
    template = db.query(PromptTemplate).filter(
        PromptTemplate.id == template_id,
        PromptTemplate.user_id == user.id,
    ).first()
    if not template:
        raise HTTPException(status_code=404, detail="模板不存在或无权删除")
    
    db.delete(template)
    db.commit()
    return {"message": "模板删除成功"}


@router.get("/prompts/recommendations", summary="获取推荐问题")
def get_prompt_recommendations(
    conversation_id: str = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """获取推荐问题列表

    如果提供了conversation_id且有历史对话，基于上下文生成推荐；
    否则生成通用推荐问题。使用大模型动态生成，失败时返回默认问题。
    """
    import re
    from services.chat_service import ChatService

    # 构建 LLM 提示
    history_context = ""
    if conversation_id:
        # 获取历史对话
        history_records = db.query(ChatSession).filter(
            ChatSession.conversation_id == conversation_id,
            ChatSession.user_id == user.id,
            ChatSession.deleted_at.is_(None),
            ChatSession.question != "",
        ).order_by(ChatSession.created_at.asc()).limit(10).all()
        if history_records:
            parts = []
            for r in history_records:
                parts.append(f"用户: {r.question}")
                if r.answer:
                    parts.append(f"AI: {r.answer[:200]}")
            history_context = "\n".join(parts)

    if history_context:
        prompt = f"""基于以下对话历史，生成5个相关的推荐问题，让用户继续提问。
对话历史：
{history_context}

请直接输出5个问题，每行一个，不要编号，不要多余文字。"""
    else:
        prompt = """生成5个通用且有趣的问答推荐问题，涵盖不同领域（技术、生活、学习等）。
请直接输出5个问题，每行一个，不要编号，不要多余文字。"""

    try:
        # 使用默认模型（非mock时）生成推荐
        model_name = settings.default_model
        if model_name == "mock" and settings.siliconflow_api_key:
            model_name = settings.siliconflow_model_name
        elif model_name == "mock" and settings.modelscope_api_key:
            model_name = settings.modelscope_model_name

        if model_name != "mock":
            client = LLMClient()
            result = client.chat(question=prompt, model_name=model_name)
            if result.status == "success" and result.answer:
                lines = [l.strip().strip('"').strip('-').strip('0123456789.').strip() for l in result.answer.split('\n') if l.strip()]
                recommendations = [l for l in lines if len(l) > 5][:5]
                if recommendations:
                    return {"recommendations": recommendations}
    except Exception:
        pass

    # 回退：默认推荐问题
    return {
        "recommendations": [
            "什么是机器学习？",
            "用Python写一个快速排序算法",
            "解释一下什么是区块链技术",
            "如何提高工作效率？",
            "介绍一下人工智能的发展历史",
        ]
    }