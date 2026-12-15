#!/bin/zsh
set -euo pipefail

PROJECT_DIR="/Users/mac/Documents/Default Project/replica/app/souq-online"
PORT=4177
URL="http://127.0.0.1:${PORT}/welcome?admin=1"
LOG_FILE="/tmp/souq-online-admin.log"

export PATH="/Users/mac/.node/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
cd "$PROJECT_DIR"

is_up() {
  curl -fsS -o /dev/null "http://127.0.0.1:${PORT}/" >/dev/null 2>&1
}

if ! is_up; then
  # Start local dev server in background (admin page works on localhost only).
  nohup npm run dev -- --host 127.0.0.1 --port "$PORT" --strictPort > "$LOG_FILE" 2>&1 &

  # Wait until the server is ready.
  for i in {1..90}; do
    if is_up; then
      break
    fi
    sleep 1
  done
fi

# Open admin login (local only).
open "$URL"
