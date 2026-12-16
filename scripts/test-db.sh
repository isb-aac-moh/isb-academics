#!/usr/bin/env bash
# A private test copy of the database on your own computer, so changes are tried on it first and
# never on students' live data. Needs Docker running and the Supabase CLI linked to the project
# (`supabase link --project-ref ujnrgvmbahbepdnahtle`, from this repository's folder).
#
#   scripts/test-db.sh setup             Copy the live structure and the course catalogue (no
#                                        student data) into a local database, and point
#                                        `npm run dev` at it (.env.local).
#   scripts/test-db.sh migrate FILE...   Apply migration files to the local copy (run each twice
#                                        to check it is safe to rerun).
#   scripts/test-db.sh user EMAIL PASSWORD [admin]
#                                        Create a test account on the local copy; prints the
#                                        sign-in request to paste into the browser console.
#   scripts/test-db.sh stop              Stop the local copy and point `npm run dev` back at
#                                        nothing (.env.local removed).
#
# Only these tables' rows are copied. Everything else (accounts, bids, grades, Pulse answers,
# Learn progress, Compass logs) stays empty locally.
set -euo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
DIR="${ISB_TESTDB_DIR:-${TMPDIR:-/tmp}/isb-academics-testdb}"
PROJECT_ID="isb-academics-testcopy"
DB="supabase_db_${PROJECT_ID}"
CATALOGUE_TABLES="courses course_codes gating_core_courses course_grading_profiles faculty course_faculty faculty_ratings resources nav_links dashboard_popups cohorts cohort_terms allowed_outside_emails"

psql_local() { docker exec -i "$DB" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -q "$@"; }

setup() {
  docker info >/dev/null 2>&1 || { echo "Start Docker first."; exit 1; }
  mkdir -p "$DIR"
  if [ ! -f "$DIR/supabase/config.toml" ]; then
    (cd "$DIR" && supabase init --yes >/dev/null)
    sed -i.bak "s/^project_id = .*/project_id = \"$PROJECT_ID\"/" "$DIR/supabase/config.toml"
  fi
  (cd "$DIR" && supabase start -x studio,imgproxy,inbucket,edge-runtime,logflare,vector,supavisor,realtime,storage-api >/dev/null)

  echo "Copying the live structure…"
  (cd "$REPO" && supabase db dump --linked --schema public -f "$DIR/schema.sql" </dev/null >/dev/null)

  echo "Copying the catalogue (no student data)…"
  local all exclude
  all=$(cd "$REPO" && supabase db query --linked -o json \
    "select string_agg(tablename, ' ') as t from pg_tables where schemaname = 'public'" </dev/null \
    | python3 -c "import json,sys; print(json.load(sys.stdin)['rows'][0]['t'])")
  exclude=""
  for t in $all; do
    case " $CATALOGUE_TABLES " in
      *" $t "*) ;;
      *) exclude="${exclude}public.$t," ;;
    esac
  done
  (cd "$REPO" && supabase db dump --linked --data-only --schema public -x "${exclude%,}" -f "$DIR/catalogue.sql" </dev/null >/dev/null)
  # Belt and braces: refuse a file that holds any table outside the list.
  local found
  found=$(grep -o '^INSERT INTO "public"\."[a-z_]*"' "$DIR/catalogue.sql" | sed 's/.*"public"\."//; s/"//' | sort -u)
  for t in $found; do
    case " $CATALOGUE_TABLES " in *" $t "*) ;; *) rm -f "$DIR/catalogue.sql"; echo "Stopped: the copy included '$t'. Deleted it."; exit 1;; esac
  done

  echo "Loading…"
  (cd "$DIR" && supabase db reset --local >/dev/null 2>&1) # an empty database, so a rerun starts clean
  cat "$DIR/schema.sql" "$DIR/catalogue.sql" | psql_local >/dev/null
  rm -f "$DIR/catalogue.sql"
  # Production creates a users row (and checks the address) when Supabase Auth creates an account.
  psql_local -c "drop trigger if exists on_auth_user_created on auth.users; create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();"

  local url key
  eval "$(cd "$DIR" && supabase status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY)=')"
  url="$API_URL"; key="$ANON_KEY"
  printf 'VITE_SUPABASE_URL=%s\nVITE_SUPABASE_ANON_KEY=%s\nVITE_PUBLIC_POSTHOG_PROJECT_TOKEN=local-test\n' "$url" "$key" > "$REPO/.env.local"
  echo "Ready. npm run dev now uses the local copy ($url). Add accounts with: scripts/test-db.sh user EMAIL PASSWORD [admin]"
}

migrate() {
  [ $# -gt 0 ] || { echo "Give one or more migration files."; exit 1; }
  for f in "$@"; do psql_local < "$f" && echo "Applied $f"; done
}

user() {
  local email="$1" password="$2" admin="${3:-}"
  psql_local <<SQL
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
  raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change,
  email_change_token_current, phone_change, phone_change_token, reauthentication_token)
values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', lower('$email'),
  crypt('$password', gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '', '', '', '', '');
insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now() from auth.users where email = lower('$email');
SQL
  if [ "$admin" = "admin" ]; then
    psql_local -c "insert into public.user_roles (user_id, role) select id, 'aac_lead' from public.users where email = lower('$email') on conflict do nothing;"
  fi
  echo "Created $email. To sign in, run in the browser console on http://localhost:5174:"
  echo "  (await (await import('/src/lib/supabase.ts')).supabase.auth.signInWithPassword({ email: '$email', password: '$password' })), location.reload()"
}

stop() {
  (cd "$DIR" && supabase stop >/dev/null 2>&1) || true
  rm -f "$REPO/.env.local"
  echo "Stopped. .env.local removed."
}

case "${1:-}" in
  setup) setup ;;
  migrate) shift; migrate "$@" ;;
  user) shift; user "$@" ;;
  stop) stop ;;
  *) sed -n '2,20p' "$0"; exit 1 ;;
esac
