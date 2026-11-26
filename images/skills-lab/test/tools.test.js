import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createState } from '../src/state.js';
import { createTranscript } from '../src/transcript.js';
import { createHandlers, callTool } from '../src/tools.js';
import { loadConfig } from '../src/config.js';

function setup({ picked = null, profile = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-test-'));
  const config = { ...loadConfig({ SKILLS_LAB_STATE: dir, MAX_LABS: '2' }) };
  const state = createState(config);
  const transcript = createTranscript(state);
  const calls = [];
  const runner = { inLab: async (lab, argv) => { calls.push(['inLab', argv]); return { command: argv.join(' '), stdout: 'ok', stderr: '', exit_code: 0, duration_ms: 1 }; } };
  const broker = {
    pick: async () => picked, podIdentityAgentInstalled: async () => true, brokerProfileExists: () => profile,
    issue: async (c, id, o) => { calls.push(['issue', c, id]); fs.writeFileSync(o.kubeconfigPath, 'x'); return {}; },
    revoke: async (c, id) => { calls.push(['revoke', c, id]); return []; }, awsRole: async () => { calls.push(['awsRole']); throw new Error('should not run'); },
  };
  const kind = { dockerReady: async () => '29.0', list: async () => [], create: async () => {}, internalKubeconfig: async () => 'kc', remove: async (n) => { calls.push(['kindRemove', n]); return true; }, connectSelfToKindNetwork: async () => true, nodeVersion: () => 'v1.37.0' };
  const reaper = { reap: async () => ({ namespaces: [], kind_clusters: [], iam_roles: [], kubeconfigs: [] }) };
  const h = createHandlers({ config, state, transcript, runner, broker, kind, reaper });
  const call = (n, a) => callTool(h, n, a);
  return { call, calls, state, dir };
}
const j = (r) => JSON.parse(r.content[0].text);

test('lab_start doks with no reachable cluster refuses and creates nothing', async () => {
  const { call, calls, state } = setup();
  const r = await call('lab_start', { target: 'doks', purpose: 'x' });
  assert.ok(r.isError);
  assert.match(r.content[0].text, /No reachable DOKS cluster/);
  assert.equal(calls.length, 0);
  assert.equal(state.all().length, 0);
});

test('lab_start doks issues via broker with the picked context; finish revokes', async () => {
  const { call, calls } = setup({ picked: { context: 'do-nyc2-x', version: 'v1.37.0' } });
  const r = j(await call('lab_start', { target: 'doks', purpose: 'test' }));
  assert.equal(r.context, 'do-nyc2-x');
  assert.equal(r.status, 'ready');
  assert.deepEqual(calls[0], ['issue', 'do-nyc2-x', r.lab_id]);
  const f = j(await call('lab_finish', { lab_id: r.lab_id }));
  assert.equal(f.finished, true);
  assert.deepEqual(calls.at(-1), ['revoke', 'do-nyc2-x', r.lab_id]);
});

test('MAX_LABS enforced', async () => {
  const { call } = setup({ picked: { context: 'do-x', version: 'v1' } });
  await call('lab_start', { target: 'doks', purpose: 'a' });
  await call('lab_start', { target: 'doks', purpose: 'b' });
  const r = await call('lab_start', { target: 'doks', purpose: 'c' });
  assert.ok(r.isError);
  assert.match(r.content[0].text, /MAX_LABS/);
});

test('lab_run: guard refusal never runs and is recorded; allowed command runs', async () => {
  const { call, calls } = setup({ picked: { context: 'do-x', version: 'v1' } });
  const { lab_id } = j(await call('lab_start', { target: 'doks', purpose: 'a' }));
  const r = await call('lab_run', { lab_id, command: 'kubectl config view' });
  assert.ok(r.isError);
  assert.match(r.content[0].text, /^Refused/);
  assert.equal(calls.filter((c) => c[0] === 'inLab').length, 0);
  const ok = j(await call('lab_run', { lab_id, command: 'kubectl get pods' }));
  assert.equal(ok.exit_code, 0);
  const t = j(await call('lab_transcript', { lab_id }));
  assert.deepEqual(t.steps.map((s) => s.type), ['start', 'refused', 'run']);
});

test('aws_role without broker profile: not available, nothing created', async () => {
  const { call, calls, state } = setup({ picked: { context: 'arn:aws:eks:us-east-1:1:cluster/x', version: 'v1' } });
  const { lab_id } = j(await call('lab_start', { target: 'eks', purpose: 'a' }));
  const r = await call('aws_role', { lab_id, service_account: 's3-reader', permissions_policy_json: '{}', purpose: 's3' });
  assert.match(r.content[0].text, /not available on this laptop/);
  assert.equal(calls.filter((c) => c[0] === 'awsRole').length, 0);
});

test('aws_role refused on non-EKS lab; strict input', async () => {
  const { call } = setup({ picked: { context: 'do-x', version: 'v1' } });
  const { lab_id } = j(await call('lab_start', { target: 'doks', purpose: 'a' }));
  assert.match((await call('aws_role', { lab_id, service_account: 'a', permissions_policy_json: '{}', purpose: 'p' })).content[0].text, /EKS labs only/);
  assert.match((await call('lab_status', { lab_id, extra: 1 })).content[0].text, /Invalid input/);
  assert.match((await call('lab_start', { target: 'gke', purpose: 'x' })).content[0].text, /Invalid input/);
});

test('expired lab is reported and refused', async () => {
  const { call, state } = setup({ picked: { context: 'do-x', version: 'v1' } });
  const { lab_id } = j(await call('lab_start', { target: 'doks', purpose: 'a' }));
  state.update(lab_id, { expires_at: new Date(Date.now() - 1000).toISOString() });
  assert.equal(j(await call('lab_status', { lab_id })).status, 'expired');
  assert.match((await call('lab_run', { lab_id, command: 'kubectl get pods' })).content[0].text, /expired/);
});

test('kind lab: creating then ready, finish deletes the cluster', async () => {
  const { call, calls } = setup();
  const s = j(await call('lab_start', { target: 'kind', purpose: 'a' }));
  assert.equal(s.status, 'creating');
  let st;
  for (let i = 0; i < 50; i++) { st = j(await call('lab_status', { lab_id: s.lab_id })); if (st.status !== 'creating') break; await new Promise((r) => setTimeout(r, 10)); }
  assert.equal(st.status, 'ready');
  await call('lab_finish', { lab_id: s.lab_id });
  assert.deepEqual(calls.at(-1), ['kindRemove', `lab-${s.lab_id}`]);
});
