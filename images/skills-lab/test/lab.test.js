import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';
import { platformOf, pickFrom } from '../src/pick.js';
import { validatePolicy, roleName, PolicyError, trustPolicy, parseEksArn, cliString } from '../src/aws.js';
import { redact } from '../src/transcript.js';
import { rewriteExecCommands, labTemplates, labKubeconfig } from '../src/broker.js';
import { toolList } from '../src/tools.js';
import { parseDuration } from '../src/config.js';

test('exact tool names, prefix, strict schemas', () => {
  const t = toolList();
  assert.deepEqual(t.map((x) => x.name), ['lab_targets', 'lab_start', 'lab_status', 'lab_apply', 'lab_run', 'aws_role', 'lab_transcript', 'lab_finish']);
  for (const x of t) { assert.ok(x.description.startsWith('Skills Content Lab only.')); assert.equal(x.inputSchema.additionalProperties, false); }
});

test('broker-only: no other src file touches kubeconfig, ~/.aws, doctl config or runs aws', () => {
  const dir = new URL('../src/', import.meta.url);
  const banned = [/\.kube\b/, /\.aws\b/, /config\/doctl|['"]doctl['"]/, /SKILLS_LAB_KUBECONFIG/, /AWS_PROFILE/, /['"]aws['"]/, /AWS_CONFIG_FILE|AWS_SHARED_CREDENTIALS_FILE/];
  for (const f of fs.readdirSync(dir).filter((f) => f !== 'broker.js')) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    for (const re of banned) assert.ok(!re.test(src), `${f} matches ${re}`);
  }
  const broker = fs.readFileSync(new URL('broker.js', dir), 'utf8');
  assert.match(broker, /SKILLS_LAB_KUBECONFIG/);
});

test('platformOf', () => {
  assert.equal(platformOf('do-nyc2-x', 'https://abc.k8s.ondigitalocean.com'), 'doks');
  assert.equal(platformOf('arn:aws:eks:us-east-1:1:cluster/x', 'https://ABC.gr7.us-east-1.eks.amazonaws.com'), 'eks');
  assert.equal(platformOf('kind-foo', 'https://127.0.0.1:6443'), 'kind-existing');
  assert.equal(platformOf('minikube', 'https://192.168.49.2:8443'), 'other');
});

test('pickFrom: current context first if reachable, else first reachable sorted, else null', async () => {
  const ctxs = [
    { name: 'do-b', server: 'https://b.k8s.ondigitalocean.com' }, { name: 'do-a', server: 'https://a.k8s.ondigitalocean.com' },
    { name: 'do-c', server: 'https://c.k8s.ondigitalocean.com' }, { name: 'kind-x', server: 'https://127.0.0.1:1' },
  ];
  const up = (set) => async (n) => ({ reachable: set.includes(n), version: 'v1.37.0' });
  assert.equal((await pickFrom('doks', ctxs, 'do-c', up(['do-a', 'do-c']))).name, 'do-c');
  assert.equal((await pickFrom('doks', ctxs, 'do-c', up(['do-b', 'do-a']))).name, 'do-a');
  assert.equal(await pickFrom('doks', ctxs, 'do-c', up([])), null);
  assert.equal(await pickFrom('eks', ctxs, 'do-c', up(['do-a'])), null);
});

test('exec rewrite: full Mac paths become bare names', () => {
  const doc = rewriteExecCommands({ users: [
    { name: 'a', user: { exec: { command: '/opt/homebrew/bin/aws', args: ['eks', 'get-token'] } } },
    { name: 'b', user: { exec: { command: '/usr/local/bin/doctl' } } }, { name: 'c', user: { exec: { command: 'doctl' } } }, { name: 'd', user: { token: 'x' } },
  ] });
  assert.deepEqual(doc.users.map((u) => u.user.exec?.command), ['aws', 'doctl', 'doctl', undefined]);
});

test('lab templates: labels, admin RoleBinding, quota values, limit range', () => {
  const docs = YAML.parseAllDocuments(labTemplates('abc123', 1900000000)).map((d) => d.toJS());
  const by = (k) => docs.find((d) => d.kind === k);
  assert.deepEqual(by('Namespace').metadata.labels, { 'skills-lab': 'true', 'skills-lab/lab-id': 'abc123', 'skills-lab/expires-at': '1900000000' });
  assert.equal(by('RoleBinding').roleRef.kind, 'ClusterRole');
  assert.equal(by('RoleBinding').roleRef.name, 'admin');
  assert.equal(by('RoleBinding').metadata.namespace, 'lab-abc123');
  assert.deepEqual(by('ResourceQuota').spec.hard, { 'requests.cpu': '2', 'requests.memory': '4Gi', 'limits.cpu': '4', 'limits.memory': '8Gi', pods: '20', 'services.loadbalancers': '1', persistentvolumeclaims: '3', 'requests.storage': '20Gi' });
  assert.ok(by('LimitRange'));
  assert.equal(by('ServiceAccount').metadata.name, 'lab-runner');
});

test('lab kubeconfig: token only, no exec plugin, namespace set', () => {
  const kc = YAML.parse(labKubeconfig({ server: 'https://x', caData: 'Q0E=', token: 'tok', namespace: 'lab-abc123' }));
  assert.equal(kc.users[0].user.token, 'tok');
  assert.equal(kc.users[0].user.exec, undefined);
  assert.equal(kc.contexts[0].context.namespace, 'lab-abc123');
});

test('aws policy: refusals', () => {
  const pol = (stmt) => JSON.stringify({ Version: '2012-10-17', Statement: [stmt] });
  const bad = [
    pol({ Effect: 'Allow', Action: 'iam:PassRole', Resource: '*' }),
    pol({ Effect: 'Allow', Action: '*', Resource: '*' }),
    pol({ Effect: 'Allow', Action: ['sts:AssumeRole'], Resource: '*' }),
    pol({ Effect: 'Allow', Action: 'organizations:ListAccounts', Resource: '*' }),
    pol({ Effect: 'Allow', Action: 'iam:*', Resource: '*' }),
    pol({ Effect: 'Allow', Action: '*:*', Resource: '*' }),
    pol({ Effect: 'Deny', Action: 's3:GetObject', Resource: '*' }),
    pol({ Effect: 'Allow', NotAction: 's3:GetObject', Resource: '*' }),
    pol({ Effect: 'Allow', Action: 's3:GetObject', Resource: 'x'.repeat(7000) }),
    'not json',
  ];
  for (const b of bad) assert.throws(() => validatePolicy(b), PolicyError, b.slice(0, 80));
});

test('aws policy: allowed', () => {
  validatePolicy(JSON.stringify({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', Action: 's3:ListAllMyBuckets', Resource: '*' }] }));
  validatePolicy(JSON.stringify({ Statement: { Effect: 'Allow', Action: ['s3:Get*', 'iam:CreateServiceLinkedRole'], Resource: '*' } }));
});

test('aws helpers', () => {
  assert.equal(roleName('abc123', 'S3 reader!'), 'skills-lab-abc123-s3-reader');
  assert.ok(roleName('abc123', 'x'.repeat(100)).length <= 64);
  const trust = JSON.parse(trustPolicy());
  assert.equal(trust.Statement[0].Principal.Service, 'pods.eks.amazonaws.com');
  assert.deepEqual(trust.Statement[0].Action, ['sts:AssumeRole', 'sts:TagSession']);
  assert.deepEqual(parseEksArn('arn:aws:eks:us-west-2:637423664276:cluster/demo'), { region: 'us-west-2', account: '637423664276', name: 'demo', arn: 'arn:aws:eks:us-west-2:637423664276:cluster/demo' });
  assert.equal(cliString(['iam', 'get-role', '--role-name', 'a b']), "aws iam get-role --role-name 'a b'");
});

test('transcript redaction: JWTs, token lines, AWS keys', () => {
  const jwt = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl';
  const s = redact(`token: ${jwt}\n  token: abc\nkey AKIAABCDEFGHIJKLMNOP aws_secret_access_key = abcdefghijklmnopqrstuvwxyz0123456789ABCD\nBearer ${jwt}`);
  assert.ok(!s.includes('eyJ'));
  assert.ok(!/token:\s*abc/.test(s));
  assert.ok(!s.includes('AKIAABCDEFGHIJKLMNOP'));
  assert.ok(!s.includes('abcdefghijklmnopqrstuvwxyz0123456789ABCD'));
  assert.deepEqual(redact({ a: [`x ${jwt}`] }), { a: ['x [REDACTED-JWT]'] });
});

test('parseDuration', () => {
  assert.equal(parseDuration('2h'), 7200e3); assert.equal(parseDuration('15m'), 900e3); assert.equal(parseDuration('bad', 5), 5);
});
