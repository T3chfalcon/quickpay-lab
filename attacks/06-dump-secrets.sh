#!/usr/bin/env bash
# BUG 5: the "internal" app_config collection is world-readable. No login, no app.
# Moving a secret out of frontend JS into Firestore is not hiding it if the rules are open.
source "$(dirname "$0")/_common.sh"

say "GET $FS/app_config/secrets   (no Authorization header)"
curl -s "$FS/app_config/secrets" | jq '.fields | map_values(.stringValue // .integerValue // .)'
echo "Payment processor secret, webhook signing secret, internal ops URL. All readable by anyone."
