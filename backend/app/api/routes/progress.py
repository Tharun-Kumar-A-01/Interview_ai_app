from fastapi import APIRouter, HTTPException
from app.models.schemas import SessionSave
from datetime import datetime

router = APIRouter()

# In-memory session store (replace with a DB in production)
_sessions: dict = {}


@router.post("/sessions")
async def save_session(session: SessionSave):
    _sessions[session.id] = session.model_dump()
    return {"message": "Session saved", "id": session.id}


@router.get("/sessions")
async def get_sessions():
    sessions = sorted(_sessions.values(), key=lambda s: s.get("date", ""), reverse=True)
    return {"sessions": sessions, "total": len(sessions)}


@router.get("/sessions/{session_id}")
async def get_session(session_id: str):
    session = _sessions.get(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


@router.delete("/sessions/{session_id}")
async def delete_session(session_id: str):
    if session_id not in _sessions:
        raise HTTPException(status_code=404, detail="Session not found")
    del _sessions[session_id]
    return {"message": "Session deleted"}


@router.get("/stats")
async def get_stats():
    if not _sessions:
        return {
            "total_sessions": 0,
            "total_problems_solved": 0,
            "avg_score": 0,
            "best_score": 0,
            "total_time_spent": 0,
            "languages_used": {},
            "difficulty_breakdown": {"Easy": 0, "Medium": 0, "Hard": 0},
            "recent_sessions": [],
        }

    sessions = list(_sessions.values())
    total = len(sessions)
    scores = [s.get("score", 0) for s in sessions]
    solved = [s.get("solved", 0) for s in sessions]
    langs: dict = {}
    diff_breakdown = {"Easy": 0, "Medium": 0, "Hard": 0}

    for s in sessions:
        lang = s.get("lang", "unknown")
        langs[lang] = langs.get(lang, 0) + 1
        for q in s.get("questions", []):
            if q.get("status") == "solved":
                diff = q.get("difficulty", "Medium")
                diff_breakdown[diff] = diff_breakdown.get(diff, 0) + 1

    recent = sorted(sessions, key=lambda s: s.get("date", ""), reverse=True)[:5]

    return {
        "total_sessions": total,
        "total_problems_solved": sum(solved),
        "avg_score": round(sum(scores) / total, 1) if total else 0,
        "best_score": max(scores) if scores else 0,
        "total_time_spent": sum(s.get("time_spent", 0) for s in sessions),
        "languages_used": langs,
        "difficulty_breakdown": diff_breakdown,
        "recent_sessions": recent,
    }
