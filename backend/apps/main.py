"""CertiChain FastAPI application entry point."""
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import settings
from .database import Base, SessionLocal, engine
from .routes import ai, auth, certificates, health, verify
from .services.seed import seed_if_empty


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seeded = seed_if_empty(db)
        if seeded:
            print("[CertiChain] Seeded demo institutions and certificates (clearly labelled DEMO records).")
    finally:
        db.close()
    yield


app = FastAPI(
    title="CertiChain API",
    description="Backend for the CertiChain certificate registry: off-chain metadata, deterministic blockchain verification, QR codes and the CertiChain AI assistant.",
    version=settings.version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    return JSONResponse(status_code=500, content={"detail": f"Unexpected server error: {type(exc).__name__}"})


app.include_router(health.router)
app.include_router(auth.router)
app.include_router(certificates.router)
app.include_router(verify.router)
app.include_router(ai.router)


@app.get("/", include_in_schema=False)
def root():
    return {"name": "CertiChain API", "docs": "/docs", "health": "/api/health"}
