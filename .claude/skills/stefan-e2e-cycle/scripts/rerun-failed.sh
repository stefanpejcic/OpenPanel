#!/bin/bash
S=${S:?set S to a scratch dir}
D=$(cd "$(dirname "$0")" && pwd)
L=$S/e2e-run/run.log
until grep -qE '^\s+[0-9]+ passed' $L; do sleep 20; done
cp $S/e2e-run/../e2e-p12/results.json $S/e2e-run/results-full.json 2>/dev/null
cp ~/openpanel-tests/test-results/.last-run.json $S/e2e-run/last-run-full.json 2>/dev/null
bash ~/na stefan < "$D/baseline-run.sh" > $S/e2e-run/baseline.out 2>&1
grep -q 'baseline ready' $S/e2e-run/baseline.out || { echo "baseline failed"; exit 1; }
cd ~/openpanel-tests
for k in BACKUP_SSH_HOST BACKUP_SSH_PORT BACKUP_SSH_USER BACKUP_SSH_KEY BACKUP_SSH_PATH BACKUP_SSH_PASSWORD SERIAL_USERNAME E2E_CPUS; do
  line=$(grep -E "^$k=" $S/e2e-run/baseline.out | tail -1)
  [ -n "$line" ] || continue
  grep -v "^$k=" openpanel/.env > openpanel/.env.tmp && echo "$line" >> openpanel/.env.tmp && mv openpanel/.env.tmp openpanel/.env
done
# the baseline restarts the panel's mysql and redis, the login page times out until they're back
base=$(sed -n 's/^BASE_URL=//p' openpanel/.env | tr -d '"')
for _ in $(seq 1 40); do [ "$(curl -sk -m 5 -o /dev/null -w '%{http_code}' "$base/login")" = 200 ] && break; sleep 3; done
sleep 10
npx playwright test -c openpanel/playwright.config.ts --project=login > $S/e2e-run/rerun-login.log 2>&1
# the login run overwrites the failed list, put the full run's back
cp $S/e2e-run/last-run-full.json ~/openpanel-tests/test-results/.last-run.json
PLAYWRIGHT_JSON_OUTPUT_NAME=$S/e2e-run/rerun.json timeout 3600 npx playwright test -c openpanel/playwright.config.ts --project=tests --project=installers --project=serial --last-failed --workers=4 --reporter=list,json > $S/e2e-run/rerun.log 2>&1
grep -E '^\s+[0-9]+ (failed|flaky|passed|skipped|did not run)' $S/e2e-run/rerun.log
grep -E '^\s+✘' $S/e2e-run/rerun.log | cut -c1-140
