from datetime import datetime
from typing import Optional, List

from core.config import settings
from pydantic import BaseModel, EmailStr, Field

##用户认证模块

#用户注册请求
class UserRegister(BaseModel):
    username: str = Field(..., min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_]+$", description="用户名，3-50个字符，仅支持字母、数字和下划线")
    email: EmailStr = Field(..., description="邮箱地址")
    password: str = Field(..., min_length=6, max_length=100, description="密码，至少6个字符")

#用户登录请求
class UserLogin(BaseModel):
    email: EmailStr = Field(..., description="邮箱地址")
    password: str = Field(..., description="密码")

#用户信息响应
class UserResponse(BaseModel):
    id: int = Field(..., description="用户ID")
    username: str = Field(..., description="用户名")
    email: EmailStr = Field(..., description="邮箱地址")
    created_at: datetime = Field(..., description="创建时间")

    class Config:
        from_attributes = True

#JWT令牌响应
class TokenResponse(BaseModel):
    access_token: str = Field(..., description="访问令牌")
    token_type: str = Field(default="bearer", description="令牌类型")
    expires_in: int = Field(..., description="过期时间（秒）")

##会话管理模块

#发送消息请求
class ChatMessageRequest(BaseModel):
    question: str = Field(..., min_length=1, description="用户问题")
    model_name: str = Field(default=settings.default_model, description="模型名称")
    conversation_id: Optional[str] = Field(None, max_length=36, description="会话UUID，为空则创建新会话")
    parent_id: Optional[int] = Field(None, description="上一条问答ID，用于构建上下文链")
    image_url: Optional[str] = Field(None, max_length=500, description="图片路径，用于多模态识别")

#消息响应
class ChatMessageResponse(BaseModel):
    id: int = Field(..., description="消息ID")
    conversation_id: str = Field(..., description="会话UUID")
    model_name: str = Field(..., description="使用的模型名称")
    question: str = Field(..., description="用户问题")
    answer: Optional[str] = Field(None, description="AI回答（可能为None，如占位记录）")
    image_url: Optional[str] = Field(None, description="图片路径")
    created_at: datetime = Field(..., description="创建时间")

    class Config:
        from_attributes = True

#创建会话请求
class ConversationCreateRequest(BaseModel):
    title: Optional[str] = Field(None, max_length=100, description="会话标题，为空则自动生成")
    model_name: str = Field(default=settings.default_model, description="默认模型名称")

#会话详情响应
class ConversationResponse(BaseModel):
    id: int = Field(..., description="会话记录ID")
    conversation_id: str = Field(..., description="会话UUID")
    model_name: str = Field(..., description="使用的模型名称")
    question: str = Field(..., description="用户问题")
    answer: Optional[str] = Field(None, description="AI回答")
    created_at: datetime = Field(..., description="创建时间")
    updated_at: datetime = Field(..., description="更新时间")

    class Config:
        from_attributes = True

# 会话列表响应
class ConversationListResponse(BaseModel):
    conversations: List[ConversationResponse] = Field(..., description="会话列表")
    total: int = Field(..., description="总记录数")
    page: int = Field(..., description="当前页码")
    page_size: int = Field(..., description="每页大小")

##文件上传模块

#文件上传响应
class FileUploadResponse(BaseModel):
    id: int = Field(..., description="文件ID")
    filename: str = Field(..., description="存储文件名")
    original_name: str = Field(..., description="原始文件名")
    file_path: str = Field(..., description="文件路径")
    mime_type: Optional[str] = Field(None, description="MIME类型")
    size: int = Field(..., description="文件大小（字节）")
    created_at: datetime = Field(..., description="创建时间")

    class Config:
        from_attributes = True

##问题推荐模块

#创建Prompt模版请求
class PromptTemplateCreateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=100, description="模板标题")
    content: str = Field(..., min_length=1, description="模板内容")
    category: Optional[str] = Field(None, max_length=50, description="分类")

#Prompt模板响应
class PromptTemplateResponse(BaseModel):
    id: int = Field(..., description="模板ID")
    title: str = Field(..., description="模板标题")
    content: str = Field(..., description="模板内容")
    category: Optional[str] = Field(None, description="分类")
    is_public: bool = Field(..., description="是否为公共模板")
    created_at: datetime = Field(..., description="创建时间")

    class Config:
        from_attributes = True

#推荐问题响应
class PromptRecommendationResponse(BaseModel):
    recommendations: List[str] = Field(..., description="推荐问题列表")

## 模型切换模块

#模型信息响应
class ModelInfo(BaseModel):
    name: str = Field(..., description="模型名称")
    provider: str = Field(..., description="模型提供者")
    description: str = Field(..., description="模型描述")
    enabled: bool = Field(..., description="是否启用")

## 日志记录模块

#API日志响应
class APILogResponse(BaseModel):
    id: int = Field(..., description="日志ID")
    model_name: str = Field(..., description="调用的模型名称")
    status: str = Field(..., description="调用状态")
    latency_ms: int = Field(..., description="延迟时间（毫秒）")
    error_message: str = Field(..., description="错误信息")
    created_at: datetime = Field(..., description="创建时间")

    class Config:
        from_attributes = True

##统一错误响应

#统一错误响应格式
class ErrorResponse(BaseModel):
    code: int = Field(..., description="错误码")
    message: str = Field(..., description="错误描述")
    detail: Optional[str] = Field(None, description="详细信息")
    timestamp: datetime = Field(..., description="时间戳")