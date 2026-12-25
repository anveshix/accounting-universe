#!/usr/bin/env bash
# Run every automated check in the repo. Needs: node 22, and (for browser tests) global `playwright` + `http-server` with Chromium installed.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -x tools/lint/node_modules/.bin/eslint ]; then
  echo "== lint + format"; npm --prefix tools/lint run lint && npm --prefix tools/lint run format:check
else
  echo "== lint + format: SKIPPED (install once with: npm --prefix tools/lint ci)"
fi
echo "== engine";      (cd packages/engine && npm run check)
echo "== curriculum";  (cd packages/curriculum && npm run check)
echo "== tutor proxy"; (cd apps/tutor-proxy && npm test)
echo "== materials pipeline"; npm run test:tools && node tools/materials/cli.mjs validate
echo "== web build";   (cd apps/web && npm run build)
export NODE_PATH="$(npm root -g)"
echo "== browser: web app";   node e2e/web-app.cjs
echo "== browser: web app (extra)"; node e2e/web-app-extra.cjs
echo "== browser: lab UX"; node e2e/web-app-labs.cjs
echo "== browser: state machines"; node e2e/web-app-states.cjs
echo "== browser: tutor panel ↔ proxy (mock upstream)"; node e2e/web-app-tutor.cjs
echo "== browser: V1 slice (skills, Hindi draft, outcomes, axe)"; node e2e/web-app-v1.cjs
echo "== browser: Trial Balance Crisis challenge"; node e2e/web-app-crisis.cjs
echo "== browser: Phase 1 look (home, labs index, header, icons)"; node e2e/web-app-polish.cjs
echo "== browser: one language switch (English / Hindi draft)"; node e2e/web-app-lang.cjs
echo "== browser: study guide (all 54 topics)"; node e2e/web-app-study.cjs
echo "== browser: practice paper"; node e2e/web-app-paper.cjs
echo "== browser: progress backup and restore"; node e2e/web-app-restore.cjs
echo "== browser: Bloom practice"; node e2e/web-app-bloom.cjs
echo "== browser: weak-topic practice"; node e2e/web-app-weak.cjs
echo "== browser: accounting coach"; node e2e/web-app-coach.cjs
echo "== browser: mind maps and flash cards"; node e2e/web-app-map.cjs
echo "== browser: Accountant's Desk and credits"; node e2e/web-app-desk.cjs
echo "== browser: Past Adjustments simulator"; node e2e/web-app-adjust.cjs
echo "== browser: gap fixes batch 1"; node e2e/web-app-gaps-batch1.cjs
echo "== browser: journal and ledger answers"; node e2e/web-app-journal-answers.cjs
echo "== browser: students, send to teacher, bulk import"; node e2e/web-app-profiles.cjs
echo "== browser: worksheets with answer keys, own questions"; node e2e/web-app-worksheet.cjs
echo "== browser: homework checker"; node e2e/web-app-check.cjs
echo "== browser: chapter studio"; node e2e/web-app-chapters.cjs
echo "== browser: Home groups, jump bar, continue"; node e2e/web-app-home.cjs
echo "== browser: chapter materials"; node e2e/web-app-materials.cjs
echo "== browser: published site layout (/ and /legacy/)"; node e2e/web-app-site.cjs
echo "== browser: design guarantees (big screen, projector, Home, lab layout)"; node e2e/web-app-design.cjs
echo "== browser: peer study (record, filter, rubric review, file share)"; node e2e/web-app-peer.cjs
echo "== browser: offline tutor (Bloom answers, unsure report, voice)"; node e2e/web-app-bot.cjs
echo "== browser: Classroom TLM + Error Detective"; node e2e/web-app-tlm.cjs
echo "== browser: combo, quests, streak freeze"; node e2e/web-app-engagement.cjs
echo "== browser: daily ledger run"; node e2e/web-app-run.cjs
echo "== browser: mystery voucher, chapter boss, TLM QR"; node e2e/web-app-bonus.cjs
echo "== browser: Ledger Kingdom"; node e2e/web-app-kingdom.cjs
echo "== browser: Accounting Escape Room"; node e2e/web-app-escape.cjs
echo "== browser: Run Your Own Business"; node e2e/web-app-business.cjs
echo "== browser: Class XII story arcs"; node e2e/web-app-arcs.cjs
echo "== browser: exam countdown"; node e2e/web-app-countdown.cjs
echo "== browser: league"; node e2e/web-app-league.cjs
echo "== browser: accounts office"; node e2e/web-app-erp.cjs
echo "== browser: ledger accounts (search, own accounts)"; node e2e/web-app-accounts.cjs
echo "== browser: notes library"; node e2e/web-app-notes.cjs
echo "== browser: chapter-wise questions"; node e2e/web-app-questions.cjs
echo "== browser: rewards (HUD, XP toast, quests)"; node e2e/web-app-rewards.cjs
echo "== browser: simulation labs"; node e2e/web-app-sim-labs.cjs
echo "== browser: visual simulators (chapter-wise)"; node e2e/web-app-sims.cjs
echo "== browser: legacy";    node e2e/legacy-smoke.cjs && node e2e/legacy-simulator-regression.cjs
echo "ALL CHECKS PASSED"
