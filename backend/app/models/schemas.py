from pydantic import BaseModel, Field
from typing import Any


class ContestConfig(BaseModel):
    qcount: int = 3
    time: int = 60
    lang: str = "python"
    difficulty: str = "medium"
    topics: list[str] = []


class TestCase(BaseModel):
    input: dict[str, Any]
    expected: Any


class CodeRunRequest(BaseModel):
    code: str
    lang: str
    question_id: str
    test_cases: list[dict]
    function_name: str


class CodeSubmitRequest(BaseModel):
    code: str
    lang: str
    question_id: str
    question_title: str
    question_difficulty: str
    test_cases: list[dict]
    function_name: str
    points: int = 100
    time_spent: int = 0
    hints_used: int = 0


class AIGenerateRequest(BaseModel):
    topics: list[str]
    difficulty: str = "medium"
    qcount: int = 3
    model: str = "llama-3.3-70b-versatile"


class AIEvaluateRequest(BaseModel):
    code: str
    lang: str
    question: dict
    results: list[dict]
    time_spent: int = 0
    hints_used: int = 0


class BehavioralQuestion(BaseModel):
    id: str
    category: str
    question: str
    follow_ups: list[str] = []


class BehavioralAnswerRequest(BaseModel):
    question_id: str
    question: str
    answer: str
    job_role: str = "Software Engineer"


class ReportRequest(BaseModel):
    session_data: dict


class SessionSave(BaseModel):
    id: str
    date: str
    lang: str
    topics: list[str] = []
    score: int = 0
    solved: int = 0
    total: int = 0
    mode: str = "bank"
    questions: list[dict] = []
    behavioral_results: list[dict] = []
