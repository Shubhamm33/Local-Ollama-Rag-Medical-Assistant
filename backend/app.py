import uvicorn
from fastapi import FastAPI
from routers import home

app = FastAPI(
    debug=True,
    title="Local Rag Backend",
    description="Backend for Local RAG medical bot",
    version="0.1.0"
)

app.include_router(home.api, prefix="/api")

# if __name__ == '__main__':
#     uvicorn.run(
#         "app:app",
#         reload=True
#     )