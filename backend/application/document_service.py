"""Admin uploads a PDF -> load -> split -> embed -> save in pgvector."""

import os
import tempfile

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from application.ollama_service import embed_chunks
from application.pdf_loader import load_pdf, split_pages
from domain.models import Document, DocumentChunk, User
from domain.schemas import DocumentOut


class EmptyPdfError(ValueError):
    """Raised when no text could be read from the PDF (e.g. a scanned image)."""


def ingest_pdf(db: Session, filename: str, file_bytes: bytes, user: User) -> DocumentOut:
    # 1. LangChain loaders read from a file path, so write the upload to a temp file.
    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
        tmp.write(file_bytes)
        tmp_path = tmp.name
    try:
        pages = load_pdf(tmp_path)
    finally:
        os.remove(tmp_path)

    # 2. Split pages into chunks.
    chunks = split_pages(pages)
    if not chunks:
        raise EmptyPdfError("No text found in this PDF. Is it a scanned image?")

    # 3. Ask Ollama for one embedding per chunk.
    vectors = embed_chunks([c.page_content for c in chunks])

    # 4. Save the document and all its chunks in one transaction.
    document = Document(filename=filename, uploaded_by=user.id)
    for index, (chunk, vector) in enumerate(zip(chunks, vectors)):
        document.chunks.append(
            DocumentChunk(
                chunk_index=index,
                page=chunk.metadata.get("page", 0) + 1,  # make pages start at 1
                content=chunk.page_content,
                embedding=vector,
            )
        )
    db.add(document)
    db.commit()
    db.refresh(document)

    return DocumentOut(
        id=document.id,
        filename=document.filename,
        chunk_count=len(chunks),
        created_at=document.created_at,
    )


def list_documents(db: Session) -> list[DocumentOut]:
    """All uploaded documents with how many chunks each has, newest first."""
    rows = db.execute(
        select(Document, func.count(DocumentChunk.id))
        .outerjoin(DocumentChunk)
        .group_by(Document.id)
        .order_by(Document.created_at.desc())
    ).all()
    return [
        DocumentOut(id=doc.id, filename=doc.filename, chunk_count=count, created_at=doc.created_at)
        for doc, count in rows
    ]
