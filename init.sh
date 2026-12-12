#!/usr/bin/env bash
# Boots the app for agents and tests. The Planner or Builder may refine the body once the stack is known.
# Contract: idempotent, non-interactive, exits non-zero on failure, and starts the dev server
# in the background (writing its PID to .dev-server.pid) when START_SERVER=1.
# Stack detection: pnpm workspace (pnpm-lock.yaml) → pnpm via corepack; otherwise npm.
set -euo pipefail
cd "$(dirname "$0")"
[ -f package.json ] || { echo "init.sh: no package.json yet"; exit 0; }
if [ -f pnpm-lock.yaml ] || grep -q '"packageManager": *"pnpm' package.json; then
  PM="pnpm"; command -v pnpm >/dev/null 2>&1 || PM="corepack pnpm"
  $PM install --frozen-lockfile || $PM install
else
  PM="npm"; npm install --no-audit --no-fund
fi
has() { node -e 'process.exit(require("./package.json").scripts?.[process.argv[1]]?0:1)' "$1"; }
# Database (PostgreSQL via Docker Compose) when the repo has one and Docker is up. Never fails the boot.
if { [ -f docker-compose.yml ] || [ -f compose.yaml ] || [ -f docker-compose.yaml ]; } && docker info >/dev/null 2>&1; then
  docker compose up -d >/dev/null 2>&1 || echo "init.sh: docker compose up failed (port in use? another checkout's db may already be running)"
fi
if [ "${START_SERVER:-0}" = "1" ] && has dev; then
  ($PM run dev > .dev-server.log 2>&1 & echo $! > .dev-server.pid)
fi
echo "init.sh: ok ($PM)"
