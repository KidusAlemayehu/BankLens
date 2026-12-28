#!/usr/bin/env bash
# Reproducible Phase 3 evaluation runner (extraction 90 metrics + RAG 40 questions -> MLflow).
# Usage:
#   evaluation/run.sh baseline          # run live evaluation and log as 'baseline'
#   evaluation/run.sh baseline --fake   # run offline with fake providers
set -euo pipefail

tag="${1:-baseline}"
shift || true

cd "$(dirname "$0")/.."

if [ -z "${GEMINI_API_KEY:-}" ]; then
  for env_file in backend/.env ../BankLens/backend/.env; do
    if [ -f "$env_file" ]; then
      key="$(grep -E '^GEMINI_API_KEY=' "$env_file" | head -n1 | cut -d= -f2- || true)"
      if [ -n "$key" ]; then
        export GEMINI_API_KEY="$key"
        break
      fi
    fi
  done
fi

# A throwaway app key for this stack only, made fresh each run so none is ever committed.
EVAL_APP_KEY="base64:$(openssl rand -base64 32)"
export EVAL_APP_KEY

compose() {
  docker compose --env-file /dev/null -f evaluation/docker-compose.eval.yml "$@"
}

cleanup() {
  [ -n "${KEEP:-}" ] || compose down --volumes --remove-orphans > /dev/null 2>&1 || true
}
trap cleanup EXIT

compose up -d --wait
compose exec -T --user 1000:1000 backend php artisan migrate --force --no-interaction
compose exec -T --user 1000:1000 backend php artisan banklens:bootstrap-seeded --no-interaction

evaluation/.venv/bin/python evaluation/run_eval.py --tag "$tag" "$@"
