#!/usr/bin/env python3
"""Check that a review covers every ID in the master checklist.

Usage:
  python3 .claude/skills/skills-lab-writing/scripts/check_review.py runs/<slug>/review-<round>.md

The review file must have one table row per checklist ID:
  | T08 | PASS |
  | T08 | FAIL | what is wrong, and where |
  | P07 | N/A | why it doesn't apply |

FAIL lines are printed for every missing ID, every unknown status and every
FAIL without a reason. The RESULT line counts PASS, FAIL and N/A.
Exit code 1 if any ID is missing or badly written, so the coordinator
never accepts a review that skipped a rule.
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CHECKLIST = os.path.join(HERE, "..", "references", "checklist.md")


def checklist_ids():
    ids = []
    for line in open(CHECKLIST, encoding="utf-8"):
        m = re.match(r"\|\s*([A-Z]\d{2})\s*\|", line)
        if m:
            ids.append(m.group(1))
    return ids


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    want = checklist_ids()
    rows = {}
    for line in open(sys.argv[1], encoding="utf-8"):
        m = re.match(r"\|\s*([A-Z]\d{2})\s*\|\s*([A-Za-z/]+)\s*\|?\s*(.*?)\s*\|?\s*$", line)
        if m:
            rows[m.group(1)] = (m.group(2).upper(), m.group(3).strip(" |"))
    problems = []
    counts = {"PASS": 0, "FAIL": 0, "N/A": 0}
    for i in want:
        if i not in rows:
            problems.append(f"FAIL {i} is missing from the review: check it and add a row")
            continue
        status, why = rows[i]
        if status not in counts:
            problems.append(f"FAIL {i} has status '{status}': use PASS, FAIL or N/A")
            continue
        if status in ("FAIL", "N/A") and len(why) < 5:
            problems.append(f"FAIL {i} is {status} without a reason: say what and where")
        counts[status] += 1
    for p in problems:
        print(p)
    for i, (status, why) in rows.items():
        if status == "FAIL":
            print(f"ISSUE {i}: {why}")
    print(f"RESULT: {len(problems)} FAIL in the review itself; checklist {counts['PASS']} PASS, "
          f"{counts['FAIL']} FAIL, {counts['N/A']} N/A of {len(want)} IDs")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
