// Make a copy of the committed files that is safe to publish: no old history, no private details.
// node pipeline/make-public-copy.mjs --out ../human-atlas-public --author "Name <id+login@users.noreply.github.com>"
// Nothing is sent anywhere. docs/release.md has the steps that follow.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)),
  value = (flag) => process.argv[process.argv.indexOf(flag) + 1],
  has = (flag) => process.argv.includes(flag);
if (!has('--out') || !has('--author')) throw Error('Give --out and --author.');
const out = path.resolve(value('--out')),
  [, name, email] = value('--author').match(/^(.+) <([^<>\s]+@[^<>\s]+)>$/) || [];
if (!name) throw Error('Write the author as "Name <address>".');
// The address stays in every commit for ever, so a real one is refused.
if (!/@users\.noreply\.github\.com$/.test(email)) throw Error('Use the private address that GitHub gives you: Settings, Emails, "Keep my email addresses private".');
if (fs.existsSync(out) && fs.readdirSync(out).length) throw Error('The output folder must be new or empty.');
if ((out + path.sep).startsWith(root)) throw Error('Choose a folder outside this repository.');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, maxBuffer: 1e9, encoding: 'utf8' });
if (git(root, 'status', '--porcelain', '--untracked-files=no').trim()) throw Error('Commit your changes first. The copy holds committed files only.');
const commit = git(root, 'rev-parse', '--short', 'HEAD').trim();
fs.mkdirSync(out, { recursive: true });
execFileSync('sh', ['-c', 'git archive --format=tar HEAD | tar -x -f - -C "$1"', 'sh', out], { cwd: root });

const files = git(root, 'ls-files', '-z').split('\0').filter(Boolean),
  text = /\.(md|txt|json|csv|html|css|js|mjs|ts|tsx|py|cff|toml|yaml|svg)$|(^|\/)(LICENSE|NOTICE)$/,
  problems = [];
let links = 0;
// Things that point at one person or one computer.
const secret = [
  [/\/Users\/(?!<|you\b|name\b)[A-Za-z0-9._-]+/, 'a home folder'],
  [/[A-Za-z0-9._%+-]+@(gmail|outlook|hotmail|icloud|yahoo|proton)\.[a-z.]+/i, 'a personal address'],
  [/\b(ghp|gho|github_pat|sk-ant|npm)_[A-Za-z0-9_]{16,}|sk-ant-[A-Za-z0-9-]{16,}|-----BEGIN [A-Z ]*PRIVATE KEY/, 'a key'],
];
for (const f of files) {
  if (!text.test(f)) continue;
  const at = path.join(out, f),
    before = fs.readFileSync(at, 'utf8');
  // Links to old commits would not open in a repository without them.
  const after = before
    .replace(/(github\.com\/[\w-]+\/Human_Atlas\/)blob\/[0-9a-f]{7,64}\/([^\s)"'#,]*)(#L\d+(-L\d+)?)?/g, (_, a, file) => (links++, a + 'blob/main/' + file))
    .replace(/(github\.com\/[\w-]+\/Human_Atlas\/)(commit|tree)\/[0-9a-f]{7,64}\/?/g, (_, a) => (links++, a + 'tree/main/'));
  if (after !== before) fs.writeFileSync(at, after);
  for (const [, target] of after.matchAll(/github\.com\/[\w-]+\/Human_Atlas\/blob\/main\/([^\s)"'#,]+)/g))
    if (!fs.existsSync(path.join(out, decodeURIComponent(target)))) problems.push(f + ' links to a missing file: ' + target);
  // Bundled third-party files name their own authors.
  if (!/^(app\/vendor|data|plugins\/human-atlas\/vendor)\//.test(f)) for (const [p, what] of secret) if (p.test(after)) problems.push(f + ' contains ' + what + ': ' + after.match(p)[0]);
  if (/^(data|app\/vendor)\//.test(f)) for (const [p, what] of [secret[0], secret[2]]) if (p.test(after)) problems.push(f + ' contains ' + what);
}
const large = files.filter((f) => fs.statSync(path.join(out, f)).size > 50 * 2 ** 20);
if (large.length) problems.push('GitHub warns about files over 50 MB: ' + large.join(', '));
if (problems.length) {
  console.error(problems.join('\n'));
  throw Error(problems.length + ' problems. Fix them in this repository and run again.');
}
const env = { ...process.env, GIT_AUTHOR_NAME: name, GIT_AUTHOR_EMAIL: email, GIT_COMMITTER_NAME: name, GIT_COMMITTER_EMAIL: email };
const version = JSON.parse(fs.readFileSync(path.join(out, 'plugins/human-atlas/plugin.json'))).version;
for (const a of [['init', '-q', '-b', 'main'], ['config', 'user.name', name], ['config', 'user.email', email], ['add', '-A'], ['commit', '-q', '-m', 'Human Atlas ' + version], ['tag', 'v' + version]])
  execFileSync('git', a, { cwd: out, env });
const seen = git(out, 'log', '--format=%an <%ae> %cn <%ce>');
if (seen.trim() !== `${name} <${email}> ${name} <${email}>`) throw Error('Unexpected author in the copy.');
console.log(JSON.stringify({ folder: out, from: commit, version, files: files.length, linksMovedToMain: links, commits: 1, tag: 'v' + version }, null, 2));
