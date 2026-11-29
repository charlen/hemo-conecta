#!/bin/sh
# Builds the production image, starts throwaway containers and checks what nginx serves:
# - Cache-Control of index.html, SPA fallback and hashed assets (Titan #934);
# - the same-origin proxy /api/ (Titan #857) against a tiny stub upstream (nginx:alpine
#   echoing the request headers it received): forwarded Host, CF-Connecting-IP,
#   X-Forwarded-For, path kept, upstream Cache-Control replaced by no-store, body limit;
# - 502 with no-store when the upstream is down, and the default upstream rendered from
#   the template when HEMO_API_UPSTREAM is not set.
# Removes containers, network and image at the end.
set -eu
IMAGE=hemo-conecta:cache-check
NAME=hemo-conecta-cache-check
STUB=hemo-conecta-api-stub
DOWN=hemo-conecta-api-down
NET=hemo-conecta-check-net
PORT=${PORT:-18051}
DOWN_PORT=${DOWN_PORT:-18052}

cleanup() {
  docker rm -f "$NAME" "$STUB" "$DOWN" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
  docker rmi "$IMAGE" >/dev/null 2>&1 || true
}
cleanup
trap cleanup EXIT

docker build -q -t "$IMAGE" . >/dev/null
docker network create "$NET" >/dev/null

# Stub upstream: answers every request with the headers it received and a cacheable
# Cache-Control that the proxy must replace.
STUB_CONF='server {
  listen 8080;
  location / {
    default_type text/plain;
    add_header Cache-Control "public, max-age=600" always;
    return 200 "uri=$request_uri\nhost=$host\ncf=$http_cf_connecting_ip\nxff=$http_x_forwarded_for\norigin=$http_origin\n";
  }
}'
docker run -d --name "$STUB" --network "$NET" --network-alias api-stub \
  -e STUB_CONF="$STUB_CONF" --entrypoint sh nginx:alpine \
  -c 'printf "%s\n" "$STUB_CONF" > /etc/nginx/conf.d/default.conf && exec nginx -g "daemon off;"' >/dev/null

docker run -d --name "$NAME" --network "$NET" -p "127.0.0.1:$PORT:80" \
  -e HEMO_API_UPSTREAM=http://api-stub:8080 "$IMAGE" >/dev/null
# Upstream that refuses connections (nothing listens on port 9 of localhost).
docker run -d --name "$DOWN" -p "127.0.0.1:$DOWN_PORT:80" \
  -e HEMO_API_UPSTREAM=http://127.0.0.1:9 "$IMAGE" >/dev/null

wait_up() {
  for _ in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do
    curl -fs "$1" >/dev/null && return 0
    sleep 1
  done
  echo "not up: $1"; return 1
}
BASE="http://127.0.0.1:$PORT"
wait_up "$BASE/"
wait_up "http://127.0.0.1:$DOWN_PORT/"
for _ in 1 2 3 4 5 6 7 8 9 10; do
  curl -fs "$BASE/api/ping" >/dev/null && break
  sleep 1
done

ASSET=$(curl -fs "$BASE/" | grep -o '/assets/[^"]*\.js' | head -n 1)
fail=0
check() {
  header=$(curl -fsI "$BASE$1" | tr -d '\r' | grep -i '^cache-control:' || true)
  echo "$1 -> ${header:-<no Cache-Control>}"
  echo "$header" | grep -qi "$2" || { echo "  expected: $2"; fail=1; }
}
expect() { # description, haystack, needle
  if printf '%s\n' "$2" | grep -qiF -- "$3"; then echo "  ok: $1"; else echo "  FAIL: $1 (expected '$3')"; fail=1; fi
}

check / 'no-cache'
check /index.html 'no-cache'
check /triagem/rota-inexistente 'no-cache'
check "$ASSET" 'public, max-age=31536000, immutable'

echo "/api/ proxy -> stub upstream"
resp=$(curl -s -i -X POST "$BASE/api/v1/donors?x=1" \
  -H 'Host: doe.exemplo.org' -H 'CF-Connecting-IP: 203.0.113.7' -H 'X-Forwarded-For: 198.51.100.1' \
  -H 'Origin: https://doe.exemplo.org' -H 'Content-Type: application/json' --data '{}' | tr -d '\r')
expect 'status 200 from upstream' "$resp" 'HTTP/1.1 200'
expect 'path and query kept' "$resp" 'uri=/api/v1/donors?x=1'
expect 'Host forwarded' "$resp" 'host=doe.exemplo.org'
expect 'CF-Connecting-IP forwarded' "$resp" 'cf=203.0.113.7'
expect 'X-Forwarded-For appended' "$resp" 'xff=198.51.100.1, '
expect 'Origin passed through' "$resp" 'origin=https://doe.exemplo.org'
expect 'Cache-Control replaced by no-store' "$resp" 'Cache-Control: no-store'
if printf '%s\n' "$resp" | grep -qi 'max-age=600'; then echo "  FAIL: upstream Cache-Control leaked"; fail=1; fi

resp=$(curl -s -i "$BASE/api/v1/donors" | tr -d '\r')
if printf '%s\n' "$resp" | grep -qE '^cf=[0-9a-f.:]+$'; then echo "  ok: no CF header: client address sent as CF-Connecting-IP"
else echo "  FAIL: no CF header: CF-Connecting-IP should be the client address"; fail=1; fi

code=$(head -c 20000 /dev/zero | tr '\0' 'a' | curl -s -o /dev/null -w '%{http_code}' -X POST \
  -H 'Content-Type: application/json' --data-binary @- "$BASE/api/v1/donors")
expect 'body above 16k rejected (413)' "$code" '413'

echo "/api/ proxy -> upstream down"
resp=$(curl -s -i "http://127.0.0.1:$DOWN_PORT/api/v1/donors" | tr -d '\r')
expect 'status 502' "$resp" 'HTTP/1.1 502'
expect '502 is not cached' "$resp" 'Cache-Control: no-store'

echo "default upstream (HEMO_API_UPSTREAM not set)"
conf=$(docker run --rm "$IMAGE" nginx -T 2>/dev/null)
expect 'proxy_pass rendered from the template' "$conf" 'proxy_pass http://192.168.0.15:8052;'
expect 'nginx variables untouched by envsubst' "$conf" 'try_files $uri $uri/ /index.html;'
exit $fail
