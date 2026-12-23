#!/usr/bin/env node
import path from 'node:path';
import { createViewer, register } from './viewer.mjs';
import { tools, guides } from './atlas.mjs';
import { call } from './tools.mjs';

const [name, ...parts] = process.argv.slice(2);
const short = (tool) => tool.name.replace(/^atlas_/, ''),
  asking = (s) => ['help', '--help', '-h'].includes(s);
const quote = (v) => (/^[\w:./,@+-]+$/.test(v) ? v : JSON.stringify(v));
// How this program was started, so that examples can be copied.
const near = path.relative('', process.argv[1]),
  self = path.basename(process.argv[1]) === 'cli.mjs' ? 'node ' + quote(near.startsWith('..') ? process.argv[1] : near) : 'npx human-atlas';

// The guides write calls the way agents send them. Here they become commands.
const CALL = /^atlas_(\w+) (\{.*\})$/gm;
function command(tool, body) {
  const { ids = [], ...args } = JSON.parse(body.replace(/(\w+):(?= ["[\d])/g, '"$1":'));
  const flags = Object.entries(args).map(([k, v]) => '--' + k + (v === true ? '' : ' ' + quote(String(v))));
  return [self, tool, ...ids.map(quote), ...flags].join(' ');
}
const forTerminal = (text) => text.replace(CALL, (_, tool, body) => command(tool, body)).replace(/`atlas_(\w+)`/g, '`$1`');

// Tool names lose their prefix on the command line.
const plain = (text) => text.replace(/\batlas_(\w+)/g, '$1');
const first = (tool) => ({ guide: 'task', create: 'template', path: 'id', export: 'ids' })[short(tool)] || (['get', 'related', 'view', 'tree', 'signals'].includes(short(tool)) ? 'id' : 'query');
function explain(tool) {
  const { properties, required } = tool.inputSchema,
    width = Math.max(4, ...Object.keys(properties).map((k) => k.length)) + 4;
  const lines = Object.entries(properties).map(([k, f]) => {
    const allowed = f.enum ? ' One of ' + f.enum.join(', ') + '.' : '';
    return '  ' + ('--' + k).padEnd(width) + plain((required.includes(k) ? (k === first(tool) ? 'Needed. Can stand right after the command. ' : 'Needed. ') : '') + (f.description || '')) + allowed;
  });
  const examples = guides.flatMap((g) => [...g.text.matchAll(CALL)].filter((m) => 'atlas_' + m[1] === tool.name).map((m) => command(m[1], m[2])));
  return [short(tool) + '  ' + plain(tool.description), '', ...lines, ...(examples.length ? ['', 'Examples', ...new Set(examples.map((e) => '  ' + e))] : [])].join('\n');
}
// The schema of the tool says what each flag holds.
function read(tool, words) {
  const { properties } = tool.inputSchema,
    args = Object.create(null),
    free = [];
  while (words.length) {
    const word = words.shift();
    if (!word.startsWith('--')) {
      free.push(word);
      continue;
    }
    const [flag, inline] = word.slice(2).split(/=(.*)/s),
      key = flag.replace(/-(.)/g, (_, c) => c.toUpperCase()),
      kind = properties[key]?.type;
    if (!kind) throw Error('There is no option --' + flag + '. Run ' + self + ' ' + short(tool) + ' --help');
    if (kind === 'boolean') {
      args[key] = inline !== 'false';
      continue;
    }
    const value = inline ?? words.shift();
    if (value === undefined) throw Error('Give a value after --' + flag + '.');
    if (kind === 'array') args[key] = [...(args[key] || []), ...value.replace(/^\[|\]$|"/g, '').split(',').map((v) => v.trim())];
    else args[key] = kind === 'string' ? value : Number(value);
  }
  // With --template given, every other word is an id.
  if (first(tool) === 'template' && !args.template && free.length) args.template = free.shift();
  if (free.length && properties.ids) args.ids = [...(args.ids || []), ...free];
  else if (free.length) args[first(tool)] = free.join(' ');
  return args;
}
try {
  const tool = tools.find((t) => t.name === 'atlas_' + String(name).replaceAll('-', '_'));
  if (name === 'mcp') await import('./server.mjs');
  else if (name === 'register') console.log(register());
  else if (!name || (asking(name) && !parts.length)) {
    console.log(
      [
        self + ' <command> [ids or words] [--options]',
        'Add --help to a command for its options and examples. Ids look like organ:sio-liver. Find them with assets, models or search.',
        '',
        ...tools.map((t) => short(t).padEnd(12) + plain(t.description)),
        'mcp'.padEnd(12) + 'Start the MCP server on standard input and output.',
        'register'.padEnd(12) + 'Remember this checkout in your home folder, for a plugin that is installed somewhere else. Not needed inside the checkout.',
      ].join('\n'),
    );
  } else if (asking(name)) {
    const about = tools.find((t) => short(t) === parts[0]);
    if (!about) throw Error('There is no command ' + parts[0] + '. Run ' + self + ' help');
    console.log(explain(about));
  } else if (!tool) throw Error('There is no command ' + name + '. Run ' + self + ' help');
  else if (parts.some((p) => p === '--help' || p === '-h')) console.log(explain(tool));
  else {
    const args = read(tool, parts);
    if (name === 'control') throw Error('Use atlas_control in an active MCP viewer session.');
    if (name === 'view' || name === 'view_state') {
      const viewer = createViewer();
      try {
        console.log(JSON.stringify(await call(name, args, viewer), null, 2));
      } catch (e) {
        viewer.close();
        throw e;
      }
    } else {
      const result = await call(short(tool), args);
      console.log(result.guide ? forTerminal(result.guide) : JSON.stringify(result, null, 2));
    }
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
