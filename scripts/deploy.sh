#!/usr/bin/env bash
# Deploy the Vehicle API to Cloudflare Workers.
#
#   1. Checks you are authenticated with Cloudflare.
#   2. Runs format, type and test checks (skip with SKIP_CHECKS=1).
#   3. Creates the D1 database if it does not exist yet, and writes its ID into wrangler.jsonc.
#   4. Applies pending D1 migrations to the remote database.
#   5. Deploys the Worker.
#
# Authentication: run `pnpm exec wrangler login` once, or set CLOUDFLARE_API_TOKEN (for CI).
# If your login has several accounts, also set CLOUDFLARE_ACCOUNT_ID.
set -euo pipefail

cd "$(dirname "$0")/.."

# Must match `database_name` in wrangler.jsonc.
DB_NAME="apollo-vehicles"
CONFIG="wrangler.jsonc"

wrangler() { pnpm exec wrangler "$@"; }
step() { printf '\n==> %s\n' "$*"; }

step "Checking Cloudflare authentication"
if ! wrangler whoami >/dev/null 2>&1; then
  echo "Not logged in to Cloudflare. Run 'pnpm exec wrangler login' or set CLOUDFLARE_API_TOKEN." >&2
  exit 1
fi

if [[ "${SKIP_CHECKS:-0}" != "1" ]]; then
  step "Running checks (set SKIP_CHECKS=1 to skip)"
  pnpm run fmt:check
  pnpm run typecheck
  pnpm test
fi

# Print the UUID of the D1 database named $DB_NAME, or nothing if it does not exist.
find_db_id() {
  wrangler d1 list --json | node -e '
    let input = "";
    process.stdin.on("data", (chunk) => (input += chunk));
    process.stdin.on("end", () => {
      const db = JSON.parse(input).find((d) => d.name === process.argv[1]);
      if (db) console.log(db.uuid);
    });
  ' "$DB_NAME"
}

step "Resolving D1 database '$DB_NAME'"
DB_ID="$(find_db_id)"
if [[ -z "$DB_ID" ]]; then
  echo "Database not found; creating it."
  wrangler d1 create "$DB_NAME"
  DB_ID="$(find_db_id)"
fi
if [[ -z "$DB_ID" ]]; then
  echo "Could not determine the ID of D1 database '$DB_NAME'." >&2
  exit 1
fi
echo "Using database $DB_ID"

# Keep wrangler.jsonc pointing at the real database (the committed value may be a placeholder).
node -e '
  const fs = require("node:fs");
  const [file, id] = process.argv.slice(1);
  const before = fs.readFileSync(file, "utf8");
  const after = before.replace(/("database_id"\s*:\s*")[^"]*(")/, `$1${id}$2`);
  if (after !== before) {
    fs.writeFileSync(file, after);
    console.log(`Updated database_id in ${file}; commit this change.`);
  }
' "$CONFIG" "$DB_ID"

step "Applying D1 migrations to the remote database"
wrangler d1 migrations apply "$DB_NAME" --remote

step "Deploying the Worker"
wrangler deploy --minify
