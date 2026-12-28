#!/usr/bin/env bash
# Start an isolated BankLens stack, run the browser tests, and remove the stack again.
#   e2e/run.sh        run the suite once
#   e2e/run.sh 10     run it 10 times in a row, stopping at the first failure
#   KEEP=1 e2e/run.sh leave the stack running afterwards (http://localhost:13000)
set -euo pipefail

runs="${1:-1}"
[[ "$runs" =~ ^[1-9][0-9]*$ ]] || { echo "usage: e2e/run.sh [number of runs]" >&2; exit 2; }

cd "$(dirname "$0")/.."
# Must match the @playwright/test version in package.json.
playwright_image='mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199'
E2E_UID="$(id -u)" E2E_GID="$(id -g)"
export E2E_UID E2E_GID
as_me=(--user "$E2E_UID:$E2E_GID" -e HOME=/tmp)

# A throwaway app key for this stack only, made fresh each run so none is ever committed.
E2E_APP_KEY="base64:$(openssl rand -base64 32)"
export E2E_APP_KEY

compose() { docker compose --env-file /dev/null -f docker-compose.yml -f e2e/docker-compose.e2e.yml "$@"; }

finish() {
  status=$?
  if [ "$status" -ne 0 ]; then
    mkdir -p e2e/test-results
    compose logs --no-color > e2e/test-results/stack.log 2>&1 || true
    echo "Failed. See e2e/test-results (traces, screenshots, stack.log)." >&2
  fi
  [ -n "${KEEP:-}" ] || compose down --volumes --remove-orphans > /dev/null 2>&1 || true
  exit "$status"
}
trap finish EXIT

compose down --volumes --remove-orphans > /dev/null 2>&1 || true

# Fresh storage every time. Its files belong to the container's user, so a container removes them.
mkdir -p e2e/.stack
docker run --rm -v "$PWD/e2e/.stack:/stack" node:20.19.2-alpine sh -c 'rm -rf /stack/*'
mkdir -p e2e/.stack/storage/{app/private/reports,logs,framework/{cache/data,sessions,views}} e2e/.stack/data/{reports,extracted}
chmod -R a+rwX e2e/.stack
# The manifest and seeder provide the banks and their verified figures; the nine source PDFs are never downloaded.
cp data/reports/manifest.json e2e/.stack/data/reports/

compose build --quiet backend worker
[ -f backend/vendor/autoload.php ] || compose run --rm --no-deps "${as_me[@]}" backend composer install --no-interaction --no-progress --prefer-dist
[ -d frontend/node_modules ] || compose run --rm --no-deps "${as_me[@]}" frontend npm ci
compose up -d

wait_for() {
  local name="$1" url="$2" text="$3"
  for _ in $(seq 1 90); do
    if curl -fsS -m 5 "$url" 2> /dev/null | grep -q "$text"; then echo "$name is ready"; return; fi
    sleep 2
  done
  echo "$name did not become ready" >&2
  return 1
}
# This figure is written by the last seeding step.
wait_for 'API' 'http://localhost:18081/api/v1/comparisons?banks=zemen-bank&metrics=total_assets' '59200783'
wait_for 'Frontend' 'http://localhost:13000/reports' 'Annual Report Library'

playwright() {
  docker run --rm --init --ipc=host --network host "${as_me[@]}" ${CI:+-e CI} \
    -v "$PWD/e2e:/e2e" -w /e2e "$playwright_image" "$@"
}
playwright npm ci --no-audit --no-fund
playwright npm run typecheck

for run in $(seq 1 "$runs"); do
  echo "== run $run of $runs"
  # Back-to-back runs would otherwise meet the sign-in limit, which is meant to stay in force.
  compose exec -T --user 1000:1000 backend php artisan cache:clear > /dev/null
  playwright npx playwright test
done
echo "Passed $runs of $runs runs."
