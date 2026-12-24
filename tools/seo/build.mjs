// Post-build step: crawlable pages, sitemap and head tags inside apps/web/dist. Run after `vite build`.
// The app uses #/ routes, which search engines treat as one URL, so each chapter gets a real page here.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { applyHead, clip, emit, problems, sitemap, siteUrl, slug, standalonePage } from './lib.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const dist = root + 'apps/web/dist/';
const repo = 'accounting-universe';
const cfg = { repo, site: siteUrl(repo), siteName: 'Accounting Universe', image: 'og.png', credit: '© PP Creations - Paras Pranav - PGT Comm.', googleVerification: '' };

const vite = await createServer({ root, configFile: false, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
const { CHAPTERS } = await vite.ssrLoadModule('/packages/curriculum/src/chapters.ts');
const { clauseById } = await vite.ssrLoadModule('/packages/curriculum/src/syllabus.ts');
await vite.close();

const num = { XI: '11', XII: '12' };
const home = { name: 'Accounting Universe', path: '' };
const hub = { name: 'Accountancy chapters', path: 'learn/' };
const pathOf = c => `learn/class-${num[c.cls]}/${slug(c.en)}/`;
const pages = [
  {
    path: hub.path,
    title: 'CBSE Class 11 & 12 Accountancy Chapters | Accounting Universe',
    description: 'All CBSE Accountancy (055) chapters for Class XI and XII, 2026-27, with interactive labs, mind maps and practice questions.',
    h1: 'CBSE Accountancy chapters, Class XI–XII (2026-27)',
    hi: 'लेखाशास्त्र के अध्याय',
    crumbs: [home],
    open: { href: '', label: 'Open the app (ऐप खोलें)' },
    sections: ['XII', 'XI'].map(cls => ({
      heading: `Class ${cls}`,
      items: CHAPTERS.filter(c => c.cls === cls).map(c => ({ text: `${c.no}. ${c.en}`, hi: c.hi, path: pathOf(c) })),
    })),
  },
];
for (const c of CHAPTERS) {
  const clauses = c.clauses.map(id => clauseById(id));
  const tail = ` | Class ${num[c.cls]} Accounts`;
  pages.push({
    path: pathOf(c),
    level: `Class ${c.cls}`,
    name: c.en,
    title: clip(c.en, 70 - tail.length) + tail,
    description: clip(`CBSE Class ${c.cls} Accountancy, ${c.en}: ${clauses.map(x => x.title).join('; ')}`),
    h1: `Class ${c.cls} Accountancy Chapter ${c.no}: ${c.en}`,
    hi: c.hi,
    crumbs: [home, hub],
    open: { href: `#/chapter/${c.id}`, label: 'Study with mind map and questions (माइंड मैप और प्रश्न)' },
    sections: [
      {
        heading: 'Syllabus points (पाठ्यक्रम बिंदु)',
        items: clauses.map(x => ({ text: x.limit ? `${x.title} [${x.limit}]` : x.title })),
      },
    ],
  });
}

const bad = problems(pages);
if (bad.length) throw new Error('SEO problems:\n' + bad.join('\n'));
const files = {
  'index.html': applyHead(readFileSync(dist + 'index.html', 'utf8'), cfg, {
    path: '',
    name: 'Accounting Universe',
    title: 'CBSE Class 11 & 12 Accountancy, Learn by Doing | Accounting Universe',
    description: 'Free CBSE Accountancy (055) for Class XI and XII: interactive journal, ledger, partnership and company accounts labs with practice.',
  }),
  'sitemap.xml': sitemap(cfg, ['', ...pages.map(p => p.path)]),
};
for (const p of pages) files[`${p.path}index.html`] = standalonePage(cfg, p);
emit(dist, files, false);
console.log(`SEO: ${pages.length + 1} URLs written to apps/web/dist`);
