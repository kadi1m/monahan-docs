// Turns {{NAME}} in a page into something the reader fills in once.
//
// The inputs are described in docs.json. A box for each one goes right above
// the first code block that needs it, and src/fill.ts completes the commands.
//
// A table whose last column is called Example shows that column only while the
// reader points at a line.
import { fields, problem } from '../src/fields.mjs';

const used = /\{\{([A-Z][A-Z0-9_]*)\}\}/g;
const html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function checkInputs(inputs, fail) {
  for (const [name, i] of Object.entries(inputs)) {
    if (!/^[A-Z][A-Z0-9_]*$/.test(name)) fail(`input ${name}: write its name in capitals`);
    if (!fields[i.type]) fail(`input ${name}: its type must be one of ${Object.keys(fields).join(', ')}`);
    if (!i.label) fail(`input ${name}: it needs a label`);
    if (Boolean(i.example) === Boolean(i.default)) fail(`input ${name}: give either an example, or a default that works as it is`);
    for (const v of [i.example ?? i.default, ...(i.options ?? [])]) {
      const wrong = problem(i.type, v);
      if (wrong) fail(`input ${name}: ${v} is not valid: ${wrong}`);
    }
  }
}

export function fillPage(text, { project, inputs, seen, fail }) {
  const shown = new Set(); // boxes already on this page
  const value = (name) => {
    if (!inputs[name]) fail(`{{${name}}} is not in the inputs of docs.json`);
    seen.add(name);
    return inputs[name].example ?? inputs[name].default;
  };
  const names = (s) => [...new Set([...s.matchAll(used)].map((m) => m[1]))];
  const plain = (s) => s.replace(used, (_, name) => value(name));
  const inline = (line) =>
    line.replace(/`([^`]*\{\{[A-Z][^`]*)`/g, (_, code) =>
      `<code>${html(code).replace(used, (_, name) => `<span data-fill="${name}">${html(value(name))}</span>`)}</code>`);

  const box = (name) => {
    const i = inputs[name];
    const example = i.example ? `For example <code>${html(i.example)}</code>` : '';
    const about = `name="${name}" data-type="${i.type}" data-shown="${html(value(name))}" aria-describedby="fill-${name}"`;
    const chosen = (v) => (v === i.default ? ' selected' : '');
    return [
      `<label class="fill" data-project="${project}">`,
      `<span class="fill-label">${html(i.label)}</span>`,
      i.options
        ? `<select ${about}><option value="">Choose one</option>${i.options.map((v) => `<option${chosen(v)}>${html(v)}</option>`).join('')}</select>`
        : `<input type="text" ${about} value="${html(i.default ?? '')}" autocomplete="off" autocapitalize="off" spellcheck="false">`,
      `<span class="fill-hint" id="fill-${name}">${[example, i.hint && html(i.hint)].filter(Boolean).join('. ')}</span>`,
      `<span class="fill-wrong" role="alert"></span>`,
      `</label>`,
    ].join('\n');
  };

  const out = [];
  const lines = text.split(/\r?\n/);
  for (let n = 0; n < lines.length; n++) {
    const fence = lines[n].match(/^(\s*)(`{3,})(.*)$/);
    if (/^\|.*\|\s*Example\s*\|\s*$/.test(lines[n])) {
      out.push('<div class="examples">', '<p class="examples-hint not-content"></p>', '');
      while (lines[n]?.startsWith('|')) out.push(inline(lines[n++]));
      out.push('', '</div>', '');
      n--;
      continue;
    }
    if (!fence) {
      out.push(inline(lines[n]));
      continue;
    }
    let end = n + 1;
    while (end < lines.length && !lines[end].startsWith(fence[1] + fence[2])) end++;
    const body = lines.slice(n + 1, end);
    const needs = names([fence[3], ...body].join('\n'));
    if (!needs.length) {
      out.push(...lines.slice(n, end + 1));
    } else {
      // Commands that follow each other directly are filled in together.
      let last = end;
      for (let k = end + 1; k < lines.length; k++) {
        if (/^\s*`{3,}/.test(lines[k])) {
          const close = lines.findIndex((l, m) => m > k && /^\s*`{3,}\s*$/.test(l));
          if (close < 0) break;
          last = k = close;
        } else if (lines[k].trim()) break;
      }
      const boxes = names(lines.slice(n, last + 1).join('\n')).filter((name) => !shown.has(name));
      if (boxes.length) {
        for (const name of boxes) value(name); // must exist
        out.push('<div class="fills not-content">', ...boxes.map(box), '</div>', '');
        for (const name of boxes) shown.add(name);
      }
      const title = fence[3].match(/title="([^"]*)"/)?.[1] ?? '';
      const meta = names(title).length ? ` filltitle="${title}"` : '';
      const values = needs.map((name) => `${name}=${value(name)}`).join(';');
      out.push(`${fence[1]}${fence[2]}${plain(fence[3])}${meta} fill="${values}"`, ...body, lines[end]);
    }
    n = end;
  }
  return out.join('\n');
}
