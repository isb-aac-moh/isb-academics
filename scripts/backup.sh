#!/usr/bin/env bash
# Back up the live database: its structure, and every row in the app's tables and in sign-in
# accounts (auth). The project is on Supabase's free plan, which keeps no backups you can restore,
# so run this once a month and before any risky change.
#
#   scripts/backup.sh FOLDER
#
# FOLDER must be outside this repository, somewhere only AAC can open (for example the AAC
# OneDrive). The files hold students' personal data: never commit, email or share them.
# To restore, see docs/HANDOVER.md.
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-}"
[ -n "$OUT" ] || { sed -n '2,11p' "$0"; exit 1; }
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
case "$OUT/" in "$REPO"/*) echo "Choose a folder outside the repository: these files hold personal data."; exit 1 ;; esac

STAMP="$(date +%Y-%m-%d)"
BASE="$OUT/isb-academics-$STAMP"
cd "$REPO"
supabase db dump --linked -f "$BASE-schema.sql" </dev/null
supabase db dump --linked --data-only --use-copy --schema public,auth -f "$BASE-data.sql" </dev/null
echo "Backed up to $BASE-schema.sql and $BASE-data.sql"
