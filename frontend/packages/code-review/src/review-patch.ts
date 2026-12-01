import { Buffer } from 'node:buffer';

const escapeBytes: Record<string, number> = {
  a: 7,
  b: 8,
  t: 9,
  n: 10,
  v: 11,
  f: 12,
  r: 13,
  '"': 34,
  '\\': 92,
};

export function decodeGitPath(value: string): string {
  if (!value.startsWith('"') || !value.endsWith('"')) return value;

  const quoted = value.slice(1, -1);
  const chunks: Buffer[] = [];
  let offset = 0;

  Array.from(quoted.matchAll(/\\(?:[0-7]{3}|[abtnvfr"\\])/g)).forEach((match) => {
    const [escape] = match;
    const encoded = escape.slice(1);
    const byte = escapeBytes[encoded] ?? Number.parseInt(encoded, 8);
    chunks.push(Buffer.from(quoted.slice(offset, match.index)), Buffer.from([byte]));
    offset = match.index + escape.length;
  });

  chunks.push(Buffer.from(quoted.slice(offset)));
  return Buffer.concat(chunks).toString('utf8');
}

export function findDiffLine(patch: string, path: string, line: number) {
  const expectedPath = `b/${path}`;
  let matchesPath = false;
  let position: number | undefined;
  let newLine = 0;
  let match: { position: number; added: boolean } | undefined;

  // Discard the split entry after the final line separator.
  const rows = patch.replace(/\n$/, '').split('\n');
  rows.some((row) => {
    if (row.startsWith('diff --git ')) {
      matchesPath = false;
      position = undefined;
      return false;
    }

    if (position === undefined && row.startsWith('+++ ')) {
      // Git can append a tab delimiter to a path containing spaces.
      const encodedPath = row.slice(4).replace(/\t$/, '');
      matchesPath = decodeGitPath(encodedPath) === expectedPath;
      return false;
    }

    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(row);
    if (hunk) {
      newLine = Number(hunk[1]);
      position = position === undefined ? 0 : position + 1;
      return false;
    }

    if (!matchesPath || position === undefined) return false;

    position += 1;
    const added = row.startsWith('+');
    if (added || row.startsWith(' ') || row === '') {
      if (newLine === line) {
        match = { position, added };
        return true;
      }
      newLine += 1;
    }
    return false;
  });

  return match;
}
