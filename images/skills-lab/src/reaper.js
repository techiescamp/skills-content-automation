// reap(): clean up anything past LAB_TTL. Runs at server start and before each lab_start / lab_targets.
import fs from 'node:fs';

export function createReaper({ config, state, broker, kind }) {
  let inFlight = null;
  async function reapOnce() {
    const now = Date.now();
    const out = { namespaces: [], kind_clusters: [], iam_roles: [], kubeconfigs: [], errors: [] };
    const safe = async (label, fn) => { try { return await fn(); } catch (e) { out.errors.push(`${label}: ${e.message}`); return []; } };

    // Local labs past their TTL: mark expired, remove their kubeconfig (transcripts are kept).
    for (const lab of state.all()) {
      if (['creating', 'ready'].includes(lab.status) && state.isExpired(lab, now)) state.update(lab.id, { status: 'expired' });
      const kc = state.kubeconfigPath(lab.id);
      if ((state.isExpired(lab, now) || ['finished', 'failed'].includes(lab.status)) && fs.existsSync(kc)) {
        fs.rmSync(kc, { force: true });
        out.kubeconfigs.push(lab.id);
      }
    }
    const [ns, kc, iam] = await Promise.all([
      safe('namespaces', () => broker.reapNamespaces(now)),
      safe('kind', async () => {
        const deleted = [];
        for (const name of (await kind.list()).filter((n) => /^lab-[a-z0-9]{6}$/.test(n))) {
          const lab = state.get(name.slice(4));
          const created = await kind.createdAt(name);
          const old = created !== null && now - created > config.ttlMs;
          const done = lab && ['finished', 'expired'].includes(lab.status);
          if (old || done) { if (await kind.remove(name)) deleted.push(name); }
        }
        return deleted;
      }),
      safe('iam', () => broker.reapIam(now)),
    ]);
    Object.assign(out, { namespaces: ns, kind_clusters: kc, iam_roles: iam });
    return out;
  }
  return {
    reap() {
      if (!inFlight) inFlight = reapOnce().finally(() => { inFlight = null; });
      return inFlight;
    },
  };
}
