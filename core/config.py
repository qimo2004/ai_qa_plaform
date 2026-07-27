import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv(override=True)


@dataclass
class Settings:
    database_url: str = os.getenv("DATABASE_URL", "mysql+pymysql://root:123456@localhost:3306/ai_qa_platform")
    default_model: str = os.getenv("DEFAULT_MODEL", "mock")
    
    siliconflow_api_key: str = os.getenv("SILICONFLOW_API_KEY", "")
    siliconflow_base_url: str = os.getenv("SILICONFLOW_BASE_URL", "https://api.deepseek.com")
    siliconflow_model_name: str = os.getenv("SILICONFLOW_MODEL_NAME", "deepseek-chat")

    modelscope_api_key: str = os.getenv("MODELSCOPE_API_KEY", "")
    modelscope_base_url: str = os.getenv("MODELSCOPE_BASE_URL", "https://api-inference.modelscope.cn/v1")
    modelscope_model_name: str = os.getenv("MODELSCOPE_MODEL_NAME", "ZhipuAI/GLM-5.2")
    
    jwt_secret_key: str = os.getenv("JWT_SECRET_KEY", "ms-2b4318f4-0f31-461b-8d9e-f5af3ec83585")
    jwt_algorithm: str = os.getenv("JWT_ALGORITHM", "HS256")
    jwt_access_token_expire_minutes: int = int(os.getenv("JWT_ACCESS_TOKEN_EXPIRE_MINUTES", 30))
    upload_dir: str = os.getenv("UPLOAD_DIR", "./uploads")


settings = Settings()
