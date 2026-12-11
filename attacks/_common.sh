#!/usr/bin/env bash
# Shared helpers. Needs: curl, jq.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
[ -f "$HERE/lab.env" ] || { echo "Copy lab.env.example to lab.env first"; exit 1; }
# shellcheck disable=SC1091
source "$HERE/lab.env"
FS="https://firestore.googleapis.com/v1/projects/$PROJECT_ID/databases/(default)/documents"
say() { printf '\n\033[1;36m== %s\033[0m\n' "$*"; }
# Flatten Firestore REST docs into plain JSON objects
FLAT='def v: if has("stringValue") then .stringValue elif has("integerValue") then (.integerValue|tonumber) elif has("doubleValue") then .doubleValue elif has("timestampValue") then .timestampValue else . end; [.documents[]? | (.fields | with_entries(.value |= v)) + {_id: (.name|split("/")|last)}]'
sign_in() { # $1 email -> prints ID token
  curl -s "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=$WEB_API_KEY" \
    -H 'Content-Type: application/json' \
    --data "$(jq -n --arg e "$1" --arg p "$DEMO_PASSWORD" '{email:$e,password:$p,returnSecureToken:true}')" | jq -r .idToken
}
