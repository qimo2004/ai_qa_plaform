import json
import time
from dataclasses import dataclass
from typing import Dict, List, Optional

import requests

from core.config import settings


@dataclass
class LLMResult:
    answer: str = ""
    latency_ms: int = 0
    status: str = "success"
    error_message: str = ""
    request_body: str = ""
    response_body: str = ""


class LLMClient:
    def __init__(self):
        self.available_models: Dict[str, Dict[str, str]] = {
            "mock": {
                "provider": "mock",
                "description": "Mock 模型 - 返回用户提问内容，用于测试",
                "base_url": "",
                "api_key": "",
            },
            "deepseek-ai/DeepSeek-V4-Pro": {
                "provider": "siliconflow",
                "description": "硅基流动 - DeepSeek-V4-Pro 模型",
                "base_url": settings.siliconflow_base_url,
                "api_key": settings.siliconflow_api_key,
            },
            "ZhipuAI/GLM-5.2": {
                "provider": "modelscope",
                "description": "ModelScope - GLM-5.2 模型",
                "base_url": settings.modelscope_base_url,
                "api_key": settings.modelscope_api_key,
            },
        }

    def list_models(self) -> List[Dict[str, str]]:
        """获取可用模型列表

        Returns:
            List[Dict[str, str]]: 模型列表，包含名称和描述
        """
        return [
            {
                "name": name,
                "provider": config["provider"],
                "description": config["description"],
                "enabled": bool(config["api_key"]),
            }
            for name, config in self.available_models.items()
        ]

    def get_model_config(self, model_name: str) -> Optional[Dict[str, str]]:
        """获取指定模型的配置信息

        Args:
            model_name: 模型名称

        Returns:
            Optional[Dict[str, str]]: 模型配置，包含provider、base_url、api_key等
        """
        return self.available_models.get(model_name)

    def chat(
        self,
        question: str,
        model_name: str = "mock",
        image_url: Optional[str] = None,
        history: Optional[List[Dict[str, str]]] = None,
    ) -> LLMResult:
        """调用大模型进行对话

        Args:
            question: 用户问题
            model_name: 模型名称，默认 mock
            image_url: 图片URL，用于多模态识别，可选
            history: 历史对话上下文，可选，格式为 [{"role": "user", "content": "..."}]

        Returns:
            LLMResult: 包含回答、延迟、状态等信息的结果对象
        """
        start_time = time.time()

        model_config = self.get_model_config(model_name)
        if not model_config:
            latency_ms = int((time.time() - start_time) * 1000)
            return LLMResult(
                answer="不支持的模型，请选择其他模型。",
                latency_ms=latency_ms,
                status="failed",
                error_message=f"Model {model_name} not found",
            )

        if model_config["provider"] == "mock":
            latency_ms = int((time.time() - start_time) * 1000)
            return LLMResult(
                answer=question,
                latency_ms=latency_ms,
                status="success",
                request_body=json.dumps({"question": question}),
                response_body=json.dumps({"answer": question}),
            )

        if not model_config["api_key"]:
            latency_ms = int((time.time() - start_time) * 1000)
            return LLMResult(
                answer=f"模型 {model_name} 的 API Key 未配置，请在 .env 文件中配置。",
                latency_ms=latency_ms,
                status="failed",
                error_message=f"API Key not configured for {model_name}",
            )

        messages: List[Dict[str, str]] = []

        if history:
            messages.extend(history)

        if image_url:
            messages.append(
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": question},
                        {"type": "image_url", "image_url": {"url": image_url}},
                    ],
                }
            )
        else:
            messages.append({"role": "user", "content": question})

        request_data = {
            "model": model_name,
            "messages": messages,
            "temperature": 0.3,
            "max_tokens": 4096,
        }

        request_body = json.dumps(request_data, ensure_ascii=False)

        try:
            response = requests.post(
                f"{model_config['base_url']}/chat/completions",
                headers={
                    "Authorization": f"Bearer {model_config['api_key']}",
                    "Content-Type": "application/json",
                },
                json=request_data,
                timeout=120,
            )
            response.raise_for_status()
            data = response.json()

            response_body = json.dumps(data, ensure_ascii=False)

            if "choices" in data and data["choices"]:
                answer = data["choices"][0]["message"]["content"]
            else:
                answer = data.get("message", "模型未返回有效回答")

            latency_ms = int((time.time() - start_time) * 1000)
            return LLMResult(
                answer=answer,
                latency_ms=latency_ms,
                status="success",
                request_body=request_body,
                response_body=response_body,
            )
        except requests.exceptions.RequestException as exc:
            latency_ms = int((time.time() - start_time) * 1000)
            return LLMResult(
                answer="模型调用失败，请稍后重试。",
                latency_ms=latency_ms,
                status="failed",
                error_message=str(exc),
                request_body=request_body,
                response_body="",
            )
        except Exception as exc:
            latency_ms = int((time.time() - start_time) * 1000)
            return LLMResult(
                answer="服务内部错误，请稍后重试。",
                latency_ms=latency_ms,
                status="failed",
                error_message=str(exc),
                request_body=request_body,
                response_body="",
            )