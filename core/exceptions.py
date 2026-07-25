class AppException(Exception):
    """应用异常基类"""
    def __init__(self, message: str, code: str = "UNKNOWN"):
        self.message = message
        self.code = code
        super().__init__(message)


class ModelNotFoundException(AppException):
    """模型不存在"""
    def __init__(self, model_name: str):
        super().__init__(f"模型 '{model_name}' 不存在", code="MODEL_NOT_FOUND")


class ModelCallException(AppException):
    """模型调用失败"""
    def __init__(self, detail: str):
        super().__init__(f"模型调用失败: {detail}", code="MODEL_CALL_FAILED")


class DatabaseException(AppException):
    """数据库操作失败"""
    def __init__(self, detail: str):
        super().__init__(f"数据库操作失败: {detail}", code="DB_ERROR")