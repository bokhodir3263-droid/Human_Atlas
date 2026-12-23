// Reads REUSE.toml, the license of every file. Used by the tests and by the list of downloads.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// The few lines of TOML that REUSE.toml uses. A later rule wins over an earlier one.
export function licenses(root) {
  const rules = fs
    .readFileSync(path.join(root, 'REUSE.toml'), 'utf8')
    .split('[[annotations]]')
    .slice(1)
    .map((block) => {
      const value = (key) => block.match(new RegExp('^' + key + ' = (\\[[^\\]]*\\]|"[^"]*")', 'm'))?.[1];
      const strings = (s) => [...s.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
      const paths = strings(value('path')),
        [license] = strings(value('SPDX-License-Identifier')),
        [owner] = strings(value('SPDX-FileCopyrightText'));
      assert(paths.length && license && owner && value('precedence') === '"override"');
      const patterns = paths.map(
        (p) => new RegExp('^' + p.split(/(\*\*|\*)/).map((x) => (x === '**' ? '.*' : x === '*' ? '[^/]*' : x.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))).join('') + '$'),
      );
      return { paths, patterns, license, owner, used: paths.map(() => 0) };
    });
  const licenseOf = (file) => {
    let found;
    for (const r of rules) for (const p of r.patterns) if (p.test(file)) found = r;
    return found?.license;
  };
  return { rules, licenseOf };
}
