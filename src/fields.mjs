// The kinds of values a reader can fill in. Every kind only lets characters
// through that are safe in a command, because people paste the result into a
// root shell.
export const fields = {
  'public-address': {
    test: /^(?!-)[A-Za-z0-9.-]+(:\d{1,5})?$|^\[[0-9A-Fa-f:]+\](:\d{1,5})?$/,
    wrong: 'That is not an address. Use an IP address or a name, without https:// or spaces.',
    // Easy to get wrong, and it fails much later: nobody else can reach these.
    also: (v) =>
      /^(10|127)\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^localhost$/i.test(v)
        ? 'That address only works inside your own network. Use the public one.'
        : '',
  },
  ip: { test: /^(\d{1,3}\.){3}\d{1,3}$/, wrong: 'That is not an IP address.' },
  name: {
    test: /^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$/,
    wrong: 'Use lower-case letters, digits and dashes.',
    tidy: (v) => v.toLowerCase(),
  },
  port: { test: /^\d{1,5}(\/udp)?$/, wrong: 'Use a number, such as 5432. Add /udp for UDP.' },
  ports: {
    test: /^(all|\d{1,5}(\/udp)?(,\d{1,5}(\/udp)?)*)$/,
    wrong: 'Use numbers with commas between them, such as 22,5432. Add /udp for UDP.',
    tidy: (v) => v.replace(/\s+/g, ''),
  },
  number: { test: /^[1-9]\d{0,4}$/, wrong: 'Use a number.' },
  version: { test: /^\d+\.\d+\.\d+$/, wrong: 'Use three numbers, such as 0.1.0.', tidy: (v) => v.replace(/^v/, '') },
  image: { test: /^[a-z0-9][A-Za-z0-9._\/:@-]*$/, wrong: 'That is not the name of an image.' },
  key: { test: /^[A-Za-z0-9+/]{43}=$/, wrong: 'A key has 44 characters and ends with =.' },
  id: { test: /^[a-z]_[0-9a-f]{16}$/, wrong: 'An ID is a letter, a _ and 16 characters.' },
  setting: { test: /^[A-Z][A-Z0-9_]*$/, wrong: 'Use the name as it is in the table.' },
  value: { test: /^[A-Za-z0-9.,:\/*_-]+$/, wrong: 'Use letters, digits and . , : / * _ - only.' },
};

/** What is wrong with a value, or '' when it is fine. */
export function problem(type, value) {
  const field = fields[type];
  if (!field.test.test(value)) return field.wrong;
  return field.also?.(value) ?? '';
}
