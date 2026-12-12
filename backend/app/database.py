import socket
from collections.abc import Generator
from urllib.parse import urlsplit

import dns.resolver
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import NullPool

from app.config import get_settings


class Base(DeclarativeBase):
    """Base SQLAlchemy declarative model."""


def resolve_pg_connect_args(url: str) -> dict:
    """Resolve Postgres host via public DNS fallback if local DNS refuses lookup."""
    if url.startswith("sqlite"):
        return {"check_same_thread": False}
    parsed = urlsplit(url)
    host = parsed.hostname
    port = parsed.port or 5432
    if not host:
        return {}
    try:
        socket.getaddrinfo(host, port)
        return {}
    except socket.gaierror:
        try:
            resolver = dns.resolver.Resolver(configure=False)
            resolver.nameservers = ["8.8.8.8", "1.1.1.1"]
            resolver.lifetime = 3.0
            answers = resolver.resolve(host, "A")
            if answers:
                return {"hostaddr": str(answers[0])}
        except Exception:
            pass
        return {}


def build_engine(url: str | None = None):
    target_url = url or get_settings().sqlalchemy_database_url
    connect_args = resolve_pg_connect_args(target_url)
    if target_url.startswith("sqlite"):
        return create_engine(target_url, connect_args=connect_args)
    # Neon serverless Postgres works best with pool_pre_ping and NullPool
    return create_engine(
        target_url,
        connect_args=connect_args,
        pool_pre_ping=True,
        pool_recycle=300,
        poolclass=NullPool if "neon.tech" in target_url else None,
    )


engine = build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session, None, None]:
    """Yield a transactional database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
