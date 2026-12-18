#!/usr/bin/env bash
set -euo pipefail

TOKEN="${WEBSHELL_TOKEN:-d63f472f5f95ef491d8856e64ea0199c}"
BASE="${WEBSHELL_URL:-http://192.168.0.103:5000}"
ROOT="$(cd "$(dirname "$0")" && pwd)"

BUNDLE="$(mktemp)"
B64="$(mktemp)"
PAYLOAD="$(mktemp)"
trap 'rm -f "$BUNDLE" "$B64" "$PAYLOAD"' EXIT

cd "$ROOT"
git bundle create "$BUNDLE" --all >/dev/null
base64 -w0 "$BUNDLE" > "$B64"
jq -nc --rawfile content "$B64" '{path:"D:\\WebShell",filename:"push-bundle.b64",content:$content}' > "$PAYLOAD"

curl -s -m 60 -X PUT "$BASE/v1/file" \
  -H "Authorization: $TOKEN" \
  -H "Content-Type: application/json" \
  --data-binary "@$PAYLOAD" >/dev/null

cat > /tmp/decode-push.ps1 <<'EOF'
$s = [IO.File]::ReadAllText('D:\WebShell\push-bundle.b64')
$b = [Convert]::FromBase64String($s)
[IO.File]::WriteAllBytes('D:\WebShell\push-bundle', $b)
EOF

bash_cmd() {
  curl -s -m 20 -X POST "$BASE/v1/bash" \
    -H "Authorization: $TOKEN" \
    -H "Content-Type: text/plain" \
    --data-binary "$1"
}

bash_cmd 'type nul > D:\WebShell\decode-push.ps1' >/dev/null
while IFS= read -r line; do
  bash_cmd "echo $line >> D:\WebShell\decode-push.ps1" >/dev/null
done < /tmp/decode-push.ps1
bash_cmd 'powershell -NoProfile -ExecutionPolicy Bypass -File D:\WebShell\decode-push.ps1' >/dev/null

bash_cmd 'if exist D:\WebShell\push-src rmdir /s /q D:\WebShell\push-src' >/dev/null
bash_cmd 'git clone D:\WebShell\push-bundle D:\WebShell\push-src' >/dev/null
bash_cmd "cd /d D:\\WebShell\\push-src && git push D:\\backup-server.git +refs/heads/*:refs/heads/* --force" \
  | grep -E 'main|branch|->|\*|deployed' || true
bash_cmd 'cd /d D:\backup-server.git && git archive -o D:\WebShell\deploy.tar main server' >/dev/null
bash_cmd 'tar -xf D:\WebShell\deploy.tar -C D:\backup-server --strip-components=1' >/dev/null
bash_cmd 'rmdir /s /q D:\WebShell\push-src' >/dev/null || true
bash_cmd 'del D:\WebShell\push-bundle.b64 D:\WebShell\push-bundle D:\WebShell\decode-push.ps1 2>nul' >/dev/null || true

echo "pushed and deployed (files only; service NOT restarted — restart it in MCSManager)"
