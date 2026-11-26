#!/usr/bin/env node
// Usage: node scripts/tools-list.mjs <out.json> -- <command> [args...]
// Starts an MCP stdio server, sends initialize + tools/list, writes {"tools": [...]} to out.json.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import readline from 'node:readline';

const sep = process.argv.indexOf('--');
const out = process.argv[2];
const [cmd, ...args] = process.argv.slice(sep + 1);
if (!out || sep < 0 || !cmd) { console.error('usage: tools-list.mjs <out.json> -- <command> [args...]'); process.exit(2); }

const child = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'inherit'] });
const timer = setTimeout(() => { console.error('timeout waiting for tools/list'); child.kill('SIGKILL'); process.exit(1); }, 120e3);
const sendMsg = (m) => child.stdin.write(JSON.stringify(m) + '\n');
readline.createInterface({ input: child.stdout }).on('line', (line) => {
  let m; try { m = JSON.parse(line); } catch { return; }
  if (m.id === 1) {
    sendMsg({ jsonrpc: '2.0', method: 'notifications/initialized' });
    sendMsg({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  } else if (m.id === 2) {
    clearTimeout(timer);
    writeFileSync(out, JSON.stringify({ tools: m.result.tools }, null, 2) + '\n');
    console.log(`${out}: ${m.result.tools.map((t) => t.name).join(', ')}`);
    child.stdin.end();
    child.kill('SIGTERM');
    process.exit(0);
  }
});
child.on('exit', (code) => { console.error(`server exited (${code}) before tools/list`); process.exit(1); });
sendMsg({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'tools-list', version: '1' } } });
