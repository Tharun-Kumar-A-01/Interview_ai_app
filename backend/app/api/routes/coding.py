from fastapi import APIRouter
from app.models.schemas import CodeRunRequest, CodeSubmitRequest, AIEvaluateRequest
from app.services import judge_service, ai_service

router = APIRouter()

# ===== PROBLEM BANK =====
PROBLEMS = [
    {
        "id": "two-sum", "title": "Two Sum", "difficulty": "Easy", "patterns": ["Array", "Hash Map"],
        "description": "Given an array of integers <strong>nums</strong> and an integer <strong>target</strong>, return <em>indices</em> of the two numbers such that they add up to target.<br><br>You may assume that each input would have <strong>exactly one solution</strong>, and you may not use the same element twice.",
        "examples": [
            {"input": "nums = [2,7,11,15], target = 9", "output": "[0,1]", "explanation": "nums[0] + nums[1] = 2 + 7 = 9"},
            {"input": "nums = [3,2,4], target = 6", "output": "[1,2]"},
        ],
        "constraints": ["2 ≤ nums.length ≤ 10⁴", "−10⁹ ≤ nums[i] ≤ 10⁹", "Only one valid answer exists"],
        "hints": ["Think about what information you need to store as you iterate", "A hashmap can give O(1) lookups", "For each element x, check if target-x exists in the map"],
        "testCases": [
            {"input": {"nums": [2, 7, 11, 15], "target": 9}, "expected": [0, 1]},
            {"input": {"nums": [3, 2, 4], "target": 6}, "expected": [1, 2]},
            {"input": {"nums": [3, 3], "target": 6}, "expected": [0, 1]},
            {"input": {"nums": [1, 5, 3, 7], "target": 8}, "expected": [1, 3]},
        ],
        "starterCode": {
            "python": "def twoSum(nums, target):\n    # Your code here\n    pass\n\nprint(twoSum([2, 7, 11, 15], 9))",
            "javascript": "function twoSum(nums, target) {\n    // Your code here\n}\n\nconsole.log(twoSum([2, 7, 11, 15], 9));",
            "java": "class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        return new int[]{};\n    }\n}",
            "cpp": "class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        return {};\n    }\n};",
        },
        "points": 100, "timeEst": "15 min", "functionName": "twoSum",
    },
    {
        "id": "valid-parentheses", "title": "Valid Parentheses", "difficulty": "Easy", "patterns": ["Stack", "String"],
        "description": "Given a string <strong>s</strong> containing just the characters <strong>'('</strong>, <strong>')'</strong>, <strong>'{'</strong>, <strong>'}'</strong>, <strong>'['</strong> and <strong>']'</strong>, determine if the input string is valid.<br><br>An input string is valid if open brackets are closed by the same type and in the correct order.",
        "examples": [
            {"input": 's = "()"', "output": "true"},
            {"input": 's = "()[]{}"', "output": "true"},
            {"input": 's = "(]"', "output": "false"},
        ],
        "constraints": ["1 ≤ s.length ≤ 10⁴", "s consists of parentheses only"],
        "hints": ["Think about what data structure handles last in, first out", "Use a stack", "Empty stack at end means valid"],
        "testCases": [
            {"input": {"s": "()"}, "expected": True},
            {"input": {"s": "()[]{}"}, "expected": True},
            {"input": {"s": "(]"}, "expected": False},
            {"input": {"s": "{[]}"}, "expected": True},
        ],
        "starterCode": {
            "python": "def isValid(s):\n    # Your code here\n    pass\n\nprint(isValid(\"()[]{}\"))",
            "javascript": "function isValid(s) {\n    // Your code here\n}\n\nconsole.log(isValid(\"()[]{}\"));",
            "java": "class Solution {\n    public boolean isValid(String s) {\n        return false;\n    }\n}",
            "cpp": "class Solution {\npublic:\n    bool isValid(string s) {\n        return false;\n    }\n};",
        },
        "points": 100, "timeEst": "10 min", "functionName": "isValid", },
    {
        "id": "best-time-stocks", "title": "Best Time to Buy and Sell Stock", "difficulty": "Easy", "patterns": ["Array", "Greedy"],
        "description": "You are given an array <strong>prices</strong> where prices[i] is the price of a given stock on the i-th day.<br><br>You want to maximize your profit by choosing a <strong>single day</strong> to buy one stock and choosing a <strong>different day in the future</strong> to sell that stock.<br><br>Return the maximum profit you can achieve. If you cannot achieve any profit, return <strong>0</strong>.",
        "examples": [
            {"input": "prices = [7,1,5,3,6,4]", "output": "5", "explanation": "Buy on day 2 (price=1), sell on day 5 (price=6)."},
            {"input": "prices = [7,6,4,3,1]", "output": "0"},
        ],
        "constraints": ["1 ≤ prices.length ≤ 10⁵", "0 ≤ prices[i] ≤ 10⁴"],
        "hints": ["Track the minimum price seen so far", "At each step, calculate profit if you sold today"],
        "testCases": [
            {"input": {"prices": [7, 1, 5, 3, 6, 4]}, "expected": 5},
            {"input": {"prices": [7, 6, 4, 3, 1]}, "expected": 0},
            {"input": {"prices": [1, 2]}, "expected": 1},
            {"input": {"prices": [2, 4, 1]}, "expected": 2},
        ],
        "starterCode": {
            "python": "def maxProfit(prices):\n    # Your code here\n    pass\n\nprint(maxProfit([7, 1, 5, 3, 6, 4]))",
            "javascript": "function maxProfit(prices) {\n    // Your code here\n}\n\nconsole.log(maxProfit([7, 1, 5, 3, 6, 4]));",
            "java": "class Solution {\n    public int maxProfit(int[] prices) {\n        return 0;\n    }\n}",
            "cpp": "class Solution {\npublic:\n    int maxProfit(vector<int>& prices) {\n        return 0;\n    }\n};",
        },
        "points": 100, "timeEst": "12 min", "functionName": "maxProfit",
    },
    {
        "id": "climbing-stairs", "title": "Climbing Stairs", "difficulty": "Easy", "patterns": ["Dynamic Programming", "Math"],
        "description": "You are climbing a staircase. It takes <strong>n</strong> steps to reach the top.<br><br>Each time you can either climb <strong>1</strong> or <strong>2</strong> steps. In how many distinct ways can you climb to the top?",
        "examples": [
            {"input": "n = 2", "output": "2", "explanation": "1+1 or 2"},
            {"input": "n = 3", "output": "3", "explanation": "1+1+1, 1+2, or 2+1"},
        ],
        "constraints": ["1 ≤ n ≤ 45"],
        "hints": ["Think about smaller subproblems", "This is essentially the Fibonacci sequence", "dp[n] = dp[n-1] + dp[n-2]"],
        "testCases": [
            {"input": {"n": 2}, "expected": 2},
            {"input": {"n": 3}, "expected": 3},
            {"input": {"n": 5}, "expected": 8},
            {"input": {"n": 10}, "expected": 89},
        ],
        "starterCode": {
            "python": "def climbStairs(n):\n    # Your code here\n    pass\n\nprint(climbStairs(5))",
            "javascript": "function climbStairs(n) {\n    // Your code here\n}\n\nconsole.log(climbStairs(5));",
            "java": "class Solution {\n    public int climbStairs(int n) {\n        return 0;\n    }\n}",
            "cpp": "class Solution {\npublic:\n    int climbStairs(int n) {\n        return 0;\n    }\n};",
        },
        "points": 100, "timeEst": "8 min", "functionName": "climbStairs",
    },
    {
        "id": "max-subarray", "title": "Maximum Subarray", "difficulty": "Medium", "patterns": ["Array", "Dynamic Programming"],
        "description": "Given an integer array <strong>nums</strong>, find the <strong>subarray</strong> with the largest sum, and return its sum.",
        "examples": [
            {"input": "nums = [-2,1,-3,4,-1,2,1,-5,4]", "output": "6", "explanation": "[4,-1,2,1] has the largest sum = 6."},
            {"input": "nums = [1]", "output": "1"},
        ],
        "constraints": ["1 ≤ nums.length ≤ 10⁵", "-10⁴ ≤ nums[i] ≤ 10⁴"],
        "hints": ["Kadane's Algorithm: track current subarray sum", "If current sum goes negative, reset to 0"],
        "testCases": [
            {"input": {"nums": [-2, 1, -3, 4, -1, 2, 1, -5, 4]}, "expected": 6},
            {"input": {"nums": [1]}, "expected": 1},
            {"input": {"nums": [5, 4, -1, 7, 8]}, "expected": 23},
            {"input": {"nums": [-1, -2, -3]}, "expected": -1},
        ],
        "starterCode": {
            "python": "def maxSubArray(nums):\n    # Your code here\n    pass\n\nprint(maxSubArray([-2, 1, -3, 4, -1, 2, 1, -5, 4]))",
            "javascript": "function maxSubArray(nums) {\n    // Your code here\n}\n\nconsole.log(maxSubArray([-2, 1, -3, 4, -1, 2, 1, -5, 4]));",
            "java": "class Solution {\n    public int maxSubArray(int[] nums) {\n        return 0;\n    }\n}",
            "cpp": "class Solution {\npublic:\n    int maxSubArray(vector<int>& nums) {\n        return 0;\n    }\n};",
        },
        "points": 150, "timeEst": "15 min", "functionName": "maxSubArray",
    },
    {
        "id": "contains-duplicate", "title": "Contains Duplicate", "difficulty": "Easy", "patterns": ["Array", "Hash Map"],
        "description": "Given an integer array <strong>nums</strong>, return <strong>true</strong> if any value appears <strong>at least twice</strong>, and return <strong>false</strong> if every element is distinct.",
        "examples": [
            {"input": "nums = [1,2,3,1]", "output": "true"},
            {"input": "nums = [1,2,3,4]", "output": "false"},
        ],
        "constraints": ["1 ≤ nums.length ≤ 10⁵", "-10⁹ ≤ nums[i] ≤ 10⁹"],
        "hints": ["A set only stores unique elements", "Compare the length of the set vs original array"],
        "testCases": [
            {"input": {"nums": [1, 2, 3, 1]}, "expected": True},
            {"input": {"nums": [1, 2, 3, 4]}, "expected": False},
            {"input": {"nums": [1, 1, 1, 3, 3, 4]}, "expected": True},
        ],
        "starterCode": {
            "python": "def containsDuplicate(nums):\n    # Your code here\n    pass\n\nprint(containsDuplicate([1, 2, 3, 1]))",
            "javascript": "function containsDuplicate(nums) {\n    // Your code here\n}\n\nconsole.log(containsDuplicate([1, 2, 3, 1]));",
            "java": "class Solution {\n    public boolean containsDuplicate(int[] nums) {\n        return false;\n    }\n}",
            "cpp": "class Solution {\npublic:\n    bool containsDuplicate(vector<int>& nums) {\n        return false;\n    }\n};",
        },
        "points": 80, "timeEst": "5 min", "functionName": "containsDuplicate",
    },
    {
        "id": "binary-search", "title": "Binary Search", "difficulty": "Easy", "patterns": ["Binary Search", "Array"],
        "description": "Given an array of integers <strong>nums</strong> which is sorted in ascending order, and an integer <strong>target</strong>, write a function to search target in nums.<br><br>If target exists, return its index. Otherwise, return <strong>-1</strong>. You must write an algorithm with <strong>O(log n)</strong> runtime complexity.",
        "examples": [
            {"input": "nums = [-1,0,3,5,9,12], target = 9", "output": "4", "explanation": "9 exists at index 4"},
            {"input": "nums = [-1,0,3,5,9,12], target = 2", "output": "-1"},
        ],
        "constraints": ["1 ≤ nums.length ≤ 10⁴", "nums is sorted in ascending order"],
        "hints": ["Maintain left and right pointers", "Check the middle element", "Shrink the search space by half each time"],
        "testCases": [
            {"input": {"nums": [-1, 0, 3, 5, 9, 12], "target": 9}, "expected": 4},
            {"input": {"nums": [-1, 0, 3, 5, 9, 12], "target": 2}, "expected": -1},
            {"input": {"nums": [5], "target": 5}, "expected": 0},
            {"input": {"nums": [1, 3, 5, 7, 9], "target": 3}, "expected": 1},
        ],
        "starterCode": {
            "python": "def search(nums, target):\n    # Your code here\n    pass\n\nprint(search([-1, 0, 3, 5, 9, 12], 9))",
            "javascript": "function search(nums, target) {\n    // Your code here\n}\n\nconsole.log(search([-1, 0, 3, 5, 9, 12], 9));",
            "java": "class Solution {\n    public int search(int[] nums, int target) {\n        return -1;\n    }\n}",
            "cpp": "class Solution {\npublic:\n    int search(vector<int>& nums, int target) {\n        return -1;\n    }\n};",
        },
        "points": 100, "timeEst": "10 min", "functionName": "search",
    },
    {
        "id": "3sum", "title": "3Sum", "difficulty": "Medium", "patterns": ["Array", "Two Pointers"],
        "description": "Given an integer array <strong>nums</strong>, return all the triplets <strong>[nums[i], nums[j], nums[k]]</strong> such that i ≠ j ≠ k, and nums[i] + nums[j] + nums[k] == 0.<br><br>The solution set must not contain duplicate triplets.",
        "examples": [
            {"input": "nums = [-1,0,1,2,-1,-4]", "output": "[[-1,-1,2],[-1,0,1]]"},
            {"input": "nums = [0,0,0]", "output": "[[0,0,0]]"},
        ],
        "constraints": ["3 ≤ nums.length ≤ 3000", "-10⁵ ≤ nums[i] ≤ 10⁵"],
        "hints": ["Sort the array first", "Fix one element, use two pointers for the rest", "Skip duplicates"],
        "testCases": [
            {"input": {"nums": [-1, 0, 1, 2, -1, -4]}, "expected": [[-1, -1, 2], [-1, 0, 1]]},
            {"input": {"nums": [0, 0, 0]}, "expected": [[0, 0, 0]]},
            {"input": {"nums": [0, 1, 1]}, "expected": []},
        ],
        "starterCode": {
            "python": "def threeSum(nums):\n    # Your code here\n    pass\n\nprint(threeSum([-1, 0, 1, 2, -1, -4]))",
            "javascript": "function threeSum(nums) {\n    // Your code here\n}\n\nconsole.log(threeSum([-1, 0, 1, 2, -1, -4]));",
            "java": "class Solution {\n    public List<List<Integer>> threeSum(int[] nums) {\n        return new ArrayList<>();\n    }\n}",
            "cpp": "class Solution {\npublic:\n    vector<vector<int>> threeSum(vector<int>& nums) {\n        return {};\n    }\n};",
        },
        "points": 200, "timeEst": "20 min", "functionName": "threeSum",
    },
    {
        "id": "longest-common-prefix", "title": "Longest Common Prefix", "difficulty": "Easy", "patterns": ["String", "Array"],
        "description": "Write a function to find the longest common prefix string amongst an array of strings.<br><br>If there is no common prefix, return an empty string <strong>\"\"</strong>.",
        "examples": [
            {"input": 'strs = ["flower","flow","flight"]', "output": '"fl"'},
            {"input": 'strs = ["dog","racecar","car"]', "output": '""', "explanation": "No common prefix"},
        ],
        "constraints": ["1 ≤ strs.length ≤ 200", "0 ≤ strs[i].length ≤ 200"],
        "hints": ["Vertical scanning: compare char by char across all strings", "Sort and compare only first and last strings"],
        "testCases": [
            {"input": {"strs": ["flower", "flow", "flight"]}, "expected": "fl"},
            {"input": {"strs": ["dog", "racecar", "car"]}, "expected": ""},
            {"input": {"strs": ["interview", "interact", "internal"]}, "expected": "inter"},
        ],
        "starterCode": {
            "python": 'def longestCommonPrefix(strs):\n    # Your code here\n    pass\n\nprint(longestCommonPrefix(["flower","flow","flight"]))',
            "javascript": 'function longestCommonPrefix(strs) {\n    // Your code here\n}\n\nconsole.log(longestCommonPrefix(["flower","flow","flight"]));',
            "java": 'class Solution {\n    public String longestCommonPrefix(String[] strs) {\n        return "";\n    }\n}',
            "cpp": 'class Solution {\npublic:\n    string longestCommonPrefix(vector<string>& strs) {\n        return "";\n    }\n};',
        },
        "points": 100, "timeEst": "10 min", "functionName": "longestCommonPrefix",
    },
]

PROBLEMS_MAP = {p["id"]: p for p in PROBLEMS}
ALL_TOPICS = [
    "Array", "Two Pointers", "Sliding Window", "Binary Search",
    "Stack", "Monotonic Stack", "Queue", "Heap",
    "Hash Map", "Linked List", "Tree", "BST",
    "Graph", "BFS", "DFS", "Backtracking",
    "Dynamic Programming", "Greedy", "Divide & Conquer",
    "Math", "Bit Manipulation", "String", "Trie", "Union Find",
]


@router.get("/problems")
async def get_problems(difficulty: str = None, topic: str = None):
    pool = PROBLEMS.copy()
    if difficulty and difficulty != "mixed":
        pool = [p for p in pool if p["difficulty"].lower() == difficulty.lower()]
    if topic:
        pool = [p for p in pool if topic in p.get("patterns", [])]
    return {"problems": pool, "total": len(pool), "topics": ALL_TOPICS}


@router.get("/problems/{problem_id}")
async def get_problem(problem_id: str):
    problem = PROBLEMS_MAP.get(problem_id)
    if not problem:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Problem not found")
    return problem


@router.post("/run")
async def run_code(req: CodeRunRequest):
    results = []
    for tc in req.test_cases:
        result = await judge_service.execute_test_case(req.code, req.lang, tc, req.function_name)
        results.append({**result, "input": tc.get("input"), "expected": tc.get("expected")})
    passed = sum(1 for r in results if r.get("pass"))
    return {"results": results, "passed": passed, "total": len(results)}


@router.post("/submit")
async def submit_code(req: CodeSubmitRequest):
    results = []
    for tc in req.test_cases:
        result = await judge_service.execute_test_case(req.code, req.lang, tc, req.function_name)
        results.append({**result, "input": tc.get("input"), "expected": tc.get("expected")})

    passed = sum(1 for r in results if r.get("pass"))
    total = len(results)
    all_pass = passed == total

    pts = req.points if all_pass else 0
    return {
        "accepted": all_pass,
        "passed": passed,
        "total": total,
        "points": pts,
        "results": results,
    }


@router.post("/ai-evaluate")
async def ai_evaluate(req: AIEvaluateRequest):
    evaluation = await ai_service.evaluate_coding_solution(
        code=req.code,
        question=req.question,
        results=req.results,
        time_spent=req.time_spent,
        hints_used=req.hints_used,
        lang=req.lang,

    )
    return evaluation
