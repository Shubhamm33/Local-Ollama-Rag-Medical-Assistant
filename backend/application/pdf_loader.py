"""Step 1 of ingestion: read a PDF and cut its text into small chunks (LangChain)."""

from langchain_community.document_loaders import PyPDFLoader
from langchain_core.documents import Document as LCDocument
from langchain_text_splitters import RecursiveCharacterTextSplitter

from config import settings


def load_pdf(file_path: str) -> list[LCDocument]:
    """Read a PDF. Returns one LangChain Document per page.

    Each Document has:
      .page_content -> the page text
      .metadata     -> {"page": 0, "source": "...", ...}   (page starts at 0)
    """
    loader = PyPDFLoader(file_path)
    return loader.load()


def split_pages(pages: list[LCDocument]) -> list[LCDocument]:
    """Cut pages into smaller overlapping chunks.

    Small chunks = more precise search results.
    Overlap = a sentence cut at a chunk border still appears whole in one chunk.
    The page number in .metadata is kept on every chunk.
    """
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=settings.chunk_size,
        chunk_overlap=settings.chunk_overlap,
    )
    chunks = splitter.split_documents(pages)
    # Drop empty chunks (e.g. blank pages).
    return [c for c in chunks if c.page_content.strip()]
