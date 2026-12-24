# Peer study: "Explain in 60 seconds"

## Reasoning
- The learners are Class XI–XII, mostly under 18. Uploading their faces and voices to a server needs accounts, parental consent (DPDP Act 2023), media moderation and someone on call to remove content. The app has none of these, and its rule is that student data never leaves the device.
- So version 1 is peer-to-peer in the literal sense: the recording stays on the device and travels only as a file one pupil hands to another.
- Chat is prevented by design rather than filtered: there is no feed, no message box and no comment box. A review is radio buttons.
- No automatic check can promise that a clip is right. The filter and AI can only block; points need a classmate's approval.

## Flow
`record or choose (≤ 60 s) → write the script → filter → (optional AI check) → saved → classmate watches → rubric → approved / sent back → points`

| Layer | Catches | Misses |
|---|---|---|
| Automatic filter (`packages/curriculum/src/peer.ts`, offline) | length and size; phone, email, link, username, "follow me"; rude words; script not using the topic's words (English or Hindi); ten listed misconceptions | anything said but not written; unlisted mistakes; Roman-Hindi nuance |
| AI check (optional, `apps/tutor-proxy` `/api/moderate`) | off-topic, wrong or unsafe script | the sound and picture; it can be wrong |
| Peer review | what the recording really shows; accuracy | a careless or colluding reviewer |

The same filter runs again on the receiving device. State machines: `peer-recorder`, `peer-review` (`docs/STATE_MACHINES.md`).

## Rubric, points, badges
Accuracy, clarity, example, focus: 0–2 each. Approved = accuracy 2, focus 2, total ≥ 6, not flagged. A flagged clip is removed from the reviewer's device and never played again on the author's.
20 points per topic with an approved clip, +10 for 8/8, best clip per topic only. Badges: First explainer (1 topic), Crystal clear (8/8 on 3 topics), Topic guide (5 topics). Reviewers earn nothing (nothing to farm). Kept apart from XP.

## Honest limits
Names are self-declared and files can be edited by a determined pupil, so points are motivation, never marks. The AI stage is off unless the site is built with `VITE_TUTOR_URL` (the public GitHub Pages build is not). Not tested with real phone cameras, iOS Safari, or by a teacher.

## Before any hosted (upload) version
School accounts · verifiable parental consent · private per-class spaces · server-side transcription and image/audio moderation that holds by default · teacher queue with report and take-down · retention limit and deletion on request · a named safeguarding contact.
