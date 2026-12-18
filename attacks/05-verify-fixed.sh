#!/usr/bin/env bash
# Re-run the attacks against the fixed build. Every line should say BLOCKED.
source "$(dirname "$0")/_common.sh"
pass() { printf '  \033[32mBLOCKED\033[0m  %s\n' "$*"; }
fail() { printf '  \033[31mOPEN\033[0m     %s\n' "$*"; }
code() { curl -s -m 10 -o /dev/null -w '%{http_code}' "$@" || true; }

say "Lab 1: Firestore rules"
c=$(code "$FS/users");  [ "$c" = 403 ] && pass "anonymous list users ($c)" || fail "anonymous list users ($c)"
c=$(code "$FS/tickets"); [ "$c" = 403 ] && pass "anonymous list tickets ($c)" || fail "anonymous list tickets ($c)"
TOKEN=$(sign_in "$ATTACKER_EMAIL")
UID_=$(curl -s "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=$WEB_API_KEY" \
  -H 'Content-Type: application/json' -d "{\"idToken\":\"$TOKEN\"}" | jq -r '.users[0].localId')
c=$(code -H "Authorization: Bearer $TOKEN" "$FS/users")
[ "$c" = 403 ] && pass "signed-in guest lists all users ($c)" || fail "signed-in guest lists all users ($c)"
c=$(code -X PATCH -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  "$FS/users/$UID_?updateMask.fieldPaths=balance" --data '{"fields":{"balance":{"integerValue":"10000000"}}}')
[ "$c" = 403 ] && pass "guest edits own balance ($c)" || fail "guest edits own balance ($c)"
c=$(code -H "Authorization: Bearer $TOKEN" "$FS/users/$UID_")
[ "$c" = 200 ] && echo "  ok       guest can still read own record ($c)" || echo "  check    guest reading own record returned $c"

say "Lab 2: Gemini key"
if curl -s "$SITE_URL/config.js" | grep -q 'GEMINI_API_KEY'; then fail "key still in config.js"; else pass "no Gemini key in shipped JS"; fi

say "Lab 3: internal config collection (secrets)"
c=$(code "$FS/app_config/secrets"); [ "$c" = 403 ] && pass "anonymous read app_config/secrets ($c)" || fail "anonymous read app_config/secrets ($c)"

say "Lab 4: self-service admin"
c=$(code -X PATCH -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  "$FS/users/$UID_?updateMask.fieldPaths=role" --data '{"fields":{"role":{"stringValue":"admin"}}}')
[ "$c" = 403 ] && pass "guest writes own role ($c)" || fail "guest writes own role ($c)"

say "Lab 5: stored XSS"
if curl -s -m 10 "$SITE_URL/ui.js" | grep -qE '\.innerHTML'; then fail "ui.js still assigns .innerHTML"; else pass "no .innerHTML in shipped ui.js (ticket bodies encoded)"; fi
