// broker.js: the ONLY file that reads the user's kubeconfig, ~/.aws or doctl config, or runs `aws`.
// It turns the user's admin login into one namespace-only, short-lived lab kubeconfig, and cleans up.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';
import { run } from './runner.js';
import { pickFrom } from './pick.js';
import * as aws from './aws.js';

const HOME = os.homedir();
const SOURCE_KUBECONFIG = () => process.env.SKILLS_LAB_KUBECONFIG || path.join(HOME, '.kube', 'config');
const SOURCE_AWS = path.join(HOME, '.aws');
const SOURCE_DOCTL = path.join(HOME, '.config', 'doctl');
const BROKER_PROFILE = 'skills-lab-broker';

// Private writable home inside the container: copies of the read-only mounts, so `aws` / `doctl`
// can write their caches. Lives only in the container filesystem (removed with the container).
let adminHome = null;
function prepareAdminHome() {
  if (!adminHome) adminHome = fs.mkdtempSync(path.join(os.tmpdir(), 'skills-lab-admin-'));
  fs.chmodSync(adminHome, 0o700);
  for (const [src, rel] of [[SOURCE_AWS, '.aws'], [SOURCE_DOCTL, path.join('.config', 'doctl')]]) {
    const dest = path.join(adminHome, rel);
    fs.rmSync(dest, { recursive: true, force: true });
    if (fs.existsSync(src)) {
      fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
      fs.cpSync(src, dest, { recursive: true, dereference: true });
    }
  }
  return adminHome;
}

// Full Mac paths in exec plugins (e.g. /opt/homebrew/bin/aws) -> bare names that exist in the image.
export function rewriteExecCommands(doc) {
  for (const u of doc?.users || []) {
    const ex = u?.user?.exec;
    if (ex?.command && ex.command.includes('/')) ex.command = path.basename(ex.command);
  }
  return doc;
}

function loadAdmin() {
  const home = prepareAdminHome();
  let doc = { contexts: [], clusters: [], users: [] };
  try { doc = YAML.parse(fs.readFileSync(SOURCE_KUBECONFIG(), 'utf8')) || doc; } catch { /* no kubeconfig */ }
  rewriteExecCommands(doc);
  const kubeconfig = path.join(home, 'kubeconfig');
  fs.writeFileSync(kubeconfig, YAML.stringify(doc), { mode: 0o600 });
  const env = {
    ...process.env, HOME: home, KUBECONFIG: kubeconfig,
    AWS_CLI_AUTO_PROMPT: 'off', AWS_PAGER: '', AWS_CONFIG_FILE: path.join(home, '.aws', 'config'),
    AWS_SHARED_CREDENTIALS_FILE: path.join(home, '.aws', 'credentials'),
  };
  delete env.AWS_PROFILE;
  return { doc, kubeconfig, env };
}

function contextsOf(doc) {
  const clusters = Object.fromEntries((doc.clusters || []).map((c) => [c.name, c.cluster || {}]));
  return (doc.contexts || []).map((c) => ({
    name: c.name, clusterName: c.context?.cluster, user: c.context?.user, server: clusters[c.context?.cluster]?.server || '',
  }));
}

const kubectl = (admin, context, args, opts = {}) =>
  run('kubectl', ['--kubeconfig', admin.kubeconfig, '--context', context, ...args], { env: admin.env, timeoutMs: 60e3, ...opts });

async function probe(admin, context) {
  const r = await kubectl(admin, context, ['get', '--raw', '/version', '--request-timeout=5s'], { timeoutMs: 8e3 });
  if (r.code !== 0) return { reachable: false, version: null };
  try { return { reachable: true, version: JSON.parse(r.stdout).gitVersion }; } catch { return { reachable: true, version: null }; }
}

// pick(platform): current-context if it matches and is reachable, else first reachable of that platform.
export async function pick(platform) {
  const admin = loadAdmin();
  const choice = await pickFrom(platform, contextsOf(admin.doc), admin.doc['current-context'], (c) => probe(admin, c));
  return choice ? { context: choice.name, reachable: true, version: choice.version, server: choice.server } : null;
}

export async function podIdentityAgentInstalled(context) {
  const admin = loadAdmin();
  const r = await kubectl(admin, context, ['get', 'daemonset', 'eks-pod-identity-agent', '-n', 'kube-system', '-o', 'name', '--request-timeout=5s'], { timeoutMs: 10e3 });
  return r.code === 0;
}

export function brokerProfileExists() {
  try {
    return new RegExp(`^\\[profile ${BROKER_PROFILE}\\]`, 'm').test(fs.readFileSync(path.join(SOURCE_AWS, 'config'), 'utf8'));
  } catch { return false; }
}

// ---------- namespace labs ----------

export function labTemplates(labId, expiresAtEpoch) {
  const ns = `lab-${labId}`;
  const docs = [
    { apiVersion: 'v1', kind: 'Namespace', metadata: { name: ns, labels: { 'skills-lab': 'true', 'skills-lab/lab-id': labId, 'skills-lab/expires-at': String(expiresAtEpoch) } } },
    { apiVersion: 'v1', kind: 'ServiceAccount', metadata: { name: 'lab-runner', namespace: ns } },
    { apiVersion: 'rbac.authorization.k8s.io/v1', kind: 'RoleBinding', metadata: { name: 'lab-runner-admin', namespace: ns },
      roleRef: { apiGroup: 'rbac.authorization.k8s.io', kind: 'ClusterRole', name: 'admin' },
      subjects: [{ kind: 'ServiceAccount', name: 'lab-runner', namespace: ns }] },
    { apiVersion: 'v1', kind: 'ResourceQuota', metadata: { name: 'lab-quota', namespace: ns }, spec: { hard: {
      'requests.cpu': '2', 'requests.memory': '4Gi', 'limits.cpu': '4', 'limits.memory': '8Gi', pods: '20',
      'services.loadbalancers': '1', persistentvolumeclaims: '3', 'requests.storage': '20Gi' } } },
    { apiVersion: 'v1', kind: 'LimitRange', metadata: { name: 'lab-limits', namespace: ns }, spec: { limits: [{ type: 'Container',
      default: { cpu: '500m', memory: '512Mi' }, defaultRequest: { cpu: '100m', memory: '128Mi' } }] } },
  ];
  return docs.map((d) => YAML.stringify(d)).join('---\n');
}

function caDataFor(doc, clusterName) {
  const c = (doc.clusters || []).find((x) => x.name === clusterName)?.cluster || {};
  if (c['certificate-authority-data']) return c['certificate-authority-data'];
  if (c['certificate-authority']) {
    try { return fs.readFileSync(c['certificate-authority']).toString('base64'); } catch { /* not mounted */ }
  }
  return null;
}

export function labKubeconfig({ server, caData, token, namespace }) {
  return YAML.stringify({
    apiVersion: 'v1', kind: 'Config', 'current-context': 'lab',
    clusters: [{ name: 'lab', cluster: { server, ...(caData ? { 'certificate-authority-data': caData } : {}) } }],
    users: [{ name: 'lab-runner', user: { token } }],
    contexts: [{ name: 'lab', context: { cluster: 'lab', user: 'lab-runner', namespace } }],
  });
}

// issue(context, labId): namespace + SA + admin RoleBinding + quota, then a namespace-only token kubeconfig.
export async function issue(context, labId, { expiresAt, ttlText, kubeconfigPath }) {
  const admin = loadAdmin();
  const ns = `lab-${labId}`;
  const ctx = contextsOf(admin.doc).find((c) => c.name === context);
  if (!ctx) throw new Error(`Context ${context} not found`);
  const fail = async (msg) => { await revoke(context, labId, { kubeconfigPath }); throw new Error(msg); };

  const apply = await kubectl(admin, context, ['apply', '-f', '-'], { input: labTemplates(labId, Math.floor(Date.parse(expiresAt) / 1000)) });
  if (apply.code !== 0) await fail(`Could not create the lab namespace: ${apply.stderr.slice(-800)}`);
  const tok = await kubectl(admin, context, ['create', 'token', 'lab-runner', '-n', ns, `--duration=${ttlText}`]);
  if (tok.code !== 0) await fail(`Could not create the lab token: ${tok.stderr.slice(-800)}`);

  fs.mkdirSync(path.dirname(kubeconfigPath), { recursive: true, mode: 0o700 });
  fs.writeFileSync(kubeconfigPath, labKubeconfig({ server: ctx.server, caData: caDataFor(admin.doc, ctx.clusterName), token: tok.stdout.trim(), namespace: ns }), { mode: 0o600 });

  const env = { ...process.env, HOME: os.tmpdir() };
  const canCreate = await run('kubectl', ['--kubeconfig', kubeconfigPath, 'auth', 'can-i', 'create', 'deployments'], { env, timeoutMs: 20e3 });
  const canList = await run('kubectl', ['--kubeconfig', kubeconfigPath, 'auth', 'can-i', 'list', 'namespaces'], { env, timeoutMs: 20e3 });
  if (canCreate.stdout.trim() !== 'yes') await fail(`Lab check failed: lab token cannot create deployments (${(canCreate.stderr || canCreate.stdout).trim().slice(-300)})`);
  if (canList.stdout.trim() !== 'no') await fail('Lab check failed: lab token can list namespaces (must be namespace-only)');
  return { namespace: ns };
}

// revoke: IAM roles + Pod Identity associations, namespace (wait), lab kubeconfig. Best effort, reports problems.
export async function revoke(context, labId, { kubeconfigPath, awsState } = {}) {
  const problems = [];
  if (awsState) problems.push(...(await deleteLabAws(awsState, labId)));
  const admin = loadAdmin();
  const del = await kubectl(admin, context, ['delete', 'namespace', `lab-${labId}`, '--ignore-not-found', '--wait=true', '--timeout=120s'], { timeoutMs: 150e3 });
  if (del.code !== 0) problems.push(`namespace delete: ${del.stderr.trim().slice(-300)}`);
  if (kubeconfigPath) fs.rmSync(kubeconfigPath, { force: true });
  return problems;
}

// reap: expired skills-lab namespaces in every reachable context.
export async function reapNamespaces(now = Date.now()) {
  const admin = loadAdmin();
  const ctxs = contextsOf(admin.doc).filter((c) => !c.name.startsWith('kind-'));
  const deleted = [];
  await Promise.all(ctxs.map(async (c) => {
    if (!(await probe(admin, c.name)).reachable) return;
    const r = await kubectl(admin, c.name, ['get', 'namespaces', '-l', 'skills-lab=true', '-o', 'json']);
    if (r.code !== 0) return;
    for (const ns of JSON.parse(r.stdout).items || []) {
      const exp = Number(ns.metadata?.labels?.['skills-lab/expires-at']) * 1000;
      if (Number.isFinite(exp) && exp <= now) {
        await kubectl(admin, c.name, ['delete', 'namespace', ns.metadata.name, '--wait=false', '--ignore-not-found']);
        deleted.push(`${c.name}/${ns.metadata.name}`);
      }
    }
  }));
  return deleted;
}

// ---------- AWS (EKS Pod Identity) ----------

function awsBroker(admin, args) {
  return run('aws', [...args, '--output', 'json'], { env: { ...admin.env, AWS_PROFILE: BROKER_PROFILE }, timeoutMs: 60e3 });
}

async function eksClusterInfo(admin, context) {
  const ctx = contextsOf(admin.doc).find((c) => c.name === context);
  const fromArn = aws.parseEksArn(ctx?.clusterName) || aws.parseEksArn(context);
  if (fromArn) return fromArn;
  const user = (admin.doc.users || []).find((u) => u.name === ctx?.user)?.user;
  const args = user?.exec?.args || [];
  const argAfter = (...flags) => { const i = args.findIndex((a) => flags.includes(a)); return i >= 0 ? args[i + 1] : null; };
  const name = argAfter('--cluster-name', '-i', '--cluster-id');
  const region = argAfter('--region') || /\.([a-z]{2}(?:-gov)?-[a-z]+-\d)\.eks\.amazonaws\.com/.exec(ctx?.server || '')?.[1];
  if (!name || !region) throw new Error('Could not work out the EKS cluster name/region from the kubeconfig');
  const r = await awsBroker(admin, ['eks', 'describe-cluster', '--name', name, '--region', region]);
  if (r.code !== 0) throw new Error(`eks describe-cluster failed: ${r.stderr.trim().slice(-300)}`);
  return aws.parseEksArn(JSON.parse(r.stdout).cluster.arn);
}

// awsRole: create a bounded IAM role for one ServiceAccount and bind it with EKS Pod Identity.
export async function awsRole({ context, labId, expiresAt, serviceAccount, policyJson, purpose, accountId }) {
  aws.validatePolicy(policyJson);
  const admin = loadAdmin();
  const cluster = await eksClusterInfo(admin, context);
  if (!accountId || cluster.account !== accountId) {
    throw new aws.PolicyError(`Refused: cluster account ${cluster.account} is not the AWS test account`);
  }
  const roleName = aws.roleName(labId, purpose);
  const roleArn = aws.roleArn(cluster.account, roleName);
  const ns = `lab-${labId}`;
  const expEpoch = String(Math.floor(Date.parse(expiresAt) / 1000));
  const steps = [
    ['iam', 'create-role', '--path', aws.ROLE_PATH, '--role-name', roleName, '--max-session-duration', '3600',
      '--assume-role-policy-document', aws.trustPolicy(), '--permissions-boundary', aws.boundaryArn(cluster.account),
      '--tags', `Key=skills-lab,Value=${labId}`, `Key=expires-at,Value=${expEpoch}`,
      `Key=skills-lab-cluster,Value=${cluster.name}`, `Key=skills-lab-region,Value=${cluster.region}`],
    ['iam', 'put-role-policy', '--role-name', roleName, '--policy-name', 'lab-permissions', '--policy-document', policyJson],
  ];
  const commands = [];
  const created = { cluster: cluster.name, region: cluster.region, account: cluster.account, roles: [], associations: [] };
  for (const s of steps) {
    commands.push(aws.cliString(s));
    const r = await awsBroker(admin, s);
    if (r.code !== 0) {
      if (s[1] !== 'create-role') created.roles.push(roleName);
      await deleteLabAws(created, labId);
      throw new Error(`${s[0]} ${s[1]} failed: ${r.stderr.trim().slice(-400)}`);
    }
    if (s[1] === 'create-role') created.roles.push(roleName);
  }
  const sa = await kubectl(admin, context, ['create', 'serviceaccount', serviceAccount, '-n', ns]);
  if (sa.code !== 0 && !/AlreadyExists/.test(sa.stderr)) {
    await deleteLabAws(created, labId);
    throw new Error(`Could not create ServiceAccount: ${sa.stderr.trim().slice(-300)}`);
  }
  commands.push(`kubectl create serviceaccount ${serviceAccount} -n ${ns}`);
  const assoc = ['eks', 'create-pod-identity-association', '--cluster-name', cluster.name, '--region', cluster.region,
    '--namespace', ns, '--service-account', serviceAccount, '--role-arn', roleArn];
  commands.push(aws.cliString(assoc));
  const a = await awsBroker(admin, assoc);
  if (a.code !== 0) {
    await deleteLabAws(created, labId);
    throw new Error(`create-pod-identity-association failed: ${a.stderr.trim().slice(-400)}`);
  }
  created.associations.push(JSON.parse(a.stdout).association.associationId);
  return { roleName, roleArn, serviceAccount, namespace: ns, cluster: cluster.name, region: cluster.region, commands, awsState: created };
}

async function deleteRole(admin, roleName) {
  const problems = [];
  const inl = await awsBroker(admin, ['iam', 'list-role-policies', '--role-name', roleName]);
  if (inl.code !== 0 && /NoSuchEntity/.test(inl.stderr)) return problems;
  for (const p of inl.code === 0 ? JSON.parse(inl.stdout).PolicyNames : []) {
    await awsBroker(admin, ['iam', 'delete-role-policy', '--role-name', roleName, '--policy-name', p]);
  }
  const att = await awsBroker(admin, ['iam', 'list-attached-role-policies', '--role-name', roleName]);
  for (const p of att.code === 0 ? JSON.parse(att.stdout).AttachedPolicies : []) {
    await awsBroker(admin, ['iam', 'detach-role-policy', '--role-name', roleName, '--policy-arn', p.PolicyArn]);
  }
  const d = await awsBroker(admin, ['iam', 'delete-role', '--role-name', roleName]);
  if (d.code !== 0 && !/NoSuchEntity/.test(d.stderr)) problems.push(`delete role ${roleName}: ${d.stderr.trim().slice(-200)}`);
  return problems;
}

async function deleteAssociations(admin, clusterName, region, namespace, knownIds = []) {
  const problems = [];
  const ids = new Set(knownIds);
  const l = await awsBroker(admin, ['eks', 'list-pod-identity-associations', '--cluster-name', clusterName, '--region', region, '--namespace', namespace]);
  if (l.code === 0) for (const a of JSON.parse(l.stdout).associations || []) ids.add(a.associationId);
  for (const id of ids) {
    const d = await awsBroker(admin, ['eks', 'delete-pod-identity-association', '--cluster-name', clusterName, '--region', region, '--association-id', id]);
    if (d.code !== 0 && !/ResourceNotFound/.test(d.stderr)) problems.push(`delete association ${id}: ${d.stderr.trim().slice(-200)}`);
  }
  return problems;
}

export async function deleteLabAws(awsState, labId) {
  if (!brokerProfileExists()) return awsState?.roles?.length ? ['skills-lab-broker profile missing: could not delete IAM roles'] : [];
  const admin = loadAdmin();
  const problems = [];
  if (awsState.cluster) problems.push(...(await deleteAssociations(admin, awsState.cluster, awsState.region, `lab-${labId}`, awsState.associations)));
  for (const r of awsState.roles || []) problems.push(...(await deleteRole(admin, r)));
  return problems;
}

// reap: expired /skills-lab/ roles (and their Pod Identity associations) in the test account.
export async function reapIam(now = Date.now()) {
  if (!brokerProfileExists()) return [];
  const admin = loadAdmin();
  const l = await awsBroker(admin, ['iam', 'list-roles', '--path-prefix', aws.ROLE_PATH]);
  if (l.code !== 0) return [];
  const deleted = [];
  for (const role of JSON.parse(l.stdout).Roles || []) {
    const t = await awsBroker(admin, ['iam', 'list-role-tags', '--role-name', role.RoleName]);
    if (t.code !== 0) continue;
    const tags = Object.fromEntries((JSON.parse(t.stdout).Tags || []).map((x) => [x.Key, x.Value]));
    const exp = Number(tags['expires-at']) * 1000;
    if (!Number.isFinite(exp) || exp > now) continue;
    if (tags['skills-lab-cluster'] && tags['skills-lab-region'] && tags['skills-lab']) {
      await deleteAssociations(admin, tags['skills-lab-cluster'], tags['skills-lab-region'], `lab-${tags['skills-lab']}`);
    }
    await deleteRole(admin, role.RoleName);
    deleted.push(role.RoleName);
  }
  return deleted;
}
