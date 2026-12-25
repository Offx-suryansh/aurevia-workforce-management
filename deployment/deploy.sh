#!/usr/bin/env bash
# ==============================================================================
# AUREVIA — Build & Deploy Script
# Usage: ./deployment/deploy.sh
# ==============================================================================
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${PROJECT_DIR}"

if [[ ! -f ".env" ]]; then
  echo "ERROR: .env file not found in ${PROJECT_DIR}."
  echo "Run: cp .env.example .env && nano .env"
  exit 1
fi

# Guard against placeholder secrets
if grep -q "CHANGE_ME_" .env; then
  echo "ERROR: Placeholder values (CHANGE_ME_*) remain in .env."
  echo "Please replace all CHANGE_ME_ values with strong unique credentials."
  exit 1
fi

echo "==> Validating docker-compose.yml..."
docker compose config --quiet

echo "==> Building AUREVIA container and starting services..."
docker compose up -d --build --remove-orphans

echo "==> Waiting for services to become healthy..."
sleep 10
docker compose ps

echo "==> Checking application health endpoint inside container..."
docker compose exec -T aurevia curl -fsS http://127.0.0.1:8080/api/health || {
  echo ""
  echo "WARNING: Health check did not respond yet. Inspect logs with:"
  echo "  docker compose logs -f aurevia"
  exit 1
}

echo ""
echo "==> Pruning unused dangling Docker images..."
docker image prune -f

echo ""
echo "AUREVIA deployment completed successfully."
echo "View logs: docker compose logs -f"
