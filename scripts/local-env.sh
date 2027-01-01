#!/usr/bin/env bash
# Point the app at the local Supabase started with `npx supabase start`.
set -euo pipefail
cd "$(dirname "$0")/.."
npx supabase status --output json 2>/dev/null | node -e '
  const text = require("node:fs").readFileSync(0, "utf8")
  const s = JSON.parse(text.slice(text.indexOf("{")))
  require("node:fs").writeFileSync(".env.local",
    `NEXT_PUBLIC_SUPABASE_URL=${s.API_URL}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${s.PUBLISHABLE_KEY}\n`)
'
echo "Wrote .env.local"
