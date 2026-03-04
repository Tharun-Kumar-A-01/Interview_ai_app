import json
import re
import httpx
import os
from dotenv import load_dotenv

load_dotenv()

JUDGE0_URL = os.getenv("JUDGE0_URL", "https://ce.judge0.com")
LANG_IDS = {"python": 71, "javascript": 63, "java": 62, "cpp": 54}


async def run_on_judge0(source_code: str, language: str, stdin: str = "") -> dict:
    lang_id = LANG_IDS.get(language)
    if not lang_id:
        return {"error": f"Language '{language}' not supported"}
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.post(
                f"{JUDGE0_URL}/submissions?wait=true&base64_encoded=false",
                headers={"Content-Type": "application/json"},
                json={
                    "language_id": lang_id,
                    "source_code": source_code,
                    "stdin": stdin,
                    "cpu_time_limit": 5,
                    "memory_limit": 128000,
                },
            )
            resp.raise_for_status()
            return resp.json()
    except httpx.TimeoutException:
        return {"status": {"id": 5}, "stdout": None, "stderr": "Timeout"}
    except Exception as e:
        return {"error": str(e)}


def _coerce_value(v):
    """Try to parse stringified JSON values back to native types.
    AI-generated test cases sometimes store lists/numbers as strings."""
    if not isinstance(v, str):
        return v
    s = v.strip()
    # Try parsing as JSON (handles "[1,2,3]", "true", "123", etc.)
    try:
        parsed = json.loads(s)
        # Only coerce if result is a non-string type (list, int, float, bool, dict)
        if not isinstance(parsed, str):
            return parsed
    except (json.JSONDecodeError, ValueError):
        pass
    return v


def _serialize_arg_python(v) -> str:
    """Serialize a value as a Python literal."""
    v = _coerce_value(v)
    if isinstance(v, bool):
        return "True" if v else "False"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, list):
        return "[" + ", ".join(_serialize_arg_python(x) for x in v) + "]"
    if isinstance(v, dict):
        items = ", ".join(f"{_serialize_arg_python(k)}: {_serialize_arg_python(val)}" for k, val in v.items())
        return "{" + items + "}"
    if v is None:
        return "None"
    # String — use repr for proper quoting
    return repr(v)


def _serialize_arg_js(v) -> str:
    """Serialize a value as a JavaScript literal."""
    v = _coerce_value(v)
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, list):
        return "[" + ", ".join(_serialize_arg_js(x) for x in v) + "]"
    if isinstance(v, dict):
        return json.dumps(v)
    if v is None:
        return "null"
    return json.dumps(v)


def build_python_source(code: str, test_case: dict, fn_name: str) -> str:
    args = list(test_case.get("input", {}).values())
    args_str = ", ".join(_serialize_arg_python(a) for a in args)
    # Strip any trailing function calls / print statements the user may have from starter code
    lines = code.rstrip().split("\n")
    cleaned = []
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("print(") and fn_name in stripped and not line.startswith(" ") and not line.startswith("\t"):
            continue
        cleaned.append(line)
    clean_code = "\n".join(cleaned)
    return f"""{clean_code}

import json as __json
__result = {fn_name}({args_str})
if isinstance(__result, (list, dict, tuple)):
    print(__json.dumps(__result))
elif isinstance(__result, bool):
    print(__json.dumps(__result))
else:
    print(__result)
"""


def build_js_source(code: str, test_case: dict, fn_name: str) -> str:
    args = list(test_case.get("input", {}).values())
    args_str = ", ".join(_serialize_arg_js(a) for a in args)
    # Strip trailing console.log calls from starter code
    lines = code.rstrip().split("\n")
    cleaned = []
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("console.log(") and fn_name in stripped:
            continue
        cleaned.append(line)
    clean_code = "\n".join(cleaned)
    return f"""{clean_code}

const __result = {fn_name}({args_str});
if (typeof __result === 'object' && __result !== null) {{
    console.log(JSON.stringify(__result));
}} else if (typeof __result === 'boolean') {{
    console.log(JSON.stringify(__result));
}} else {{
    console.log(__result);
}}
"""



def build_java_source(code: str, test_case: dict) -> str | None:
    m = re.search(r"public\s+([\w\[\]<>]+)\s+(\w+)\s*\(([^)]*)\)", code)
    if not m:
        return None
    ret_type, method, param_str = m.group(1), m.group(2), m.group(3)
    params = [p.strip() for p in param_str.split(",") if p.strip()]
    args = [_coerce_value(v) for v in test_case.get("input", {}).values()]

    decls = []
    for i, (p, v) in enumerate(zip(params, args)):
        if "int[]" in p:
            decls.append(f'int[] arg{i} = {{{",".join(str(x) for x in v)}}};')
        elif "String[]" in p:
            quoted = ",".join('"' + str(x) + '"' for x in v)
            decls.append(f'String[] arg{i} = {{{quoted}}};')
        elif "String" in p:
            decls.append(f'String arg{i} = "{v}";')
        elif "boolean" in p:
            decls.append(f"boolean arg{i} = {str(v).lower()};")
        else:
            decls.append(f'{p.split()[0]} arg{i} = {v};')

    arg_names = ", ".join(f"arg{i}" for i in range(len(params)))
    if ret_type in ("int[]", "long[]", "boolean[]", "String[]"):
        print_stmt = 'System.out.println(java.util.Arrays.toString(result).replaceAll(", ",","));'
    else:
        print_stmt = "System.out.println(result);"

    return "\n".join([
        "import java.util.*;",
        "",
        code,
        "",
        "class Main {",
        "    public static void main(String[] a) {",
        "        Solution sol = new Solution();",
        *[f"        {d}" for d in decls],
        f"        {ret_type} result = sol.{method}({arg_names});",
        f"        {print_stmt}",
        "    }",
        "}",
    ])


def build_cpp_source(code: str, test_case: dict, fn_name: str) -> str:
    args = [_coerce_value(v) for v in test_case.get("input", {}).values()]

    def _cpp_literal(v):
        if isinstance(v, bool):
            return "true" if v else "false"
        if isinstance(v, (int, float)):
            return str(v)
        if isinstance(v, list):
            return "{" + ", ".join(_cpp_literal(x) for x in v) + "}"
        return json.dumps(v)

    args_str = ", ".join(_cpp_literal(a) for a in args)
    return f"""#include <bits/stdc++.h>
using namespace std;

{code}

int main() {{
    Solution sol;
    auto result = sol.{fn_name}({args_str});
    cout << result << endl;
    return 0;
}}"""


def deep_equal(a, b) -> bool:
    if a == b:
        return True
    if isinstance(a, list) and isinstance(b, list):
        if len(a) != len(b):
            return False
        return all(deep_equal(x, y) for x, y in zip(a, b))
    try:
        return str(a).strip() == str(b).strip()
    except Exception:
        return False


def parse_judge0_result(result: dict, expected) -> dict:
    expected = _coerce_value(expected)
    status = result.get("status", {})
    status_id = status.get("id") if isinstance(status, dict) else None

    if result.get("error"):
        return {"pass": False, "result": str(result["error"]), "error": True}
    if status_id == 6:
        ce = (result.get("compile_output") or "No compile output").strip()
        return {"pass": False, "result": f"Compilation Error: {ce}", "error": True}
    if status_id == 5:
        return {"pass": False, "result": "Time Limit Exceeded (5s)", "error": True}
    if status_id and 7 <= status_id <= 12:
        msg = (result.get("stderr") or result.get("message") or "Unknown error").strip()
        return {"pass": False, "result": f"Runtime Error: {msg}", "error": True}

    stdout = (result.get("stdout") or "").strip()
    stderr = (result.get("stderr") or "").strip()

    if not stdout and stderr:
        return {"pass": False, "result": f"Error: {stderr}", "error": True}
    if not stdout:
        return {"pass": False, "result": "No output. Did your method return a value?", "error": True}

    try:
        normalized = stdout.replace(" ", "")
        try:
            actual = json.loads(normalized)
        except Exception:
            actual = stdout
        return {"pass": deep_equal(actual, expected), "result": actual}
    except Exception:
        return {"pass": str(stdout) == str(expected), "result": stdout}


async def execute_test_case(code: str, language: str, test_case: dict, fn_name: str) -> dict:
    try:
        if language == "python":
            source = build_python_source(code, test_case, fn_name)
        elif language == "javascript":
            source = build_js_source(code, test_case, fn_name)
        elif language == "java":
            source = build_java_source(code, test_case)
            if not source:
                return {"pass": False, "result": "Could not parse Java method signature.", "error": True}
        elif language == "cpp":
            source = build_cpp_source(code, test_case, fn_name)
        else:
            source = code

        raw = await run_on_judge0(source, language)
        return parse_judge0_result(raw, test_case.get("expected"))
    except Exception as e:
        return {"pass": False, "result": f"Execution error: {e}", "error": True}
