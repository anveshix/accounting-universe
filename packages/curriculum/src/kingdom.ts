/**
 * Ledger Kingdom: the mastery map drawn as a world. Each syllabus unit with a chapter boss is an island; each of its topics
 * is a tile that glows at mastery levels 3, 4 and 5. An island is "lit" once the island before it is half-mastered
 * (at least half of its tiles at level 3+) or its boss is beaten; the first island is always lit.
 *
 * The fog is ONLY a picture of progress: every topic, page and boss stays open whatever the map shows (a test checks the
 * UI never hides a link behind it). Pure: derived from the clause summaries and boss stamps, nothing stored.
 */
import { clausesOf, type ClassLevel } from './syllabus';
import type { ClauseSummary, Level, Profile } from './progress';
import { bossUnits } from './bonus';

export const GLOW_LEVEL = 3;

export interface KingdomTile {
  readonly clause: string;
  readonly title: string;
  readonly level: Level;
  readonly weak: boolean;
}
export interface Island {
  readonly unitId: string;
  readonly title: string;
  readonly tiles: readonly KingdomTile[];
  /** Tiles at level 3 or above. */
  readonly glowing: number;
  readonly lit: boolean;
  readonly stamped: boolean;
  /** Why it is still in the fog (null when lit). */
  readonly fogReason: string | null;
}

const halfGlowing = (i: Pick<Island, 'glowing' | 'tiles'>) => i.tiles.length > 0 && 2 * i.glowing >= i.tiles.length;

export function kingdomFor(i: { summaries: readonly ClauseSummary[]; stamps: readonly string[]; cls: ClassLevel; route: Profile['route'] }): Island[] {
  const levelOf = new Map(i.summaries.map(s => [s.clause, s]));
  const out: Island[] = [];
  for (const u of bossUnits(i.cls, i.route)) {
    const tiles = clausesOf(u.id).map(c => ({ clause: c.id, title: c.title, level: levelOf.get(c.id)?.level ?? 0, weak: levelOf.get(c.id)?.weak ?? false }));
    const glowing = tiles.filter(t => t.level >= GLOW_LEVEL).length,
      stamped = i.stamps.includes(u.id);
    const prev = out[out.length - 1];
    const lit = !prev || prev.stamped || halfGlowing(prev);
    out.push({
      unitId: u.id,
      title: u.title,
      tiles,
      glowing,
      lit,
      stamped,
      fogReason: lit
        ? null
        : `Light it up: reach level ${GLOW_LEVEL} on half the topics of “${prev!.title}” (${Math.ceil(prev!.tiles.length / 2)} of ${prev!.tiles.length}), or beat its chapter boss.`,
    });
  }
  return out;
}
