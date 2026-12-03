#!/usr/bin/env bash
# Full README v2 capture for one language: fresh owner + teammate demo servers, seed, screenshots.
#   PROMO_LANG=zh|en bash scripts/promo/v2/run.sh
# Needs a built web app (pnpm --filter @bambao/web build) and Playwright with Chrome.
set -euo pipefail
cd "$(dirname "$0")/../../.."
LANG_="${PROMO_LANG:-zh}"
TMPD="${TEMP:-/tmp}"
LOG="$TMPD/bambao-promo-logs"; mkdir -p "$LOG"

stop() { for p in $(netstat -ano 2>/dev/null | grep -E ':(7430|7431|7432|7440) .*LISTENING' | awk '{print $5}' | sort -u); do taskkill //F //PID "$p" //T >/dev/null 2>&1 || kill "$p" 2>/dev/null || true; done; }
stop; sleep 2

PROMO_LANG=$LANG_ node scripts/promo/demo-env.mjs >"$LOG/owner.log" 2>&1 &
sleep 4
PROMO_LANG=$LANG_ PROMO_PORT=7431 PROMO_ROOT="$TMPD/bambao-promo-mate" PROMO_DEMO_NAME=website node scripts/promo/demo-env.mjs >"$LOG/mate.log" 2>&1 &
for i in $(seq 1 90); do grep -q "ready http" "$LOG/owner.log" && grep -q "ready http" "$LOG/mate.log" && break; sleep 1; done
grep -q "ready http" "$LOG/owner.log" || { echo "owner did not start"; tail "$LOG/owner.log"; exit 1; }

PROMO_LANG=$LANG_ node scripts/promo/v2/seed.mjs
rm -rf "docs/images/v2/$LANG_/_parts"
PROMO_LANG=$LANG_ node scripts/promo/v2/shots-v2.mjs || echo "some scenes failed, see _parts/_error-*.png"
