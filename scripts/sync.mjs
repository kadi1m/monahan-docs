// Copies the docs of every project in projects.mjs into this site.
//
// On your own PC it uses a repo that sits next to this one, so you see changes
// before they are pushed. Otherwise, and always on GitHub, it takes the main
// branch from GitHub.
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import projects from '../projects.mjs';
import { checkInputs, fillPage } from './fill.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const neighbours = path.resolve(process.env.DOCS_REPOS ?? path.join(root, '..'));
const pagesDir = path.join(root, 'src/content/docs');
const outDir = path.join(root, 'src/generated');

const slugPattern = /^[a-z0-9][a-z0-9-]*$/;
const fail = (repo, why) => { throw new Error(`${repo}: ${why}`); };

/** The folder with a repo's docs, and a function that cleans up after us. */
async function fetchDocs(repo) {
  const local = path.join(neighbours, repo.split('/')[1], 'docs');
  if (!process.env.CI && existsSync(path.join(local, 'docs.json'))) {
    return { dir: local, from: local, done: async () => {} };
  }
  const tmp = await mkdtemp(path.join(tmpdir(), 'docs-'));
  const git = (...args) => execFileSync('git', args, { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    git('clone', '--quiet', '--depth=1', '--filter=blob:none', '--sparse', `https://github.com/${repo}.git`, tmp);
    git('-C', tmp, 'sparse-checkout', 'set', 'docs');
  } catch (e) {
    await rm(tmp, { recursive: true, force: true });
    fail(repo, `cannot get it from GitHub: ${String(e.stderr ?? e).trim()}`);
  }
  return { dir: path.join(tmp, 'docs'), from: 'GitHub', done: () => rm(tmp, { recursive: true, force: true }) };
}

async function readPage(repo, dir, slug) {
  if (!slugPattern.test(slug)) fail(repo, `"${slug}" is not a page name`);
  const file = ['md', 'mdx'].map((ext) => `${slug}.${ext}`).find((f) => existsSync(path.join(dir, f)));
  if (!file) fail(repo, `docs/${slug}.md is missing`);
  const text = await readFile(path.join(dir, file), 'utf8');
  const head = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
  const title = head.match(/^title:\s*(.+)$/m)?.[1].trim().replace(/^(['"])(.*)\1$/, '$2');
  if (!title) fail(repo, `docs/${file} has no title at the top`);
  return { slug, file, title };
}

async function add(repo) {
  const slug = repo.split('/')[1];
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !slugPattern.test(slug)) fail(repo, 'write it as owner/name, in lower case');
  const { dir, from, done } = await fetchDocs(repo);
  try {
    if (!existsSync(path.join(dir, 'docs.json'))) fail(repo, 'it has no docs/docs.json');
    const info = JSON.parse(await readFile(path.join(dir, 'docs.json'), 'utf8'));
    if (!info.tagline) fail(repo, 'docs.json needs a tagline');
    await readPage(repo, dir, 'index');
    const sidebar = [];
    for (const group of info.sidebar ?? []) {
      sidebar.push({ label: group.label, pages: await Promise.all(group.pages.map((p) => readPage(repo, dir, p))) });
    }
    const listed = new Set(['index', ...sidebar.flatMap((g) => g.pages.map((p) => p.slug))]);
    for (const f of await readdir(dir)) {
      const name = f.match(/^(.+)\.mdx?$/)?.[1];
      if (name && !listed.has(name)) fail(repo, `docs/${f} is not in the sidebar of docs.json`);
    }
    if (info.openapi) {
      const file = path.resolve(dir, info.openapi);
      if (!file.startsWith(dir + path.sep) || !existsSync(file)) fail(repo, `docs/${info.openapi} is missing`);
      await cp(file, path.join(outDir, `${slug}.yaml`));
    }
    await cp(dir, path.join(pagesDir, slug), {
      recursive: true,
      filter: (src) => {
        const rel = path.relative(dir, src);
        return rel !== 'docs.json' && rel !== path.normalize(info.openapi ?? '') && !/(^|[\\/])(node_modules|\.)/.test(rel);
      },
    });
    const inputs = info.inputs ?? {};
    const seen = new Set();
    checkInputs(inputs, (why) => fail(repo, why));
    for (const f of await readdir(path.join(pagesDir, slug))) {
      if (!/\.mdx?$/.test(f)) continue;
      const file = path.join(pagesDir, slug, f);
      const page = await readFile(file, 'utf8');
      await writeFile(file, fillPage(page, { project: slug, inputs, seen, fail: (why) => fail(repo, `docs/${f}: ${why}`) }));
    }
    for (const name of Object.keys(inputs)) if (!seen.has(name)) fail(repo, `no page uses the input ${name}`);
    console.log(`${repo}: ${listed.size} pages${info.openapi ? ' and an API' : ''} from ${from}`);
    return { slug, repo, name: info.name ?? slug, tagline: info.tagline, status: info.status, sidebar, api: Boolean(info.openapi) };
  } finally {
    await done();
  }
}

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
await mkdir(pagesDir, { recursive: true }); // Git does not keep an empty folder
for (const entry of await readdir(pagesDir, { withFileTypes: true })) {
  if (entry.isDirectory()) await rm(path.join(pagesDir, entry.name), { recursive: true, force: true });
}
const out = [];
for (const repo of projects) out.push(await add(repo));
await writeFile(path.join(outDir, 'projects.json'), JSON.stringify(out, null, 2) + '\n');
