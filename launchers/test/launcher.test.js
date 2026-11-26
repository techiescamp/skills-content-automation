'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const readline = require('node:readline');

const ROOT = path.join(__dirname, '..');
const FAKE_KEY = 'a1b2c3d4e5f6a1b2c3d4e5f6:' + 'f'.repeat(64);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function start(name, { up = false, pulled = false, env = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'launcher-test-'));
  fs.writeFileSync(path.join(dir, 'calls.jsonl'), '');
  if (up) fs.writeFileSync(path.join(dir, 'up'), '');
  if (pulled) fs.writeFileSync(path.join(dir, 'pulled'), '');
  const home = path.join(dir, 'home');
  fs.mkdirSync(path.join(home, '.kube'), { recursive: true });
  const proc = spawn(process.execPath, [path.join(ROOT, name, 'launcher.js')], {
    env: {
      PATH: process.env.PATH, HOME: home, FAKE_DOCKER_DIR: dir,
      SKILLS_LAB_DOCKER_BIN: path.join(ROOT, 'testdata', 'fake-docker.js'),
      SKILLS_LAB_OPEN_CMD: path.join(ROOT, 'testdata', 'fake-open.js'),
      SKILLS_LAB_SECURITY_BIN: '/nonexistent', SKILLS_LAB_LOG_DIR: path.join(dir, 'logs'),
      SKILLS_LAB_DOCKER_POLL: '100ms', ...env,
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const waiting = new Map();
  readline.createInterface({ input: proc.stdout }).on('line', (l) => {
    const m = JSON.parse(l);
    if (waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
  });
  let n = 0;
  const request = (method, params) => new Promise((resolve) => {
    const id = ++n;
    waiting.set(id, resolve);
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  const calls = () => fs.readFileSync(path.join(dir, 'calls.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const logText = () => { try { return fs.readFileSync(path.join(dir, 'logs', `launcher-${name}.log`), 'utf8'); } catch { return ''; } };
  const exited = new Promise((r) => proc.on('exit', r));
  const init = () => request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  return { proc, dir, home, request, calls, logText, exited, init };
}

test('tools/list answers with Docker down and starts nothing', async () => {
  const l = start('skills-ghost-drafts');
  const init = await l.init();
  assert.equal(init.result.serverInfo.name, 'skills-ghost-drafts');
  const r = await l.request('tools/list');
  assert.deepEqual(r.result.tools.map((t) => t.name).sort(), ['create_draft_post', 'get_post', 'list_posts', 'list_tags']);
  assert.deepEqual(l.calls(), [], 'no docker/open calls before the first tools/call');
  l.proc.stdin.end();
  await l.exited;
});

test('first tools/call starts Docker, pulls the pinned image, runs and proxies', async () => {
  const l = start('skills-ghost-drafts', { env: { GHOST_ADMIN_API_KEY: FAKE_KEY } });
  await l.init();
  const r = await l.request('tools/call', { name: 'list_posts', arguments: { limit: 1 } });
  assert.equal(r.result.content[0].text, 'called list_posts key=set');
  const c = l.calls();
  const seq = c.map((x) => (x.open ? 'open' : x.args.slice(0, 2).join(' ')));
  const idx = (s) => seq.findIndex((x) => x.startsWith(s));
  assert.ok(idx('info') < idx('open') && idx('open') < idx('image inspect') && idx('image inspect') < idx('pull') && idx('pull') < idx('run'), seq.join(' | '));
  const defaults = JSON.parse(fs.readFileSync(path.join(ROOT, 'skills-ghost-drafts', 'defaults.json')));
  assert.ok(c.find((x) => x.args && x.args[0] === 'pull').args.includes(`${defaults.image}:${defaults.version}`));
  // second call reuses the same container
  await l.request('tools/call', { name: 'list_tags', arguments: {} });
  assert.equal(l.calls().filter((x) => x.args && x.args[0] === 'run').length, 1);
  l.proc.stdin.end();
  await l.exited;
});

test('Ghost key is passed by env name only and never logged', async () => {
  const l = start('skills-ghost-drafts', { up: true, pulled: true, env: { GHOST_ADMIN_API_KEY: FAKE_KEY } });
  await l.init();
  await l.request('tools/call', { name: 'list_posts', arguments: {} });
  const run = l.calls().find((x) => x.args && x.args[0] === 'run');
  assert.ok(run.keyEnvSet, 'docker run process has the key in its env');
  assert.ok(run.args.includes('GHOST_ADMIN_API_KEY'), '-e GHOST_ADMIN_API_KEY (name only)');
  for (const x of l.calls()) assert.ok(!JSON.stringify(x).includes(FAKE_KEY), 'key in docker args');
  l.proc.stdin.end();
  await l.exited;
  assert.ok(l.logText().length > 0);
  assert.ok(!l.logText().includes(FAKE_KEY), 'key in launcher log');
  assert.ok(!l.logText().includes(FAKE_KEY.split(':')[1]), 'key secret part in launcher log');
});

test('idle stop, then the next call starts it again', async () => {
  const l = start('skills-ghost-drafts', { up: true, pulled: true, env: { SKILLS_LAB_IDLE_TIMEOUT: '1s' } });
  await l.init();
  await l.request('tools/call', { name: 'list_posts', arguments: {} });
  await sleep(2000);
  assert.equal(l.calls().filter((x) => x.args && x.args[0] === 'stop').length, 1, 'stopped when idle');
  assert.match(l.logText(), /idle stop/);
  const r = await l.request('tools/call', { name: 'list_tags', arguments: {} });
  assert.match(r.result.content[0].text, /called list_tags/);
  assert.equal(l.calls().filter((x) => x.args && x.args[0] === 'run').length, 2);
  l.proc.stdin.end();
  await l.exited;
});

test('stdin close stops the container and exits', async () => {
  const l = start('skills-ghost-drafts', { up: true, pulled: true });
  await l.init();
  await l.request('tools/call', { name: 'list_posts', arguments: {} });
  l.proc.stdin.end();
  const code = await l.exited;
  assert.equal(code, 0);
  assert.equal(l.calls().filter((x) => x.args && x.args[0] === 'stop').length, 1);
});

test('SIGTERM stops the container', async () => {
  const l = start('skills-ghost-drafts', { up: true, pulled: true });
  await l.init();
  await l.request('tools/call', { name: 'list_posts', arguments: {} });
  l.proc.kill('SIGTERM');
  await l.exited;
  assert.equal(l.calls().filter((x) => x.args && x.args[0] === 'stop').length, 1);
});

test('half-stopped Docker (info exits 0, empty version) is treated as down and opened', async () => {
  const l = start('skills-ghost-drafts', { pulled: true, env: { GHOST_ADMIN_API_KEY: 'a1b2c3d4e5f6a1b2c3d4e5f6:' + 'f'.repeat(64) } });
  fs.writeFileSync(path.join(l.dir, 'half'), '');
  await l.init();
  const r = await l.request('tools/call', { name: 'list_posts', arguments: {} });
  assert.equal(r.result.isError, undefined, JSON.stringify(r.result));
  assert.ok(l.calls().some((x) => x.open), 'open -a Docker was called');
  assert.match(l.logText(), /docker not running: opening Docker Desktop/);
  l.proc.stdin.end();
  await l.exited;
});

test('Docker that never starts gives the 2-minute error as a tool error', async () => {
  const l = start('skills-ghost-drafts', { env: { FAKE_OPEN_NOOP: '1', SKILLS_LAB_DOCKER_WAIT: '500ms' } });
  await l.init();
  const r = await l.request('tools/call', { name: 'list_posts', arguments: {} });
  assert.equal(r.result.isError, true);
  assert.equal(r.result.content[0].text, 'Docker Desktop did not start in 2 minutes.');
  l.proc.stdin.end();
  await l.exited;
});

test('lab launcher: socket, same-path state, read-only mounts, missing mounts skipped', async () => {
  const l = start('skills-lab', { up: true, pulled: true });
  await l.init();
  const tl = await l.request('tools/list');
  assert.equal(tl.result.tools.length, 8);
  await l.request('tools/call', { name: 'lab_targets', arguments: {} });
  const run = l.calls().find((x) => x.args && x.args[0] === 'run' && !x.args.includes('--entrypoint'));
  const a = run.args;
  const state = path.join(l.home, '.skills-lab');
  assert.ok(a.includes('/var/run/docker.sock:/var/run/docker.sock'));
  assert.ok(a.includes(`${path.join(l.home, '.kube')}:/home/lab/.kube:ro`));
  assert.ok(!a.some((x) => x.includes('/home/lab/.aws')), 'missing ~/.aws skipped');
  assert.ok(!a.some((x) => x.includes('doctl')), 'missing doctl config skipped');
  assert.ok(a.includes(`${state}:${state}`), 'state mounted at the same path');
  assert.ok(a.includes('--group-add'));
  for (const e of ['SKILLS_LAB_STATE', 'HOST_HOME', 'AWS_TEST_ACCOUNT_ID', 'LAB_TTL', 'MAX_LABS', 'LAB_IMAGE']) assert.ok(a.includes(e), e);
  assert.ok(!a.some((x) => x.includes('=') && x.startsWith('LAB_')), 'env values not on the command line');
  assert.equal(a[a.indexOf('--network') + 1], 'bridge');
  l.proc.stdin.end();
  await l.exited;
});

test('defaults.json and tools.json contain no secrets', () => {
  for (const n of ['skills-ghost-drafts', 'skills-lab']) {
    for (const f of ['defaults.json', 'tools.json', 'manifest.json']) {
      const s = fs.readFileSync(path.join(ROOT, n, f), 'utf8');
      assert.ok(!/[0-9a-f]{24}:[0-9a-f]{64}|eyJ[A-Za-z0-9_-]{10,}|AKIA[0-9A-Z]{16}|dop_v1_/.test(s), `${n}/${f}`);
    }
  }
});
