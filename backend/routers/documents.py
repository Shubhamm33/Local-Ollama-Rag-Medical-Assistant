from fastapi import APIRouter, HTTPException, UploadFile, status
from ollama import ResponseError

from application.document_service import EmptyPdfError, ingest_pdf, list_documents
from dependencies.container import AdminUser, DbSession
from domain.schemas import DocumentOut

api = APIRouter(prefix="/documents", tags=["documents"])

MAX_PDF_SIZE = 20 * 1024 * 1024  # 20 MB


@api.post("/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def upload_pdf(file: UploadFile, db: DbSession, admin: AdminUser) -> DocumentOut:
    """Admin only: upload a text-based PDF, embed it and store it in pgvector."""
    filename = file.filename or "upload.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    file_bytes = file.file.read()
    if len(file_bytes) > MAX_PDF_SIZE:
        raise HTTPException(status_code=413, detail="PDF is larger than 20 MB")
    if not file_bytes.startswith(b"%PDF"):
        raise HTTPException(status_code=400, detail="This file is not a valid PDF")

    try:
        return ingest_pdf(db, filename, file_bytes, admin)
    except EmptyPdfError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except (ConnectionError, ResponseError) as exc:
        raise HTTPException(status_code=503, detail=f"Ollama error: {exc}") from exc


@api.get("", response_model=list[DocumentOut])
def get_documents(db: DbSession, admin: AdminUser) -> list[DocumentOut]:
    """Admin only: list uploaded PDFs."""
    return list_documents(db)
