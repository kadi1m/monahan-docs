// Checks every link inside the built site, headings included. Run it after
// `npm run build`.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import site from '../site.mjs';

const dist = path.resolve('dist');
const base = site.base.replace(/\/$/, '');
const pages = new Map();
for (const file of readdirSync(dist, { recursive: true })) {
  if (!file.endsWith('.html') || file === '404.html') continue;
  const url = `${base}/${file.split(path.sep).join('/')}`.replace(/index\.html$/, '');
  pages.set(url, readFileSync(path.join(dist, file), 'utf8'));
}
let count = 0;
const broken = new Set();
for (const [url, html] of pages) {
  for (const [, raw] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const link = raw.replaceAll('&#38;', '&').replaceAll('&amp;', '&');
    const to = new URL(link, `http://site${url}`);
    if (to.host !== 'site' || !to.protocol.startsWith('http')) continue;
    count++;
    const file = path.join(dist, decodeURIComponent(to.pathname.slice(base.length)));
    const page = pages.get(to.pathname) ?? pages.get(`${to.pathname}/`);
    const there = to.pathname.startsWith(`${base}/`) && (page || (existsSync(file) && statSync(file).isFile()));
    const heading = !to.hash || !page || page.includes(`id="${decodeURIComponent(to.hash.slice(1))}"`);
    if (!there || !heading) broken.add(`${url} -> ${link}`);
  }
}
for (const b of broken) console.error('broken:', b);
console.log(`${pages.size} pages, ${count} links, ${broken.size} broken`);
process.exit(broken.size ? 1 : 0);
