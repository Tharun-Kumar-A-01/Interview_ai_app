from fastapi import APIRouter
from app.models.schemas import BehavioralAnswerRequest
from app.services import ai_service

router = APIRouter()

BEHAVIORAL_QUESTIONS = [
    {"id": "b1", "category": "leadership", "question": "Tell me about a time you led a team through a difficult project.", "follow_ups": ["How did you handle disagreements?", "What would you do differently?"]},
    {"id": "b2", "category": "problem_solving", "question": "Tell me about the most complex technical problem you have solved.", "follow_ups": ["What was your thought process?", "What alternatives did you consider?"]},
    {"id": "b3", "category": "teamwork", "question": "Give an example of a time you worked effectively as part of a team.", "follow_ups": ["What was your specific contribution?", "How did you handle different work styles?"]},
]

QUESTIONS_MAP = {q["id"]: q for q in BEHAVIORAL_QUESTIONS}
CATEGORIES = list(set(q["category"] for q in BEHAVIORAL_QUESTIONS))


@router.get("/questions")
async def get_questions(category: str = None):
    if category:
        filtered = [q for q in BEHAVIORAL_QUESTIONS if q["category"] == category]
        return {"questions": filtered, "total": len(filtered), "categories": CATEGORIES}
    return {"questions": BEHAVIORAL_QUESTIONS, "total": len(BEHAVIORAL_QUESTIONS), "categories": CATEGORIES}


@router.get("/questions/{question_id}")
async def get_question(question_id: str):
    q = QUESTIONS_MAP.get(question_id)
    if not q:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Question not found")
    return q


@router.post("/evaluate")
async def evaluate_answer(req: BehavioralAnswerRequest):
    result = await ai_service.evaluate_behavioral_answer(
        question=req.question,
        answer=req.answer,
        job_role=req.job_role,
    )
    return result
