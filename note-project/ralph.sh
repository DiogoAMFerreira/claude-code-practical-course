#!/bin/bash

# Ralph - Autonomous AI Coding Loop
# Iteratively works through features in prd.json until complete
#
# Usage: ./ralph.sh <max-iterations>
# Example: ./ralph.sh 20

set -e

if [ -z "$1" ]; then
  echo "Error: Please specify maximum iterations"
  echo "Usage: $0 <max-iterations>"
  echo "Example: $0 20"
  exit 1
fi

MAX_ITERATIONS=$1
PROGRESS_FILE="agent-progress.txt"
PRD_FILE="prd.json"

# Leftover changes are committed after each iteration, so don't mix in existing work
if [ -n "$(git status --porcelain .)" ]; then
  echo "Error: There are uncommitted changes. Commit or stash them first:"
  git status --short .
  exit 1
fi

# The prompt references the progress log, so make sure it exists
touch "$PROGRESS_FILE"

echo "🤖 Ralph - Autonomous Coding Agent"
echo "📋 Task List: $PRD_FILE"
echo "📝 Progress Log: $PROGRESS_FILE"
echo "🔄 Max Iterations: $MAX_ITERATIONS"
echo ""

for ((iteration=1; iteration<=MAX_ITERATIONS; iteration++)); do
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "Iteration $iteration / $MAX_ITERATIONS"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo ""

  result=$(claude --dangerously-skip-permissions -p "@$PRD_FILE @$PROGRESS_FILE @SPEC.md @CLAUDE.md

Pick ONE task from $PRD_FILE where passes=false. 

You don't have to go in order - choose the best next task based on dependencies and what's already done. 

Foundation work (db, auth) before UI. Risky integrations before routine work.

Implement it following @CLAUDE.md guidelines. 

Verify UI changes with Playwright MCP. 
Run checks (npm run build, npm run lint, npm test, npm run test:e2e --if-present).

After each completed task:
1. Mark passes=true in the prd.json file (for the completed task).
2. Update $PROGRESS_FILE.
3. Commit everything (code, prd.json and $PROGRESS_FILE) in ONE Git commit. Use a short message that describes the task. Only commit when all checks pass. Do not push.

Work on only ONE task, then stop.

When ALL tasks have passes=true, output: <complete>ALL_TASKS_DONE</complete>
" 2>&1) || {
    echo "Error: claude failed with exit code $?"
    echo "Output: $result"
    exit 1
  }

  echo "$result"
  echo ""

  # Commit step: Claude should have committed already, this catches anything left over
  if [ -n "$(git status --porcelain .)" ]; then
    echo "⚠️  Uncommitted changes left, committing them as WIP. Review this commit!"
    git add -A .
    git commit -q -m "WIP: uncommitted changes from Ralph iteration $iteration"
  fi
  echo "📦 Last commit: $(git log -1 --format='%h %s')"
  echo ""

  # Check if all work is complete
  if [[ "$result" == *"<complete>ALL_TASKS_DONE</complete>"* ]]; then
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "✅ All tasks complete!"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    exit 0
  fi

  if [ $iteration -lt $MAX_ITERATIONS ]; then
    echo "⏸  2 second pause..."
    sleep 2
    echo ""
  fi
done

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🏁 Reached $MAX_ITERATIONS iterations"
echo "📊 Review: git log"
echo "📝 Progress: cat $PROGRESS_FILE"
echo "⏭️  Run again if more work remains"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
