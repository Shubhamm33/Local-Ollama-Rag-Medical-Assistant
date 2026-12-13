"""Everything that talks to Ollama on the host machine (via LangChain).

backend (container) --HTTP--> Ollama (host) at settings.ollama_url
"""

import re

from langchain_ollama import ChatOllama, OllamaEmbeddings

from config import settings

# Embedding model: turns text into a list of 768 numbers.
embeddings = OllamaEmbeddings(model=settings.embed_model, base_url=settings.ollama_url)

# Chat model: writes the answer.
llm = ChatOllama(model=settings.chat_model, base_url=settings.ollama_url, temperature=0.2)


# nomic-embed-text works best when told whether the text is a stored
# document or a search question, using these prefixes.
def embed_chunks(texts: list[str]) -> list[list[float]]:
    """Embed PDF chunks (used when admin uploads)."""
    return embeddings.embed_documents([f"search_document: {t}" for t in texts])


def embed_question(question: str) -> list[float]:
    """Embed the user's question (used when chatting)."""
    return embeddings.embed_query(f"search_query: {question}")


def ask_llm(prompt: str) -> str:
    """Send a prompt to the chat model and return its text reply."""
    reply = llm.invoke(prompt).content
    text = reply if isinstance(reply, str) else str(reply)
    # deepseek-r1 writes its reasoning inside <think>...</think>; hide it from the user.
    return re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL).strip()
