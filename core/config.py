import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass
class Settings:
    database_url: str = os.getenv("DATABASE_URL", "mysql+pymysql://root:123456@localhost:3306/ai_qa_platform")
    default_model: str = os.getenv("DEFAULT_MODEL", "deepseek-ai/DeepSeek-V4-Pro")
    model_api_key: str = os.getenv("MODELSCOPE_API_KEY", "ms-2b4318f4-0f31-461b-8d9e-f5af3ec83585")
    model_base_url: str = os.getenv("MODELSCOPE_BASE_URL", "https://api.siliconflow.cn/v1")


settings = Settings()