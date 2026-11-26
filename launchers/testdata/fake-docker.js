#!/usr/bin/env node
// Fake docker CLI for launcher tests. State lives in $FAKE_DOCKER_DIR.
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const dir = process.env.FAKE_DOCKER_DIR;
const args = process.argv.slice(2);
fs.appendFileSync(path.join(dir, 'calls.jsonl'), JSON.stringify({ args, keyEnvSet: !!process.env.GHOST_ADMIN_API_KEY }) + '\n');
const has = (f) => fs.existsSync(path.join(dir, f));
const touch = (f) => fs.writeFileSync(path.join(dir, f), '');
const [cmd, sub] = args;
if (cmd === 'info') {
  if (has('up')) { process.stdout.write('28.1.1\n'); process.exit(0); }
  // Half-stopped Docker Desktop: backend answers, engine is gone. Exit 0, empty version, 500 on stderr.
  if (has('half')) { process.stderr.write('request returned 500 Internal Server Error for API route and version .../info\n'); process.stdout.write('\n'); process.exit(0); }
  process.exit(1);
}
if (cmd === 'image' && sub === 'inspect') process.exit(has('pulled') ? 0 : 1);
if (cmd === 'pull') { touch('pulled'); process.exit(0); }
if (cmd === 'image' && (sub === 'ls' || sub === 'rm')) process.exit(0);
if (cmd === 'stop') {
  const name = args[args.length - 1];
  try { process.kill(Number(fs.readFileSync(path.join(dir, `${name}.pid`), 'utf8')), 'SIGTERM'); } catch {}
  touch(`stopped-${name}`);
  process.exit(0);
}
if (cmd === 'run') {
  if (args.includes('--entrypoint')) { process.stdout.write('0\n'); process.exit(0); }
  const name = args[args.indexOf('--name') + 1];
  fs.writeFileSync(path.join(dir, `${name}.pid`), String(process.pid));
  const keySet = !!process.env.GHOST_ADMIN_API_KEY;
  readline.createInterface({ input: process.stdin }).on('line', (l) => {
    const m = JSON.parse(l);
    if (m.method === 'initialize') process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'fake', version: '0' } } }) + '\n');
    if (m.method === 'tools/call') process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: `called ${m.params.name} key=${keySet ? 'set' : 'unset'}` }] } }) + '\n');
  }).on('close', () => process.exit(0));
  process.on('SIGTERM', () => process.exit(0));
  return;
}
process.exit(0);
