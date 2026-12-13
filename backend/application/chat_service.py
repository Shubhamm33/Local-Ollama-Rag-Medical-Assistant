"""Client asks a question -> find matching PDF chunks -> LLM writes the answer (RAG).

The browser sends the last few messages as `history`, so follow-up questions
("what about a headache too?") are understood in context.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from application.ollama_service import ask_llm, embed_question
from domain.models import Document, DocumentChunk
from domain.schemas import ChatResponse, ChatSource, ChatTurn

TOP_K = 4  # how many chunks to give the LLM
MAX_HISTORY = 6  # how many earlier messages to put in the prompt (small model -> keep short)

PROMPT_TEMPLATE = """You are a helpful medical assistant.
Use ONLY the context below, taken from medical documents, to answer.
Based on the user's symptoms, explain what the documents say about possible conditions and suggested care.
Use the conversation so far to understand follow-up questions.
If the context does not contain the answer, say you could not find it in the documents.
Always remind the user to consult a doctor for a proper diagnosis.

Context:
{context}

Conversation so far:
{conversation}

User: {question}
Answer:"""


def find_relevant_chunks(db: Session, search_text: str, k: int = TOP_K) -> list[ChatSource]:
    """Vector search: the k chunks whose embedding is closest to the search text's."""
    search_vector = embed_question(search_text)

    # cosine_distance: 0 = same meaning, bigger = less similar. Smallest first.
    rows = db.execute(
        select(DocumentChunk, Document.filename)
        .join(Document)
        .order_by(DocumentChunk.embedding.cosine_distance(search_vector))
        .limit(k)
    ).all()

    return [ChatSource(filename=filename, page=chunk.page, content=chunk.content) for chunk, filename in rows]


def build_search_text(question: str, history: list[ChatTurn]) -> str:
    """Text used for the vector search.

    A follow-up like "what about headache too?" alone matches poorly, so we add
    the user's previous message (their earlier symptoms) to the search.
    """
    previous_user_messages = [turn.content for turn in history if turn.role == "user"]
    if previous_user_messages:
        return f"{previous_user_messages[-1]}\n{question}"
    return question


def format_conversation(history: list[ChatTurn]) -> str:
    if not history:
        return "(this is the first message)"
    lines = []
    for turn in history:
        speaker = "User" if turn.role == "user" else "Assistant"
        lines.append(f"{speaker}: {turn.content}")
    return "\n".join(lines)


def build_prompt(question: str, sources: list[ChatSource], history: list[ChatTurn]) -> str:
    context = "\n\n".join(f"[{s.filename}, page {s.page}]\n{s.content}" for s in sources)
    return PROMPT_TEMPLATE.format(
        context=context,
        conversation=format_conversation(history),
        question=question,
    )


def answer_question(db: Session, question: str, history: list[ChatTurn]) -> ChatResponse:
    recent_history = history[-MAX_HISTORY:]

    sources = find_relevant_chunks(db, build_search_text(question, recent_history))
    if not sources:
        return ChatResponse(answer="No medical documents have been uploaded yet.", sources=[])

    answer = ask_llm(build_prompt(question, sources, recent_history))
    return ChatResponse(answer=answer, sources=sources)
