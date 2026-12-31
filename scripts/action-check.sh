#!/usr/bin/env bash
set -euo pipefail

ACTION_PATH="${ACTION_PATH:?ACTION_PATH is required}"
XDR_FILE="${XDR_FILE:?XDR_FILE is required}"
BUDGET_FILE="${BUDGET_FILE:-soroban-budget.json}"
NETWORK="${NETWORK:-testnet}"
FORMAT="${FORMAT:-markdown}"

if [ ! -f "$XDR_FILE" ]; then
  echo "::error::XDR input file not found: $XDR_FILE" >&2
  if [ -n "${GITHUB_OUTPUT:-}" ]; then
    echo "pass=false" >> "$GITHUB_OUTPUT"
  fi
  exit 2
fi

if [ ! -f "$BUDGET_FILE" ]; then
  echo "::error::Budget config file not found: $BUDGET_FILE" >&2
  if [ -n "${GITHUB_OUTPUT:-}" ]; then
    echo "pass=false" >> "$GITHUB_OUTPUT"
  fi
  exit 2
fi

set +e
REPORT="$(node "$ACTION_PATH/dist/cli/index.js" check "$XDR_FILE" --budget "$BUDGET_FILE" --network "$NETWORK" --format "$FORMAT")"
STATUS=$?
set -e

if [ "$STATUS" -eq 0 ]; then
  PASS="true"
else
  PASS="false"
fi

if [ -n "${GITHUB_OUTPUT:-}" ]; then
  DELIMITER="SOROBAN_TRACE_REPORT_EOF"
  {
    echo "pass=$PASS"
    echo "report<<$DELIMITER"
    echo "$REPORT"
    echo "$DELIMITER"
  } >> "$GITHUB_OUTPUT"
fi

if [ -n "${GITHUB_STEP_SUMMARY:-}" ] && [ "$FORMAT" = "markdown" ]; then
  printf '%s\n' "$REPORT" >> "$GITHUB_STEP_SUMMARY"
fi

printf '%s\n' "$REPORT"
exit "$STATUS"
