'use strict';
// Lazy stdio launcher for the Skills Content Lab MCP images.
// Plain Node, no dependencies (runs in the Claude desktop app's built-in Node).
//
// - Answers initialize / tools/list itself from tools.json. Starts nothing.
// - First tools/call: start Docker Desktop if needed, pull the pinned image, run the container,
//   initialize it, then proxy all messages both ways.
// - Stops the container after the idle timeout, and when stdin closes or on a stop signal.
// - Secrets are passed to `docker run` by env NAME only (-e NAME), never as values on a command line.

const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');

const SUPPORTED_PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const INIT_ID = '__skills_launcher_init__';
const GHOST_KEY_RE = /^[0-9a-f]{24}:[0-9a-f]{64}$/;

function parseDuration(s, fallbackMs) {
  const m = /^(\d+)\s*(ms|s|m|h)?$/.exec(String(s == null ? '' : s).trim());
  if (!m) return fallbackMs;
  return Number(m[1]) * ({ ms: 1, s: 1e3, m: 60e3, h: 3600e3 }[m[2] || 's']);
}

function runCmd(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    let out = '', err = '';
    let child;
    try { child = spawn(cmd, args, { env: opts.env || process.env, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { resolve({ code: 127, stdout: '', stderr: e.message }); return; }
    const timer = opts.timeoutMs ? setTimeout(() => child.kill('SIGKILL'), opts.timeoutMs) : null;
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', (e) => { err += e.message; });
    child.on('close', (code) => { if (timer) clearTimeout(timer); resolve({ code: code == null ? 1 : code, stdout: out, stderr: err }); });
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function main({ dir, name, kind }) {
  const env = process.env;
  const HOME = env.HOME || os.homedir();
  const defaults = JSON.parse(fs.readFileSync(path.join(dir, 'defaults.json'), 'utf8'));
  const toolsDoc = JSON.parse(fs.readFileSync(path.join(dir, 'tools.json'), 'utf8'));
  const tools = Array.isArray(toolsDoc) ? toolsDoc : toolsDoc.tools;
  // SKILLS_LAB_IMAGE: developer override (test a locally built image). Normal use: the pinned version.
  const image = env.SKILLS_LAB_IMAGE || `${defaults.image}:${defaults.version}`;
  const idleMs = parseDuration(env.SKILLS_LAB_IDLE_TIMEOUT || defaults.idle_timeout, 15 * 60e3);
  const dockerWaitMs = parseDuration(env.SKILLS_LAB_DOCKER_WAIT || '120s', 120e3);
  const dockerPollMs = parseDuration(env.SKILLS_LAB_DOCKER_POLL || '3s', 3e3);

  // ---------- logging (never secrets) ----------
  const logDir = env.SKILLS_LAB_LOG_DIR || path.join(HOME, '.skills-lab', 'logs');
  const logFile = path.join(logDir, `launcher-${name}.log`);
  const secrets = new Set();
  function log(msg) {
    let line = `${new Date().toISOString()} [${process.pid}] ${msg}`;
    for (const s of secrets) if (s) line = line.split(s).join('[REDACTED]');
    try { fs.mkdirSync(logDir, { recursive: true, mode: 0o700 }); fs.appendFileSync(logFile, line + '\n', { mode: 0o600 }); } catch { /* ignore */ }
  }

  // ---------- stdio JSON-RPC ----------
  const send = (msg) => process.stdout.write(JSON.stringify(msg) + '\n');
  const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
  const replyError = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });
  const toolError = (id, text) => reply(id, { content: [{ type: 'text', text }], isError: true });

  let clientInit = null;
  let container = null;   // { proc, name, ready }
  let starting = null;    // Promise while starting
  const queue = [];       // client messages waiting for the container
  const inFlight = new Set(); // ids of client requests forwarded to the container
  let idleTimer = null;
  let shuttingDown = false;

  function touch() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(onIdle, idleMs);
    if (idleTimer.unref) idleTimer.unref();
  }
  function onIdle() {
    if (!container) return;
    if (inFlight.size) { touch(); return; }
    log(`idle stop after ${Math.round(idleMs / 1000)}s: ${container.name}`);
    stopContainer(false);
  }

  // ---------- Docker ----------
  function findDocker() {
    if (env.SKILLS_LAB_DOCKER_BIN) return env.SKILLS_LAB_DOCKER_BIN;
    const cands = ['/usr/local/bin/docker', '/opt/homebrew/bin/docker', '/Applications/Docker.app/Contents/Resources/bin/docker'];
    for (const c of cands) if (fs.existsSync(c)) return c;
    for (const p of (env.PATH || '').split(':')) if (p && fs.existsSync(path.join(p, 'docker'))) return path.join(p, 'docker');
    return null;
  }
  const dockerBin = findDocker();
  // Docker's credential helpers must be findable when the desktop app runs us with a minimal PATH.
  const childPath = [dockerBin && path.dirname(dockerBin), '/usr/local/bin', '/opt/homebrew/bin',
    '/Applications/Docker.app/Contents/Resources/bin', env.PATH].filter(Boolean).join(':');
  const baseEnv = { ...env, PATH: childPath };
  const docker = (args, opts = {}) => runCmd(dockerBin, args, { env: baseEnv, ...opts });

  // Up only if the engine reports a version. A half-stopped Docker Desktop (backend alive, engine gone)
  // makes `docker info` exit 0 with an empty version and a 500 on stderr.
  async function dockerUp() {
    const r = await docker(['info', '--format', '{{.ServerVersion}}'], { timeoutMs: 20e3 });
    return r.code === 0 && (r.stdout || '').trim() !== '';
  }

  async function ensureDocker() {
    if (!dockerBin) throw new Error('Docker CLI not found. Install Docker Desktop.');
    if (await dockerUp()) return;
    log('docker not running: opening Docker Desktop');
    const openCmd = env.SKILLS_LAB_OPEN_CMD || '/usr/bin/open';
    await runCmd(openCmd, ['-a', 'Docker'], { env: baseEnv, timeoutMs: 15e3 });
    const deadline = Date.now() + dockerWaitMs;
    while (Date.now() < deadline) {
      await sleep(dockerPollMs);
      if (await dockerUp()) { log('docker is up'); return; }
    }
    throw new Error('Docker Desktop did not start in 2 minutes.');
  }

  function findSocket() {
    if (env.SKILLS_LAB_DOCKER_SOCKET) return env.SKILLS_LAB_DOCKER_SOCKET;
    if (fs.existsSync('/var/run/docker.sock')) return '/var/run/docker.sock';
    const user = path.join(HOME, '.docker', 'run', 'docker.sock');
    if (fs.existsSync(user)) return user;
    return '/var/run/docker.sock';
  }

  async function ensureImage() {
    if ((await docker(['image', 'inspect', image, '--format', '{{.Id}}'], { timeoutMs: 30e3 })).code === 0) return false;
    log(`pull ${image}`);
    const r = await docker(['pull', image], { timeoutMs: 15 * 60e3 });
    if (r.code !== 0) throw new Error(`Could not pull ${image}: ${(r.stderr || r.stdout).trim().slice(-400)}`);
    log(`pulled ${image}`);
    return true;
  }

  async function removeOldTags() {
    const r = await docker(['image', 'ls', defaults.image, '--format', '{{.Tag}}'], { timeoutMs: 30e3 });
    if (r.code !== 0) return;
    for (const tag of r.stdout.split('\n').map((s) => s.trim()).filter((t) => t && t !== '<none>' && t !== defaults.version)) {
      const rm = await docker(['image', 'rm', `${defaults.image}:${tag}`], { timeoutMs: 60e3 });
      log(rm.code === 0 ? `removed old image ${defaults.image}:${tag}` : `kept old image ${defaults.image}:${tag} (in use)`);
    }
  }

  function ghostKey() {
    const fromEnv = (env.GHOST_ADMIN_API_KEY || '').trim();
    if (fromEnv && !fromEnv.includes('${')) return fromEnv;
    const sec = env.SKILLS_LAB_SECURITY_BIN || '/usr/bin/security';
    if (!fs.existsSync(sec)) return '';
    const r = spawnSync(sec, ['find-generic-password', '-s', 'skills-ghost-drafts', '-a', 'ghost-admin-api-key', '-w'], { encoding: 'utf8', timeout: 10e3 });
    return r.status === 0 ? r.stdout.trim() : '';
  }

  async function socketGid(socket) {
    const r = await docker(['run', '--rm', '--entrypoint', 'stat', '-v', `${socket}:/var/run/docker.sock`, image, '-c', '%g', '/var/run/docker.sock'], { timeoutMs: 60e3 });
    const gid = r.stdout.trim();
    return /^\d+$/.test(gid) ? gid : '0';
  }

  // Build `docker run` args and the env the docker CLI process gets (values only in env).
  async function runSpec(cname) {
    const args = ['run', '-i', '--rm', '--init', '--name', cname, '--label', `skills-lab.launcher=${name}`];
    const childEnv = { ...baseEnv };
    const passEnv = (k, v) => { childEnv[k] = String(v); args.push('-e', k); };
    if (kind === 'ghost') {
      const key = ghostKey();
      if (key) { secrets.add(key); passEnv('GHOST_ADMIN_API_KEY', key); }
      log(`ghost key ${key ? (GHOST_KEY_RE.test(key) ? 'found' : 'found (unexpected format)') : 'missing'}`);
      passEnv('GHOST_API_URL', env.GHOST_API_URL || defaults.ghost_api_url);
      passEnv('GHOST_KEY_PAGE_URL', defaults.ghost_key_page_url);
    } else {
      const socket = findSocket();
      // Docker Desktop maps /var/run/docker.sock inside containers to its VM's daemon socket.
      const mountSocket = env.SKILLS_LAB_DOCKER_SOCKET || '/var/run/docker.sock';
      log(`docker socket on host: ${socket}`);
      args.push('--group-add', await socketGid(mountSocket));
      args.push('-v', `${mountSocket}:/var/run/docker.sock`);
      const mounts = [
        [path.join(HOME, '.kube'), '/home/lab/.kube:ro'],
        [path.join(HOME, '.aws'), '/home/lab/.aws:ro'],
        [path.join(HOME, '.config', 'doctl'), '/home/lab/.config/doctl:ro'],
      ];
      for (const [src, dst] of mounts) if (fs.existsSync(src)) args.push('-v', `${src}:${dst}`); else log(`skip mount ${src} (missing)`);
      const state = path.join(HOME, '.skills-lab');
      fs.mkdirSync(path.join(state, 'labs'), { recursive: true, mode: 0o700 });
      args.push('-v', `${state}:${state}`);
      if (env.SKILLS_LAB_KUBECONFIG) {
        args.push('-v', `${env.SKILLS_LAB_KUBECONFIG}:/home/lab/.kube-override/config:ro`);
        passEnv('SKILLS_LAB_KUBECONFIG', '/home/lab/.kube-override/config');
        log('using SKILLS_LAB_KUBECONFIG override');
      }
      passEnv('SKILLS_LAB_STATE', state);
      passEnv('HOST_HOME', HOME);
      passEnv('AWS_TEST_ACCOUNT_ID', defaults.aws_test_account_id);
      passEnv('LAB_TTL', env.LAB_TTL || defaults.lab_ttl);
      passEnv('MAX_LABS', env.MAX_LABS || defaults.max_labs);
      passEnv('LAB_IMAGE', defaults.lab_image);
      args.push('--network', 'bridge');
    }
    args.push(image);
    return { args, childEnv };
  }

  async function startContainer() {
    await ensureDocker();
    const pulled = await ensureImage();
    const cname = `${name}-${crypto.randomBytes(3).toString('hex')}`;
    const { args, childEnv } = await runSpec(cname);
    log(`run ${image} as ${cname}`);
    const proc = spawn(dockerBin, args, { env: childEnv, stdio: ['pipe', 'pipe', 'pipe'] });
    const c = { proc, name: cname, ready: false, stopping: false };
    container = c;
    proc.stdin.on('error', () => {});
    readline.createInterface({ input: proc.stderr }).on('line', (l) => log(`[container] ${l.slice(0, 500)}`));

    const initDone = new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('Container did not answer initialize in 120s')), 120e3);
      c.onInit = (msg) => { clearTimeout(t); msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result); };
      proc.on('exit', (code) => { clearTimeout(t); reject(new Error(`Container exited (${code}) before it was ready`)); });
    });
    readline.createInterface({ input: proc.stdout }).on('line', (line) => onContainerLine(c, line));
    proc.on('exit', (code) => onContainerExit(c, code));

    toContainer(c, { jsonrpc: '2.0', id: INIT_ID, method: 'initialize', params: {
      protocolVersion: (clientInit && clientInit.protocolVersion) || SUPPORTED_PROTOCOLS[0],
      capabilities: (clientInit && clientInit.capabilities) || {},
      clientInfo: (clientInit && clientInit.clientInfo) || { name: `${name}-launcher`, version: defaults.version },
    } });
    await initDone;
    toContainer(c, { jsonrpc: '2.0', method: 'notifications/initialized' });
    c.ready = true;
    log(`ready ${cname}`);
    if (!env.SKILLS_LAB_IMAGE) removeOldTags().catch(() => {});
    return pulled;
  }

  function toContainer(c, msg) {
    try { c.proc.stdin.write(JSON.stringify(msg) + '\n'); } catch (e) { log(`write to container failed: ${e.message}`); }
  }

  function onContainerLine(c, line) {
    let msg;
    try { msg = JSON.parse(line); } catch { log('container sent a non-JSON line'); return; }
    if (msg.id === INIT_ID && !msg.method) { if (c.onInit) c.onInit(msg); return; }
    if (msg.id !== undefined && !msg.method) { inFlight.delete(msg.id); touch(); }
    send(msg);
  }

  function onContainerExit(c, code) {
    if (container === c) container = null;
    log(`container ${c.name} exited (${code})${c.stopping ? ' after stop' : ''}`);
    for (const id of inFlight) toolError(id, `The ${name} container stopped before answering. Try again.`);
    inFlight.clear();
  }

  function stopContainer(sync) {
    const c = container;
    if (!c) return;
    c.stopping = true;
    if (sync) {
      spawnSync(dockerBin, ['stop', '-t', '3', c.name], { env: baseEnv, timeout: 15e3, stdio: 'ignore' });
    } else {
      docker(['stop', '-t', '5', c.name], { timeoutMs: 30e3 });
    }
  }

  function forward(msg) {
    if (msg.id !== undefined && msg.method) inFlight.add(msg.id);
    toContainer(container, msg);
  }

  function ensureStarted() {
    if (starting) return;
    starting = startContainer().then(() => {
      starting = null;
      while (queue.length) forward(queue.shift());
    }, (err) => {
      starting = null;
      log(`start failed: ${err.message}`);
      stopContainer(false);
      while (queue.length) {
        const m = queue.shift();
        if (m.id !== undefined && m.method) toolError(m.id, err.message);
      }
    });
  }

  function onClientMessage(msg) {
    const { id, method } = msg;
    if (method === 'initialize') {
      clientInit = msg.params || {};
      const requested = clientInit.protocolVersion;
      reply(id, {
        protocolVersion: SUPPORTED_PROTOCOLS.includes(requested) ? requested : SUPPORTED_PROTOCOLS[1],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name, version: defaults.version },
      });
      log(`initialize from ${(clientInit.clientInfo && clientInit.clientInfo.name) || 'client'}`);
      return;
    }
    if (method === 'notifications/initialized') return;
    if (method === 'ping') { reply(id, {}); return; }
    if (method === 'tools/list') { reply(id, { tools }); return; }
    if (method === 'tools/call') {
      touch();
      if (container && container.ready) { forward(msg); return; }
      queue.push(msg);
      ensureStarted();
      return;
    }
    if (method && id !== undefined) {
      if (container && container.ready) { forward(msg); return; }
      replyError(id, -32601, `Method not found: ${method}`);
      return;
    }
    // Notifications (e.g. cancelled) and responses to container requests.
    if (container && container.ready) toContainer(container, msg);
  }

  function shutdown(reason) {
    if (shuttingDown) return;
    shuttingDown = true;
    log(`exit (${reason})`);
    stopContainer(true);
    process.exit(0);
  }

  log(`start ${name} launcher, image ${image}, idle ${Math.round(idleMs / 1000)}s`);
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); return; }
    try { onClientMessage(msg); } catch (e) { log(`error: ${e.message}`); if (msg.id !== undefined) replyError(msg.id, -32603, 'Internal launcher error'); }
  });
  rl.on('close', () => shutdown('stdin closed'));
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => shutdown(sig));
}

module.exports = { main, parseDuration };
