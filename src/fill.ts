// Completes the commands on a page with what the reader fills in, and keeps
// that for the project's other pages. Nothing leaves the browser.
import { fields, problem } from './fields.mjs';

type Kind = keyof typeof fields;
type Box = HTMLInputElement | HTMLSelectElement;

const boxes = [...document.querySelectorAll<Box>('.fill :is(input, select)')];
const byName = new Map(boxes.map((b) => [b.name, b]));
const store = `fill:${boxes[0]?.closest<HTMLElement>('.fill')!.dataset.project ?? ''}`;
let kept: Record<string, string> = {};
try {
  kept = JSON.parse(localStorage.getItem(store) ?? '{}');
} catch {}

const kind = (box: Box) => box.dataset.type as Kind;
const wrong = (box: Box) => (box.value ? problem(kind(box), box.value) : 'Fill this in first, then copy.');
const complain = (box: Box, text: string) => {
  box.closest('.fill')!.querySelector('.fill-wrong')!.textContent = text;
  box.setAttribute('aria-invalid', String(Boolean(text)));
};

/** The value to show for a name, and whether the reader has given it. */
function shown(name: string): [string, boolean] {
  const box = byName.get(name);
  if (!box) return ['', false];
  return wrong(box) ? [box.dataset.shown!, false] : [box.value, true];
}
const complete = (template: string) => template.replace(/\{\{([A-Z][A-Z0-9_]*)\}\}/g, (_, name) => shown(name)[0]);

function update() {
  for (const el of document.querySelectorAll<HTMLElement>('[data-fill]')) {
    if (!byName.has(el.dataset.fill!)) continue; // only mentioned on this page
    const [text, given] = shown(el.dataset.fill!);
    el.textContent = text;
    el.classList.toggle('filled', given);
  }
  for (const figure of document.querySelectorAll<HTMLElement>('figure[data-template]')) {
    // The copy button of Expressive Code takes line breaks as \x7f.
    figure.querySelector<HTMLElement>('.copy button')!.dataset.code = complete(figure.dataset.template!).replaceAll('\n', '\x7f');
    if (figure.dataset.title) figure.querySelector('.title')!.textContent = complete(figure.dataset.title);
  }
}

for (const box of boxes) {
  if (kept[box.name] && !problem(kind(box), kept[box.name]!)) box.value = kept[box.name]!;
  box.addEventListener('input', () => {
    const tidy = (fields[kind(box)] as { tidy?: (v: string) => string }).tidy;
    const value = box.value.trim();
    const clean = tidy ? tidy(value) : value;
    if (clean !== box.value) box.value = clean;
    if (!wrong(box)) complain(box, '');
    if (!wrong(box) || !box.value) {
      kept[box.name] = box.value;
      try {
        localStorage.setItem(store, JSON.stringify(kept));
      } catch {}
    }
    update();
  });
  // Say what is wrong when the reader is done, not while they type.
  box.addEventListener('change', () => complain(box, box.value ? wrong(box) : ''));
  (box as HTMLElement).addEventListener('keydown', (e) => {
    if (box instanceof HTMLSelectElement) return;
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const after = box.closest('.fill')!.nextElementSibling;
    if (after) return after.querySelector<Box>('input, select')!.focus();
    let next = box.closest('.fills')!.nextElementSibling;
    while (next && !next.matches('.expressive-code')) next = next.nextElementSibling;
    next?.querySelector<HTMLButtonElement>('.copy button')?.click();
  });
}
if (boxes.length) update();

/** The first box that still needs a good value, for the names in a text. */
const missing = (names: string[]) => names.map((n) => byName.get(n)).find((box) => box && wrong(box));

// Never copy a command that still has the example in it.
document.addEventListener(
  'click',
  (e) => {
    const button = (e.target as Element).closest?.('.copy button, .copy-cell');
    if (!button) return;
    const block = button.closest<HTMLElement>('figure, td')!;
    const names = block.dataset.template
      ? [...block.dataset.template.matchAll(/\{\{([A-Z][A-Z0-9_]*)\}\}/g)].map((m) => m[1]!)
      : [...block.querySelectorAll<HTMLElement>('[data-fill]')].map((el) => el.dataset.fill!);
    const box = missing(names);
    if (!box) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    complain(box, wrong(box));
    box.focus();
    box.closest('.fill')!.scrollIntoView({ block: 'center', behavior: 'smooth' });
  },
  true,
);

// Tables with examples: the pointer or the keyboard shows one, on a phone a
// tap does. Copy takes the first line, which is the whole command.
const rows = [...document.querySelectorAll<HTMLTableRowElement>('.examples tbody tr')];
for (const row of rows) {
  const command = row.querySelector<HTMLElement>('td:last-child code');
  if (!command) continue;
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'copy-cell', textContent: 'Copy' });
  button.setAttribute('aria-label', 'Copy this command');
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(command.textContent!);
    button.textContent = 'Copied';
    setTimeout(() => (button.textContent = 'Copy'), 1500);
  });
  row.cells[0]!.append(button);
}
document.addEventListener('click', (e) => {
  const at = e.target as Element;
  const row = at.closest('a, button') ? null : at.closest('.examples tbody tr');
  for (const r of rows) r.classList.toggle('open', r === row && !r.classList.contains('open'));
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') for (const r of rows) r.classList.remove('open');
});
