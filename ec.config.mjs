import { ExpressiveCodeAnnotation, defineEcConfig } from '@astrojs/starlight/expressive-code';

// Text in one colour, comments in grey. Colour on this site means "which
// machine", so it is not spent on syntax.
const plain = (name, type, bg, fg, dim) => ({
  name,
  type,
  colors: { 'editor.background': bg, 'editor.foreground': fg },
  tokenColors: [
    { settings: { foreground: fg } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: dim } },
  ],
});

// ```sh title="On the hub" gets the hub's colour, any other "On ..." title the
// colour of a machine.
const places = {
  name: 'places',
  hooks: {
    postprocessRenderedBlock: ({ codeBlock, renderData }) => {
      const title = codeBlock.props.title?.toLowerCase() ?? '';
      if (!title.startsWith('on ')) return;
      const props = renderData.blockAst.properties;
      props.className = [props.className ?? []].flat().concat(title.includes('hub') ? 'at-hub' : 'at-machine');
    },
  },
};

// ```sh fill="SERVER=203.0.113.5" comes from scripts/fill.mjs. It shows the
// example in place of {{SERVER}}, marked so that src/fill.ts can replace it.
class Fill extends ExpressiveCodeAnnotation {
  constructor(name, inlineRange) {
    super({ inlineRange, renderPhase: 'latest' });
    this.name = name;
  }
  render({ nodesToTransform }) {
    const text = (node) => node.value ?? (node.children ?? []).map(text).join('');
    const span = (value, properties = {}) => ({
      type: 'element',
      tagName: 'span',
      properties,
      children: value ? [{ type: 'text', value }] : [],
    });
    const all = nodesToTransform.map(text).join('');
    return nodesToTransform.map((_, i) => (i ? span('') : span(all, { dataFill: this.name })));
  }
}
const templates = new WeakMap();
const fill = {
  name: 'fill',
  hooks: {
    preprocessCode: ({ codeBlock }) => {
      const meta = codeBlock.metaOptions.getString('fill');
      if (!meta) return;
      const values = new Map(meta.split(';').map((v) => [v.slice(0, v.indexOf('=')), v.slice(v.indexOf('=') + 1)]));
      templates.set(codeBlock, codeBlock.code);
      for (const line of codeBlock.getLines()) {
        const found = [];
        for (let m; (m = line.text.match(/\{\{([A-Z][A-Z0-9_]*)\}\}/)); ) {
          const shown = values.get(m[1]);
          line.editText(m.index, m.index + m[0].length, shown);
          found.push(new Fill(m[1], { columnStart: m.index, columnEnd: m.index + shown.length }));
        }
        for (const f of found) line.addAnnotation(f);
      }
    },
    postprocessRenderedBlock: ({ codeBlock, renderData }) => {
      if (!templates.has(codeBlock)) return;
      renderData.blockAst.properties.dataTemplate = templates.get(codeBlock);
      const title = codeBlock.metaOptions.getString('filltitle');
      if (title) renderData.blockAst.properties.dataTitle = title;
    },
  },
};

export default defineEcConfig({
  themes: [
    plain('plain-dark', 'dark', '#131313', '#ededed', '#8f8f8f'),
    plain('plain-light', 'light', '#f3f3f3', '#111111', '#666666'),
  ],
  plugins: [places, fill],
  // Long commands wrap, so the whole line can be read. Copying keeps it whole.
  defaultProps: { frame: 'code', wrap: true },
  styleOverrides: {
    borderRadius: '3px',
    borderColor: 'transparent',
    borderWidth: '0px',
    codeFontFamily: 'var(--__sl-font-mono)',
    codeFontSize: '0.875rem',
    codeLineHeight: '1.7',
    codePaddingBlock: '1rem',
    codePaddingInline: '1.125rem',
    frames: { tooltipSuccessBackground: 'var(--sl-color-white)', tooltipSuccessForeground: 'var(--sl-color-black)' },
  },
});
