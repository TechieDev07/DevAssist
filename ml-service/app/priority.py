"""
priority.py — Keyword and rule-based priority assessment for GitHub issues.

Classifies issues into:
- Critical
- High
- Medium
- Low
"""

import re
from typing import Tuple

CRITICAL_PATTERNS = [
    r"\b(crash(es|ed|ing)?|crashed|fatal|segfault|core\s*dump)\b",
    r"\b(freeze|freezes|freezing|unresponsive|hang(s|ing)?|deadlock)\b",
    r"\b(vulnerabilit(y|ies)|cve|exploit|remote\s*code|rce|injection|sql\s*injection|xss)\b",
    r"\b(data\s*loss|corrupt(ion|ed)?|security\s*breach|emergency|production\s*down)\b",
    r"\b(system\s*failure|cannot\s*boot|kernel\s*panic|out\s*of\s*memory|oom)\b",
]

HIGH_PATTERNS = [
    r"\b(regression|broken|breaks|broken\s*since|stopped\s*working)\b",
    r"\b(auth(entication)?\s*fail(ure|ed)?|login\s*fail(ed)?|token\s*expire(s|d)?)\b",
    r"\b(timeout|500\s*error|502\s*error|internal\s*server\s*error|exception)\b",
    r"\b(leak|memory\s*leak|high\s*cpu|infinite\s*loop)\b",
    r"\b(urgent|critical\s*path|blocker|blocking)\b",
]

LOW_PATTERNS = [
    r"\b(typo|spelling|grammar|cosmetic|wording)\b",
    r"\b(doc(umentation)?|readme|docs|comment|license|licence)\b",
    r"\b(chore|clean\s*up|cleanup|refactor|formatting|lint(ing)?)\b",
    r"\b(minor|nice\s*to\s*have|future|optional)\b",
]


def determine_priority(title: str, description: str = "") -> Tuple[str, str]:
    """
    Evaluates title and description against priority rule patterns.

    Returns:
        (priority: str, reason: str)
        where priority is one of: 'Critical', 'High', 'Medium', 'Low'
    """
    combined = f"{title} {description}".lower()

    # 1. Critical check
    for pattern in CRITICAL_PATTERNS:
        match = re.search(pattern, combined)
        if match:
            return "Critical", f"Matched critical keyword: '{match.group(0)}'"

    # 2. High check
    for pattern in HIGH_PATTERNS:
        match = re.search(pattern, combined)
        if match:
            return "High", f"Matched high-priority keyword: '{match.group(0)}'"

    # 3. Low check
    for pattern in LOW_PATTERNS:
        match = re.search(pattern, combined)
        if match:
            return "Low", f"Matched low-priority keyword: '{match.group(0)}'"

    # 4. Default
    return "Medium", "Standard priority based on general issue indicators"
