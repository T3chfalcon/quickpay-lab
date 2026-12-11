#!/usr/bin/env bash
# BUG 1: no login, no app, just curl. Dumps every user and ticket.
source "$(dirname "$0")/_common.sh"

say "GET $FS/users   (no Authorization header)"
curl -s "$FS/users" | jq "$FLAT | map({name, email, phone, accountNo, balance, role})"

say "GET $FS/tickets"
curl -s "$FS/tickets" | jq "$FLAT | map({subject, body})"
