#!/bin/bash

# 3d.me Unified Startup Script
# Starts both the local FastAPI AI Engine (port 8000) and the Next.js Frontend (port 3000)

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AI_DIR="$PROJECT_DIR/ai-engine"
SF3D_DIR="$PROJECT_DIR/services/sf3d"

if [ -f "$PROJECT_DIR/.env" ]; then
    set -a
    # shellcheck disable=SC1091
    source "$PROJECT_DIR/.env"
    set +a
fi

echo "=================================================="
echo " Starting 3d.me Parametric & Neural 3D Studio"
echo "=================================================="

# Function to shut down background processes on exit
cleanup() {
    echo ""
    echo "Stopping 3d.me services..."
    kill $(jobs -p) 2>/dev/null
    exit
}
trap cleanup SIGINT SIGTERM EXIT

# Non-blocking SF3D check & optional launch (--with-sf3d or START_SF3D=1)
WITH_SF3D="${START_SF3D:-0}"
for arg in "$@"; do
    if [ "$arg" = "--with-sf3d" ]; then
        WITH_SF3D=1
    fi
done

SF3D_PID=""
if [ ! -x "$SF3D_DIR/venv/bin/python" ] || [ ! -f "$SF3D_DIR/server.py" ]; then
    echo "[warn] SF3D is not set up in services/sf3d/ (TripoSR remains active)."
    echo "       See services/sf3d/README.md to enable Stable Fast 3D."
elif [ "$WITH_SF3D" = "1" ]; then
    if [ -z "${HF_TOKEN:-}" ] && [ ! -f "$HOME/.cache/huggingface/token" ]; then
        echo "[warn] HF_TOKEN is not set. SF3D needs a Hugging Face license & token (TripoSR unaffected)."
    fi
    echo "[sf3d] Starting Stable Fast 3D service on http://127.0.0.1:8001 ..."
    cd "$SF3D_DIR"
    PYTORCH_ENABLE_MPS_FALLBACK=1 ./venv/bin/python -m uvicorn server:app --host 127.0.0.1 --port 8001 &
    SF3D_PID=$!
    cd "$PROJECT_DIR"
else
    if ! curl -fsS --max-time 1 "${SF3D_URL:-http://127.0.0.1:8001}/health" >/dev/null 2>&1; then
        echo "[warn] SF3D service is not running (TripoSR remains active)."
        echo "       Run 'npm run dev:sf3d' or './start.sh --with-sf3d' to enable SF3D."
    fi
fi

# 1. Start AI Engine in background
echo "[1/2] Starting Local AI Engine on http://127.0.0.1:8000 ..."
cd "$AI_DIR"
./venv/bin/python -m uvicorn app:app --host 127.0.0.1 --port 8000 &
AI_PID=$!

# Wait briefly for FastAPI to initialize
sleep 2

# 2. Start Next.js Frontend
echo "[2/2] Starting Next.js Frontend on http://localhost:3000 ..."
cd "$PROJECT_DIR"
npm run dev

wait $AI_PID ${SF3D_PID:-}
