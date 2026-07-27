from datetime import datetime, timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from core.config import settings
from database.session import get_db
from models.conversation import User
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
        )
        return session
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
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


## 模型切换模块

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