from fastapi import APIRouter

from ..config import settings
from ..schemas import ChatRequest, ChatResponse
from ..services.ai import chat as run_chat

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.get("/status")
def ai_status():
    return {
        "configured": bool(settings.gemini_api_key),
        "provider": "gemini" if settings.gemini_api_key else "offline-guide",
        "model": settings.gemini_model if settings.gemini_api_key else None,
    }


@router.post("/chat", response_model=ChatResponse)
def chat(payload: ChatRequest):
    result = run_chat(payload.message, [m.model_dump() for m in payload.history])
    return ChatResponse(**result)
