from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool
from .config import DATABASE_URL, SERVERLESS

if SERVERLESS:
    # Pooled connection string goes through PgBouncer: keep no local pool and do not
    # use server-side prepared statements (they do not survive transaction pooling).
    engine = create_engine(
        DATABASE_URL,
        poolclass=NullPool,
        connect_args={"connect_timeout": 15, "prepare_threshold": None},
    )
else:
    engine = create_engine(DATABASE_URL, pool_pre_ping=True, connect_args={"connect_timeout": 3})
SessionLocal = sessionmaker(bind=engine)
