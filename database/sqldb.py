from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, scoped_session
from core.app_config import settings

DATABASE_URL = "sqlite:///{}".format(settings.SQLITE_DATABASE_PATH)
engine = create_engine(DATABASE_URL)
SessionFactory = sessionmaker( bind=engine)
session = SessionFactory()
ScopedSession = scoped_session(SessionFactory)

Base = declarative_base()
