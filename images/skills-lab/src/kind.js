// kind clusters for labs, created through the Docker socket. Never touches the user's kubeconfig.
import os from 'node:os';
import fs from 'node:fs';
import { run } from './runner.js';

const scratchKubeconfig = (name) => `/tmp/kind-${name}.yaml`;
const kindEnv = (name) => ({ ...process.env, KUBECONFIG: scratchKubeconfig(name) });

export async function dockerReady() {
  const r = await run('docker', ['info', '--format', '{{.ServerVersion}}'], { timeoutMs: 15e3 });
  return r.code === 0 ? r.stdout.trim() : null;
}

// Join the kind network so this server can reach kind clusters by internal address.
export async function connectSelfToKindNetwork() {
  const exists = await run('docker', ['network', 'inspect', 'kind', '--format', '{{.Name}}'], { timeoutMs: 15e3 });
  if (exists.code !== 0) {
    const c = await run('docker', ['network', 'create', 'kind'], { timeoutMs: 15e3 });
    if (c.code !== 0 && !/already exists/.test(c.stderr)) return false;
  }
  const r = await run('docker', ['network', 'connect', 'kind', os.hostname()], { timeoutMs: 15e3 });
  return r.code === 0 || /already exists|already attached|endpoint with name/.test(r.stderr);
}

export async function create(name, nodeImage) {
  const r = await run('kind', ['create', 'cluster', '--name', name, '--image', nodeImage,
    '--kubeconfig', scratchKubeconfig(name), '--wait', '180s'], { env: kindEnv(name), timeoutMs: 420e3 });
  fs.rmSync(scratchKubeconfig(name), { force: true });
  if (r.code !== 0) throw new Error(`kind create failed: ${(r.stderr || r.stdout).slice(-1500)}`);
}

export async function internalKubeconfig(name) {
  const r = await run('kind', ['get', 'kubeconfig', '--internal', '--name', name], { env: kindEnv(name), timeoutMs: 30e3 });
  if (r.code !== 0) throw new Error(`kind get kubeconfig failed: ${r.stderr.slice(-500)}`);
  return r.stdout;
}

export async function remove(name) {
  const r = await run('kind', ['delete', 'cluster', '--name', name], { env: kindEnv(name), timeoutMs: 180e3 });
  fs.rmSync(scratchKubeconfig(name), { force: true });
  return r.code === 0;
}

export async function list() {
  const r = await run('kind', ['get', 'clusters'], { env: kindEnv('list'), timeoutMs: 30e3 });
  if (r.code !== 0) return [];
  return r.stdout.split('\n').map((s) => s.trim()).filter((s) => s && !/^No kind clusters/.test(s));
}

export async function createdAt(name) {
  const r = await run('docker', ['inspect', `${name}-control-plane`, '--format', '{{.Created}}'], { timeoutMs: 15e3 });
  const t = Date.parse(r.stdout.trim());
  return Number.isFinite(t) ? t : null;
}

export function nodeVersion(nodeImage) {
  return /:v([0-9.]+)/.exec(nodeImage)?.[1] ? `v${/:v([0-9.]+)/.exec(nodeImage)[1]}` : 'unknown';
}
