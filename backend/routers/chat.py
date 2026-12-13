from fastapi import APIRouter, HTTPException
from ollama import ResponseError

from application.chat_service import answer_question
from dependencies.container import CurrentUser, DbSession
from domain.schemas import ChatRequest, ChatResponse

api = APIRouter(prefix="/chat", tags=["chat"])


@api.post("", response_model=ChatResponse)
def chat(body: ChatRequest, db: DbSession, user: CurrentUser) -> ChatResponse:
    """Any logged-in user: ask a question, get an answer built from the uploaded PDFs."""
    try:
        return answer_question(db, body.message, body.history)
    except (ConnectionError, ResponseError) as exc:
        raise HTTPException(status_code=503, detail=f"Ollama error: {exc}") from exc
