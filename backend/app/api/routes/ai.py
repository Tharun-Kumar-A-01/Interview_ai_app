from fastapi import APIRouter
from app.models.schemas import AIGenerateRequest, BehavioralAnswerRequest, ReportRequest
from app.services import ai_service
import os

router = APIRouter()


@router.get("/status")
async def ai_status():
    key = os.getenv("GROQ_API_KEY", "")
    return {"configured": bool(key)}


@router.post("/generate-questions")
async def generate_questions(req: AIGenerateRequest):
    questions = await ai_service.generate_coding_questions(
        topics=req.topics,
        difficulty=req.difficulty,
        qcount=req.qcount,
        model=req.model,
    )
    return {"questions": questions}


@router.post("/evaluate-behavioral")
async def evaluate_behavioral(req: BehavioralAnswerRequest):
    result = await ai_service.evaluate_behavioral_answer(
        question=req.question,
        answer=req.answer,
        job_role=req.job_role,
    )
    return result


@router.post("/generate-report")
async def generate_report(req: ReportRequest):
    report = await ai_service.generate_interview_report(
        session_data=req.session_data,
    )
    return report
