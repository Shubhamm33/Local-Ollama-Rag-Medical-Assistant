import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from application.auth_service import seed_users
from domain.db import SessionLocal, init_db
from routers import auth, chat, documents, home

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Create tables, then make sure admin/client users exist.
    init_db()
    with SessionLocal() as db:
        seed_users(db)
    yield


app = FastAPI(
    debug=True,
    title="Local Rag Backend",
    description="Backend for Local RAG medical bot",
    version="0.1.0",
    lifespan=lifespan,
)

app.include_router(home.api, prefix="/api")
app.include_router(auth.api, prefix="/api")
app.include_router(documents.api, prefix="/api")
app.include_router(chat.api, prefix="/api")
