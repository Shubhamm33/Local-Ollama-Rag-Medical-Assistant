from typing import Literal

from pydantic import BaseModel, Field


class ChatTurn(BaseModel):
    """One earlier message in the conversation."""

    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    # Earlier messages, oldest first. The browser keeps them and sends the last few.
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)


class ChatSource(BaseModel):
    """A PDF chunk that was used to build the answer."""

    filename: str
    page: int
    content: str


class ChatResponse(BaseModel):
    answer: str
    sources: list[ChatSource]
