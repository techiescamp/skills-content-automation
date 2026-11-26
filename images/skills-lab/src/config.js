// Env-only config. No secrets here.
import path from 'node:path';

export function parseDuration(s, fallbackMs) {
  const m = /^(\d+)\s*(ms|s|m|h)?$/.exec(String(s ?? '').trim());
  if (!m) return fallbackMs;
  const n = Number(m[1]);
  return n * ({ ms: 1, s: 1e3, m: 60e3, h: 3600e3 }[m[2] || 's']);
}

export function loadConfig(env = process.env) {
  const stateDir = env.SKILLS_LAB_STATE || path.join(env.HOME || '/tmp', '.skills-lab');
  const ttlMs = parseDuration(env.LAB_TTL || '2h', 2 * 3600e3);
  return {
    stateDir,
    labsDir: path.join(stateDir, 'labs'),
    hostHome: env.HOST_HOME || env.HOME,
    awsTestAccountId: env.AWS_TEST_ACCOUNT_ID || '',
    ttlMs,
    ttlText: `${Math.round(ttlMs / 1000)}s`,
    maxLabs: Number(env.MAX_LABS || 3),
    labImage: env.LAB_IMAGE || 'alpine/k8s:1.37.2',
    kindNodeImage: env.KIND_NODE_IMAGE ||
      'kindest/node:v1.37.0@sha256:a1ed56cfb0e7b93589bdf97c8cd566405a265939e3620fc4f5de89adff580ae5',
    commandTimeoutMs: 60e3,
    maxOutput: 20000,
    version: env.IMAGE_VERSION || '0.0.0',
  };
}
