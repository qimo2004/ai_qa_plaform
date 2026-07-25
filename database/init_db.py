from database.session import Base, engine
from models.conversation import APILog, ChatSession, User


def init_db():
    Base.metadata.create_all(bind=engine)
    print("数据库表初始化完成")


if __name__ == "__main__":
    init_db()