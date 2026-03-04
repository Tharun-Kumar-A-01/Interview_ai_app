from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import coding, ai, behavioral, progress, interview

app = FastAPI(title="AI Interview Platform API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(coding.router, prefix="/api/coding", tags=["coding"])
app.include_router(ai.router, prefix="/api/ai", tags=["ai"])
app.include_router(behavioral.router, prefix="/api/behavioral", tags=["behavioral"])
app.include_router(progress.router, prefix="/api/progress", tags=["progress"])
app.include_router(interview.router, prefix="/api/interview", tags=["interview"])


@app.get("/")
async def root():
    return {"message": "AI Interview Platform API", "version": "1.0.0"}


@app.get("/health")
async def health():
    return {"status": "healthy"}
