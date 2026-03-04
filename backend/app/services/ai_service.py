import os
import json
import re
import random
import httpx
from dotenv import load_dotenv

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
GROQ_MODEL = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


async def _groq_call(prompt: str, key: str, model: str = None, max_tokens: int = 2000, temperature: float = 0.85, system: str = None) -> str:
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})
    async with httpx.AsyncClient(timeout=60.0) as client:
        resp = await client.post(
            GROQ_URL,
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"},
            json={
                "model": model or GROQ_MODEL,
                "messages": messages,
                "max_tokens": max_tokens,
                "temperature": temperature,
            },
        )
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"].strip()


def _parse_json_from_text(text: str) -> dict:
    # Strip markdown code fences
    text = re.sub(r"```(?:json)?\s*", "", text)
    text = text.strip().rstrip("`")

    match = re.search(r"\{[\s\S]*\}", text)
    if not match:
        raise ValueError("No JSON found in AI response")
    raw = match.group(0)

    # Only strip truly problematic control chars (NOT \n, \r, \t which are valid JSON whitespace)
    raw = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", raw)

    # Try parsing directly first
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        pass

    # Fix common LLM JSON issues:
    # 1. Remove trailing commas before } or ]
    fixed = re.sub(r",\s*([}\]])", r"\1", raw)
    # 2. Remove single-line comments
    fixed = re.sub(r"//[^\n]*", "", fixed)

    try:
        return json.loads(fixed)
    except json.JSONDecodeError:
        pass

    # 3. Try replacing single-quoted keys/values with double quotes
    fixed2 = re.sub(r"(?<=[\{,\[])\s*'([^']+?)'\s*:", r' "\1":', fixed)
    fixed2 = re.sub(r":\s*'([^']*?)'(?=\s*[,\}\]])", r': "\1"', fixed2)

    try:
        return json.loads(fixed2)
    except json.JSONDecodeError:
        pass

    # 4. Try fixing unescaped newlines inside string values
    # Replace actual newlines inside JSON strings with \\n
    def fix_string_newlines(s):
        result = []
        in_string = False
        escape = False
        for ch in s:
            if escape:
                result.append(ch)
                escape = False
                continue
            if ch == '\\':
                escape = True
                result.append(ch)
                continue
            if ch == '"':
                in_string = not in_string
                result.append(ch)
                continue
            if in_string and ch == '\n':
                result.append('\\n')
                continue
            if in_string and ch == '\r':
                result.append('\\r')
                continue
            if in_string and ch == '\t':
                result.append('\\t')
                continue
            result.append(ch)
        return ''.join(result)

    try:
        return json.loads(fix_string_newlines(fixed))
    except json.JSONDecodeError:
        pass

    raise ValueError(f"Could not parse JSON from AI response: {raw[:200]}")


async def generate_coding_questions(topics: list, difficulty: str, qcount: int, model: str = None) -> list:
    key = GROQ_API_KEY
    if not key:
        raise ValueError("No Groq API key provided")

    diff_map = {"easy": "Easy", "medium": "Medium", "hard": "Hard", "mixed": "Medium/Hard mix"}
    diff_label = diff_map.get(difficulty, "Medium")
    questions = []

    for i in range(qcount):
        shuffled = topics.copy()
        random.shuffle(shuffled)
        combo = shuffled[: min(2, len(shuffled))]
        q_diff = ("Medium" if i % 2 == 0 else "Hard") if diff_label == "Medium/Hard mix" else diff_label
        pts = 100 if q_diff == "Easy" else 150 if q_diff == "Medium" else 200
        time_est = "10-15 min" if q_diff == "Easy" else "15-25 min" if q_diff == "Medium" else "25-35 min"

        prompt = f"""You are a technical interview question creator. Create ONE original coding problem that:
- Combines these concepts: {' + '.join(combo)}
- Difficulty: {q_diff}
- Must NOT be an exact LeetCode problem; be creative with the scenario.

You MUST respond with ONLY a valid JSON object. No markdown, no code fences, no explanation.
Use double quotes for all strings. No trailing commas. No comments.

{{
  "title": "Problem title",
  "difficulty": "{q_diff}",
  "patterns": {json.dumps(combo)},
  "description": "Full description using <strong> for emphasis and <br><br> for paragraphs.",
  "examples": [{{"input": "param = value", "output": "result", "explanation": "why"}}],
  "constraints": ["constraint 1", "constraint 2", "constraint 3"],
  "hints": ["hint 1", "hint 2", "hint 3"],
  "testCases": [
    {{"input": {{"param": "value"}}, "expected": "result"}},
    {{"input": {{"param": "value2"}}, "expected": "result2"}},
    {{"input": {{"param": "value3"}}, "expected": "result3"}},
    {{"input": {{"param": "value4"}}, "expected": "result4"}}
  ],
  "starterPython": "def functionName(param):\\n    # Your code here\\n    pass",
  "starterJS": "function functionName(param) {{\\n    // Your code here\\n}}",
  "starterJava": "class Solution {{\\n    public int functionName(int param) {{\\n        return 0;\\n    }}\\n}}",
  "functionName": "functionName",
  "points": {pts},
  "timeEst": "{time_est}"
}}"""

        generated = False
        for attempt in range(3):
            try:
                text = await _groq_call(prompt, key, model, max_tokens=2000, temperature=0.7)
                q = _parse_json_from_text(text)
                questions.append({
                    "id": f"ai-{i}-{combo[0].lower().replace(' ', '-')}",
                    "title": q.get("title", f"Challenge {i+1}"),
                    "difficulty": q.get("difficulty", q_diff),
                    "patterns": q.get("patterns", combo),
                    "description": q.get("description", "Solve the problem."),
                    "examples": q.get("examples", [{"input": "See description", "output": "See description"}]),
                    "constraints": q.get("constraints", ["1 ≤ n ≤ 10⁴"]),
                    "hints": q.get("hints", ["Think step by step"]),
                    "testCases": q.get("testCases", [{"input": {"n": 1}, "expected": 1}]),
                    "starterCode": {
                        "python": q.get("starterPython", "def solve(n):\n    pass").replace("\\n", "\n"),
                        "javascript": q.get("starterJS", "function solve(n) {}").replace("\\n", "\n"),
                        "java": q.get("starterJava", "class Solution { public int solve(int n) { return 0; } }").replace("\\n", "\n"),
                        "cpp": "class Solution {\npublic:\n    int solve(int n) {\n        return 0;\n    }\n};",
                    },
                    "points": q.get("points", pts),
                    "timeEst": q.get("timeEst", time_est),
                    "functionName": q.get("functionName", "solve"),
                    "aiGenerated": True,
                })
                generated = True
                break
            except Exception as e:
                if attempt >= 2:
                    raise Exception(f"Failed to generate question {i+1}: {e}")

    return questions


async def evaluate_coding_solution(code: str, question: dict, results: list, time_spent: int, hints_used: int, lang: str = "python") -> dict:
    key = GROQ_API_KEY
    if not key:
        return _fallback_coding_eval(results)

    passed = sum(1 for r in results if r.get("pass"))
    total = len(results)

    prompt = f"""You are an expert coding interview evaluator.

Problem: {question.get('title', 'Unknown')} ({question.get('difficulty', 'Medium')})
Test Results: {passed}/{total} passed
Time Spent: {time_spent}s, Hints Used: {hints_used}

Code ({lang}):
```
{code[:2000]}
```

Respond ONLY with JSON:
{{
  "score": <0-100>,
  "correctness": <0-100>,
  "efficiency": <0-100>,
  "code_quality": <0-100>,
  "feedback": "2-3 sentence assessment",
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement 1", "improvement 2"],
  "time_complexity": "O(?)",
  "space_complexity": "O(?)",
  "suggested_approach": "Brief description of optimal approach"
}}"""

    try:
        text = await _groq_call(prompt, key, max_tokens=800, temperature=0.3)
        return _parse_json_from_text(text)
    except Exception:
        return _fallback_coding_eval(results)


def _fallback_coding_eval(results: list) -> dict:
    passed = sum(1 for r in results if r.get("pass"))
    total = max(len(results), 1)
    score = int((passed / total) * 80)
    return {
        "score": score,
        "correctness": int((passed / total) * 100),
        "efficiency": 60,
        "code_quality": 60,
        "feedback": f"Solution passed {passed}/{total} test cases.",
        "strengths": ["Attempted the problem"],
        "improvements": ["Review failing test cases"],
        "time_complexity": "O(?)",
        "space_complexity": "O(?)",
        "suggested_approach": "Review the problem constraints for hints.",
    }


async def evaluate_behavioral_answer(question: str, answer: str, job_role: str = "Software Engineer") -> dict:
    key = GROQ_API_KEY
    if not key:
        return _fallback_behavioral_eval(answer)

    prompt = f"""You are an expert interviewer evaluating a behavioral answer.

Role: {job_role}
Question: {question}
Answer: {answer[:1500]}

Evaluate using STAR method. Respond ONLY with JSON:
{{
  "score": <0-100>,
  "star_breakdown": {{"situation": <0-25>, "task": <0-25>, "action": <0-25>, "result": <0-25>}},
  "feedback": "2-3 sentence assessment",
  "strengths": ["strength 1", "strength 2"],
  "improvements": ["improvement 1", "improvement 2"],
  "follow_up_suggestion": "A follow-up question"
}}"""

    try:
        text = await _groq_call(prompt, key, max_tokens=600, temperature=0.3)
        return _parse_json_from_text(text)
    except Exception:
        return _fallback_behavioral_eval(answer)


def _fallback_behavioral_eval(answer: str) -> dict:
    wc = len(answer.split())
    score = min(70, max(20, wc * 2))
    return {
        "score": score,
        "star_breakdown": {"situation": 15, "task": 15, "action": 15, "result": 10},
        "feedback": "Answer received. Use the STAR method for more structured responses.",
        "strengths": ["Provided an answer"],
        "improvements": ["Add specific metrics/outcomes", "Use STAR format clearly"],
        "follow_up_suggestion": "Can you elaborate on the outcome?",
    }


async def generate_interview_report(session_data: dict) -> dict:
    key = GROQ_API_KEY
    if not key:
        return {
            "overall_score": session_data.get("score", 0),
            "recommendation": "Consider",
            "summary": "Interview session completed. Configure a Groq API key for AI-generated reports.",
            "technical_score": session_data.get("score", 0),
            "behavioral_score": 50,
            "communication_score": 50,
            "problem_solving_score": session_data.get("score", 0),
            "key_strengths": ["Completed the session"],
            "areas_for_improvement": ["Continue practicing"],
            "detailed_feedback": {"coding": "N/A", "behavioral": "N/A", "overall": "N/A"},
            "next_steps": "Review feedback and practice more problems",
        }

    prompt = f"""You are a senior technical interviewer generating a final assessment report.

Session Summary:
{json.dumps(session_data, indent=2)[:3000]}

Generate a comprehensive report as JSON:
{{
  "overall_score": <0-100>,
  "recommendation": "Strong Hire / Hire / Consider / No Hire",
  "summary": "3-4 sentence executive summary",
  "technical_score": <0-100>,
  "behavioral_score": <0-100>,
  "communication_score": <0-100>,
  "problem_solving_score": <0-100>,
  "key_strengths": ["strength 1", "strength 2", "strength 3"],
  "areas_for_improvement": ["area 1", "area 2"],
  "detailed_feedback": {{
    "coding": "Detailed coding assessment",
    "behavioral": "Detailed behavioral assessment",
    "overall": "Overall candidate profile"
  }},
  "next_steps": "Recommended next steps"
}}
Return ONLY the JSON."""

    try:
        text = await _groq_call(prompt, key, max_tokens=1000, temperature=0.3)
        return _parse_json_from_text(text)
    except Exception:
        return {
            "overall_score": session_data.get("score", 0),
            "recommendation": "Consider",
            "summary": "Report generation failed. Please try again.",
            "technical_score": 0, "behavioral_score": 0,
            "communication_score": 0, "problem_solving_score": 0,
            "key_strengths": [], "areas_for_improvement": [],
            "detailed_feedback": {"coding": "N/A", "behavioral": "N/A", "overall": "N/A"},
            "next_steps": "Retry report generation",
        }
