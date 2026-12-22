#!/usr/bin/env bash
# Saves each finished day's sales as an Excel file. Run once a day (see docs/INVOICING-API.md).
# Looks back 7 days, so days missed while the server was off are caught up.
set -euo pipefail
APP_DIR="${APP_DIR:-/opt/travelfolio/app}"
OUT_DIR="${OUT_DIR:-/var/lib/travelfolio/exports}"
URL="${URL:-http://127.0.0.1:3000}"
KEY="$(sed -n 's/^INVOICING_API_KEY=//p' "$APP_DIR/.env.local" | tail -n 1 | tr -d "\"'\r")"
[ -n "$KEY" ] || { echo "INVOICING_API_KEY is not set in $APP_DIR/.env.local" >&2; exit 1; }
umask 077
mkdir -p "$OUT_DIR"
failed=0
for back in 7 6 5 4 3 2 1; do
  day="$(TZ=Europe/Lisbon date -d "$back days ago" +%F)"
  file="$OUT_DIR/travelfolio-sales-$day.xlsx"
  [ -e "$file" ] && continue
  # The key goes in through standard input, so it doesn't show in the process list.
  if printf 'header = "Authorization: Bearer %s"\n' "$KEY" | curl -fsS -K - -o "$file.part" "$URL/api/v1/sales/daily?date=$day&format=xlsx"; then
    mv "$file.part" "$file"; echo "Saved $file"
  else
    rm -f "$file.part"; echo "Could not export $day" >&2; failed=1
  fi
done
exit "$failed"
