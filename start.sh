#!/bin/bash
set -e

# The API server is managed by the 'artifacts/api-server: API Server' workflow on port 8080.
# This script only needs to start the Vite frontend, proxying /api/* to port 8080.

echo "[foxprompt] Starting frontend on :5000 (API proxy → :8080)..."
cd /home/runner/workspace/artifacts/foxprompt
export API_PORT=8080
export PORT=5000
export BASE_PATH=/
exec node_modules/.bin/vite --config vite.config.ts --host 0.0.0.0
