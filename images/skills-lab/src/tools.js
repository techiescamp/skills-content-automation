import { z } from 'zod';
import { check as guardCheck, GuardError } from './guard.js';
import { PolicyError } from './aws.js';

const P = 'Skills Content Lab only.';
const labId = z.string().regex(/^[a-z0-9]{6}$/, 'lab_id is 6 lowercase letters/digits');

export const schemas = {
  lab_targets: z.object({}).strict(),
  lab_start: z.object({ target: z.enum(['kind', 'eks', 'doks']), purpose: z.string().min(1).max(200) }).strict(),
  lab_status: z.object({ lab_id: labId }).strict(),
  lab_apply: z.object({ lab_id: labId, manifest_yaml: z.string().min(1).refine((s) => Buffer.byteLength(s) <= 200 * 1024, 'manifest_yaml must be 200 KB or less') }).strict(),
  lab_run: z.object({ lab_id: labId, command: z.string().min(1).max(4000) }).strict(),
  aws_role: z.object({
    lab_id: labId,
    service_account: z.string().regex(/^[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$/, 'service_account must be a DNS-1123 name'),
    permissions_policy_json: z.string().min(2).max(10000),
    purpose: z.string().min(1).max(40),
  }).strict(),
  lab_transcript: z.object({ lab_id: labId }).strict(),
  lab_finish: z.object({ lab_id: labId }).strict(),
};

const descriptions = {
  lab_targets: `${P} Show which lab targets are available (kind, and the EKS/DOKS cluster that would be used), whether AWS roles are available, and active labs. Call this first.`,
  lab_start: `${P} Start a throwaway lab. kind: a new local kind cluster (poll lab_status until ready). eks/doks: a new namespace-only lab on the user's existing cluster. Returns lab_id.`,
  lab_status: `${P} Lab state: creating, ready, failed, expired or finished.`,
  lab_apply: `${P} kubectl apply a YAML manifest (up to 200 KB) in the lab. Recorded in the transcript.`,
  lab_run: `${P} Run one kubectl or helm command in the lab (no shell, no pipes, no --kubeconfig/--context, no port-forward, no -i/-t). Returns stdout, stderr, exit code. Recorded.`,
  aws_role: `${P} EKS labs only: create an IAM role (bounded, test account only) for a ServiceAccount via EKS Pod Identity. Policy must be Allow-only with no iam/sts actions. If not available, mark the step RUN BY HAND.`,
  lab_transcript: `${P} All recorded lab steps in order (secrets redacted).`,
  lab_finish: `${P} Delete the lab (kind cluster, or namespace + IAM roles). Always call this at the end.`,
};

export function toolList() {
  return Object.entries(schemas).map(([name, schema]) => {
    const inputSchema = z.toJSONSchema(schema, { io: 'input' });
    delete inputSchema.$schema;
    return { name, description: descriptions[name], inputSchema };
  });
}

const ok = (data) => ({ content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }] });
export const errorResult = (text) => ({ content: [{ type: 'text', text }], isError: true });

export function createHandlers({ config, state, transcript, runner, broker, kind, reaper }) {
  const creating = new Map(); // labId -> promise (kind create in the background)

  function usableLab(id) {
    const lab = state.get(id);
    if (!lab) throw new UserError(`No lab ${id}`);
    if (state.isExpired(lab) && lab.status !== 'finished') { state.update(id, { status: 'expired' }); throw new UserError(`Lab ${id} has expired. Call lab_finish and start a new lab.`); }
    if (lab.status === 'creating') throw new UserError(`Lab ${id} is still creating. Poll lab_status.`);
    if (lab.status !== 'ready') throw new UserError(`Lab ${id} is ${lab.status}.`);
    return lab;
  }

  async function refreshKind(lab) {
    if (lab.target !== 'kind' || lab.status !== 'creating' || creating.has(lab.id)) return state.get(lab.id);
    // Server restarted while creating: see whether the cluster made it.
    try {
      if ((await kind.list()).includes(`lab-${lab.id}`)) {
        await writeKindKubeconfig(lab.id);
        return state.update(lab.id, { status: 'ready' });
      }
    } catch { /* fall through */ }
    return state.update(lab.id, { status: 'failed', error: 'kind cluster creation was interrupted' });
  }

  async function writeKindKubeconfig(id) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(state.kubeconfigPath(id), await kind.internalKubeconfig(`lab-${id}`), { mode: 0o600 });
  }

  return {
    async lab_targets() {
      const reaped = await reaper.reap();
      const dockerVersion = await kind.dockerReady();
      const [eks, doks] = await Promise.all([broker.pick('eks'), broker.pick('doks')]);
      if (eks) eks.pod_identity_agent_installed = await broker.podIdentityAgentInstalled(eks.context);
      const fmt = (p) => (p ? { context: p.context, reachable: true, kubernetes_version: p.version, ...(p.pod_identity_agent_installed !== undefined ? { pod_identity_agent_installed: p.pod_identity_agent_installed } : {}) } : 'none available');
      return ok({
        kind: dockerVersion ? { status: 'ready', docker: dockerVersion, node_image: config.kindNodeImage } : 'none available (Docker not reachable)',
        eks: fmt(eks),
        doks: fmt(doks),
        aws_roles: broker.brokerProfileExists() ? 'available (skills-lab-broker profile found)' : 'not available on this laptop (no skills-lab-broker profile): mark IAM steps RUN BY HAND',
        active_labs: state.active().map((l) => ({ lab_id: l.id, target: l.target, context: l.context, status: l.status, expires_at: l.expires_at })),
        max_labs: config.maxLabs,
        reaped,
      });
    },

    async lab_start({ target, purpose }) {
      await reaper.reap();
      if (state.active().length >= config.maxLabs) throw new UserError(`MAX_LABS (${config.maxLabs}) reached. Finish a lab first.`);
      const id = state.newId();
      const now = Date.now();
      const expires_at = new Date(now + config.ttlMs).toISOString();
      if (target === 'kind') {
        if (!(await kind.dockerReady())) throw new UserError('kind not available: Docker is not reachable.');
        const lab = state.save({ id, target, context: `kind-lab-${id}`, purpose, status: 'creating', created_at: new Date(now).toISOString(), expires_at, kubernetes_version: kind.nodeVersion(config.kindNodeImage) });
        transcript.record(id, { type: 'start', target, purpose, context: lab.context });
        const p = (async () => {
          try {
            await kind.connectSelfToKindNetwork();
            await kind.create(`lab-${id}`, config.kindNodeImage);
            await kind.connectSelfToKindNetwork();
            await writeKindKubeconfig(id);
            state.update(id, { status: 'ready' });
            transcript.record(id, { type: 'ready', kubernetes_version: lab.kubernetes_version });
          } catch (e) {
            state.update(id, { status: 'failed', error: e.message.slice(-1500) });
            transcript.record(id, { type: 'failed', error: e.message.slice(-1500) });
          } finally { creating.delete(id); }
        })();
        creating.set(id, p);
        return ok({ lab_id: id, target, context: lab.context, kubernetes_version: lab.kubernetes_version, expires_at, status: 'creating', next: 'Poll lab_status until ready (about 1-3 minutes).' });
      }
      const picked = await broker.pick(target);
      if (!picked) throw new UserError(`No reachable ${target.toUpperCase()} cluster in the kubeconfig. Create one and set your kubectl context, then try again.`);
      state.save({ id, target, context: picked.context, purpose, status: 'creating', created_at: new Date(now).toISOString(), expires_at, kubernetes_version: picked.version });
      try {
        await broker.issue(picked.context, id, { expiresAt: expires_at, ttlText: config.ttlText, kubeconfigPath: state.kubeconfigPath(id) });
      } catch (e) {
        state.update(id, { status: 'failed', error: e.message });
        transcript.record(id, { type: 'failed', error: e.message });
        throw new UserError(e.message);
      }
      state.update(id, { status: 'ready' });
      transcript.record(id, { type: 'start', target, purpose, context: picked.context, namespace: `lab-${id}`, kubernetes_version: picked.version });
      return ok({ lab_id: id, target, context: picked.context, namespace: `lab-${id}`, kubernetes_version: picked.version, expires_at, status: 'ready' });
    },

    async lab_status({ lab_id }) {
      let lab = state.get(lab_id);
      if (!lab) throw new UserError(`No lab ${lab_id}`);
      lab = await refreshKind(lab);
      let status = lab.status;
      if (['creating', 'ready'].includes(status) && state.isExpired(lab)) status = state.update(lab_id, { status: 'expired' }).status;
      return ok({ lab_id, target: lab.target, context: lab.context, status, kubernetes_version: lab.kubernetes_version, expires_at: lab.expires_at, ...(lab.error ? { error: lab.error } : {}) });
    },

    async lab_apply({ lab_id, manifest_yaml }) {
      const lab = usableLab(lab_id);
      const res = await runner.inLab(lab, ['kubectl', 'apply', '-f', '@MANIFEST@'], { manifest: manifest_yaml });
      transcript.record(lab_id, { type: 'apply', manifest: manifest_yaml, ...res });
      return res.exit_code === 0 ? ok(res) : { ...ok(res), isError: true };
    },

    async lab_run({ lab_id, command }) {
      const lab = usableLab(lab_id);
      let argv;
      try { argv = guardCheck(command); } catch (e) {
        if (!(e instanceof GuardError)) throw e;
        transcript.record(lab_id, { type: 'refused', command, reason: e.message });
        throw new UserError(`Refused: ${e.message}`);
      }
      const res = await runner.inLab(lab, argv);
      transcript.record(lab_id, { type: 'run', ...res });
      return res.exit_code === 0 ? ok(res) : { ...ok(res), isError: true };
    },

    async aws_role({ lab_id, service_account, permissions_policy_json, purpose }) {
      const lab = usableLab(lab_id);
      if (lab.target !== 'eks') throw new UserError('aws_role is for EKS labs only.');
      if (!broker.brokerProfileExists()) {
        transcript.record(lab_id, { type: 'aws_role', service_account, result: 'not available on this laptop' });
        return ok('AWS roles are not available on this laptop (no skills-lab-broker profile). Mark this step RUN BY HAND with the exact aws CLI commands.');
      }
      try {
        const r = await broker.awsRole({ context: lab.context, labId: lab_id, expiresAt: lab.expires_at, serviceAccount: service_account,
          policyJson: permissions_policy_json, purpose, accountId: config.awsTestAccountId });
        const awsState = lab.iam || { cluster: r.awsState.cluster, region: r.awsState.region, account: r.awsState.account, roles: [], associations: [] };
        awsState.roles.push(...r.awsState.roles);
        awsState.associations.push(...r.awsState.associations);
        state.update(lab_id, { iam: awsState });
        transcript.record(lab_id, { type: 'aws_role', service_account, purpose, policy: permissions_policy_json, role_arn: r.roleArn, equivalent_commands: r.commands });
        const { awsState: _drop, ...out } = r;
        return ok(out);
      } catch (e) {
        transcript.record(lab_id, { type: 'aws_role', service_account, purpose, refused: e.message });
        throw new UserError(e instanceof PolicyError ? `Refused: ${e.message}` : e.message);
      }
    },

    async lab_transcript({ lab_id }) {
      const lab = state.get(lab_id);
      if (!lab) throw new UserError(`No lab ${lab_id}`);
      return ok({ lab_id, target: lab.target, context: lab.context, kubernetes_version: lab.kubernetes_version, steps: transcript.read(lab_id) });
    },

    async lab_finish({ lab_id }) {
      const lab = state.get(lab_id);
      if (!lab) return ok({ lab_id, finished: true, note: 'No such lab (nothing to clean up).' });
      const problems = [];
      try {
        if (creating.has(lab_id)) await creating.get(lab_id).catch(() => {});
        if (lab.target === 'kind') {
          if (!(await kind.remove(`lab-${lab_id}`))) problems.push('kind delete reported an error');
          const { rmSync } = await import('node:fs');
          rmSync(state.kubeconfigPath(lab_id), { force: true });
        } else {
          problems.push(...(await broker.revoke(lab.context, lab_id, { kubeconfigPath: state.kubeconfigPath(lab_id), awsState: lab.iam })));
        }
      } catch (e) { problems.push(e.message); }
      state.update(lab_id, { status: 'finished', finished_at: new Date().toISOString() });
      transcript.record(lab_id, { type: 'finish', problems });
      return ok({ lab_id, finished: true, ...(problems.length ? { warnings: problems } : {}) });
    },
  };
}

export class UserError extends Error {}

export async function callTool(handlers, name, args) {
  const schema = schemas[name];
  if (!schema) return errorResult(`Unknown tool: ${name}`);
  const parsed = schema.safeParse(args ?? {});
  if (!parsed.success) return errorResult(`Invalid input: ${parsed.error.issues.map((i) => `${i.path.join('.') || '(input)'}: ${i.message}`).join('; ')}`);
  try {
    return await handlers[name](parsed.data);
  } catch (e) {
    if (e instanceof UserError) return errorResult(e.message);
    throw e;
  }
}
