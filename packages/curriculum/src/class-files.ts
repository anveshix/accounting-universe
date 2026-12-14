/**
 * Teacher bulk import. A teacher loads a whole folder of progress files at once, and one student may have sent several
 * (last week's and this week's, or the same file twice on WhatsApp). Files that belong to the same student, by the name
 * saved in the file, are combined into one record before the class report is drawn, so that student appears once and no
 * attempt is counted twice. Files without a saved name, and files that are not progress files, pass through untouched
 * (the class report lists the bad ones as skipped).
 */
import { mergeAttempts, mergeSeen, parseExport, type Export } from './progress';

export interface ClassFile {
  readonly file: string;
  readonly data: unknown;
}

export interface CombinedClass {
  /** One entry per student, in the order they first appeared, then the untouched files. */
  readonly files: ClassFile[];
  /** Students whose files were combined, with the files that went into each. */
  readonly combined: { readonly name: string; readonly files: string[] }[];
}

export const studentKey = (name: string) => name.replace(/\s+/g, ' ').trim().toLocaleLowerCase();

export function combineClassFiles(files: readonly ClassFile[]): CombinedClass {
  const groups = new Map<string, { name: string; names: string[]; e: Export }>();
  const order: (string | ClassFile)[] = [];
  for (const f of files) {
    const p = parseExport(f.data);
    const name = p.ok ? (p.value.profile?.name ?? '').replace(/\s+/g, ' ').trim() : '';
    if (!p.ok || !name) {
      order.push(f);
      continue;
    }
    const k = studentKey(name);
    const g = groups.get(k);
    if (!g) {
      groups.set(k, { name, names: [f.file], e: p.value });
      order.push(k);
      continue;
    }
    const newer = p.value.exportedAt > g.e.exportedAt;
    g.names.push(f.file);
    g.e = {
      ...g.e,
      exportedAt: Math.max(g.e.exportedAt, p.value.exportedAt),
      profile: newer ? p.value.profile : g.e.profile,
      attempts: mergeAttempts(g.e.attempts, p.value.attempts),
      seen: mergeSeen(g.e.seen, p.value.seen),
    };
  }
  const out: ClassFile[] = [];
  for (const o of order) {
    if (typeof o !== 'string') {
      out.push(o);
      continue;
    }
    const g = groups.get(o)!;
    out.push({ file: g.names[0]!, data: g.e });
  }
  const combined = [...groups.values()].filter(g => g.names.length > 1).map(g => ({ name: g.name, files: g.names }));
  return { files: out, combined };
}
