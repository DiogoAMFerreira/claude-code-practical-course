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
COMMIT_MSG_FILE=".ralph-commit-msg"

count_done() {
  grep -c '"passes": *true' "$PRD_FILE" || true
}

# Remove a message left behind by an interrupted run
rm -f "$COMMIT_MSG_FILE"

# Leftover changes are committed after each iteration, so don't mix in existing work
if [ -n "$(git status --porcelain .)" ]; then
  echo "Error: There are uncommitted changes. Commit or stash them first:"
  git status --short .
  exit 1
fi

# Claude's commands run in the sandbox, which may hide Node even if it works here
echo "🔍 Checking that Node works inside Claude's sandbox..."
node_version=$(node -v)
sandbox_check=$(claude --dangerously-skip-permissions -p "Run this exact command once with the Bash tool: node -v && npm -v
Reply with only its raw output. If it fails, reply with the error. Do not try anything else." 2>&1) || true
if [[ "$sandbox_check" != *"$node_version"* ]]; then
  echo "Error: Claude can't run Node (expected $node_version). It answered:"
  echo "$sandbox_check"
  echo "Check sandbox.filesystem.allowRead in ~/.claude/settings.json"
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

  rm -f "$COMMIT_MSG_FILE"
  done_before=$(count_done)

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
3. Write a short commit message that describes the task to $COMMIT_MSG_FILE. Do NOT run git yourself, this script commits for you.

Only do these steps when all checks pass. If you can't finish the task, leave passes=false, don't write $COMMIT_MSG_FILE and note the problem in $PROGRESS_FILE.

Work on only ONE task, then stop.

When ALL tasks have passes=true, output: <complete>ALL_TASKS_DONE</complete>
" 2>&1) || {
    echo "Error: claude failed with exit code $?"
    echo "Output: $result"
    exit 1
  }

  echo "$result"
  echo ""

  # Commit step: runs here because the sandbox hides .git from Claude
  done_after=$(count_done)
  commit_msg="WIP: unfinished work from Ralph iteration $iteration"
  if [ "$done_after" -gt "$done_before" ]; then
    commit_msg="Complete task from Ralph iteration $iteration"
    if [ -s "$COMMIT_MSG_FILE" ]; then
      commit_msg=$(cat "$COMMIT_MSG_FILE")
    fi
  fi
  rm -f "$COMMIT_MSG_FILE"

  if [ -n "$(git status --porcelain .)" ]; then
    git add -A .
    git commit -q -m "$commit_msg"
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

  # Without progress the next iteration would most likely hit the same problem
  if [ "$done_after" -le "$done_before" ]; then
    echo "🛑 No task was finished in iteration $iteration, stopping."
    echo "Review the output above, $PROGRESS_FILE and the last commit."
    exit 1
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
