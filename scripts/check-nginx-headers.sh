#!/bin/sh
# Builds the production image, starts a throwaway container and checks the
# Cache-Control headers served by nginx (Titan #934). Removes the container at the end.
set -eu
IMAGE=hemo-conecta:cache-check
NAME=hemo-conecta-cache-check
PORT=${PORT:-18051}

docker build -q -t "$IMAGE" . >/dev/null
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" -p "127.0.0.1:$PORT:80" "$IMAGE" >/dev/null
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true; docker rmi "$IMAGE" >/dev/null 2>&1 || true' EXIT

for _ in 1 2 3 4 5 6 7 8 9 10; do
  curl -fs "http://127.0.0.1:$PORT/" >/dev/null && break
  sleep 1
done

BASE="http://127.0.0.1:$PORT"
ASSET=$(curl -fs "$BASE/" | grep -o '/assets/[^"]*\.js' | head -n 1)
fail=0
check() {
  header=$(curl -fsI "$BASE$1" | tr -d '\r' | grep -i '^cache-control:' || true)
  echo "$1 -> ${header:-<no Cache-Control>}"
  echo "$header" | grep -qi "$2" || { echo "  expected: $2"; fail=1; }
}
check / 'no-cache'
check /index.html 'no-cache'
check /triagem/rota-inexistente 'no-cache'
check "$ASSET" 'public, max-age=31536000, immutable'
exit $fail
