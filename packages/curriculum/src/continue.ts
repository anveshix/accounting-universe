/**
 * "Continue where you left off" for Home: the learner's most recent distinct activities, newest first, read from the
 * same attempts and seen-records the app already keeps (nothing new is stored, and nothing leaves the device).
 *
 * Seen-record ids come in a few shapes; each becomes one kind of activity:
 *   sim-core:<id>[:<tier>] → a flagship workbench      sim:<id>   → a visual simulator
 *   study:<topic>          → a study-guide topic        daily-run  → the daily ledger run
 *   anything else          → a lab, page or concept card (the web app resolves its link and title)
 * Practice attempts become 'practice' activities keyed by their skill.
 */
import type { Attempt, Seen } from './progress';
import { RUN_LAB } from './run';

export type Activity =
  | { readonly kind: 'practice'; readonly id: string; readonly t: number }
  | { readonly kind: 'workbench'; readonly id: string; readonly t: number }
  | { readonly kind: 'sim'; readonly id: string; readonly t: number }
  | { readonly kind: 'study'; readonly id: string; readonly t: number }
  | { readonly kind: 'run'; readonly id: string; readonly t: number }
  | { readonly kind: 'lab'; readonly id: string; readonly t: number };

export function activityOfSeen(s: Seen): Activity | null {
  const lab = s.lab;
  if (!lab) return null;
  if (lab === RUN_LAB) return { kind: 'run', id: RUN_LAB, t: s.t };
  const colon = lab.indexOf(':');
  if (colon > 0) {
    const head = lab.slice(0, colon);
    const rest = lab.slice(colon + 1);
    if (head === 'sim-core') {
      const id = rest.split(':')[0];
      return id ? { kind: 'workbench', id, t: s.t } : null;
    }
    if (head === 'sim') return rest ? { kind: 'sim', id: rest, t: s.t } : null;
    if (head === 'study') return rest ? { kind: 'study', id: rest, t: s.t } : null;
  }
  return { kind: 'lab', id: lab, t: s.t };
}

/** Distinct activities (one per kind + id), newest first, at most `limit`. On equal times, practice comes before other kinds. */
export function recentActivities(attempts: readonly Attempt[], seen: readonly Seen[], limit = 5): Activity[] {
  const all: Activity[] = [];
  for (const a of attempts) if (a.skill) all.push({ kind: 'practice', id: a.skill, t: a.t });
  for (const s of seen) {
    const x = activityOfSeen(s);
    if (x) all.push(x);
  }
  const latest = new Map<string, Activity>();
  for (const x of all) {
    const k = `${x.kind}|${x.id}`;
    const cur = latest.get(k);
    if (!cur || x.t >= cur.t) latest.set(k, x);
  }
  return [...latest.values()].sort((a, b) => b.t - a.t).slice(0, Math.max(0, limit));
}
