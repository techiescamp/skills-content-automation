// Lab state on disk: $SKILLS_LAB_STATE/labs/<id>/state.json (shared with the host at the same path).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createState(config) {
  const dir = (id) => path.join(config.labsDir, id);
  const file = (id) => path.join(dir(id), 'state.json');
  const validId = (id) => /^[a-z0-9]{6}$/.test(id);

  return {
    dir,
    newId() {
      let id;
      do id = crypto.randomBytes(4).toString('hex').slice(0, 6).replace(/^[0-9]/, 'l');
      while (fs.existsSync(dir(id)));
      return id;
    },
    save(lab) {
      fs.mkdirSync(dir(lab.id), { recursive: true, mode: 0o700 });
      fs.writeFileSync(file(lab.id), JSON.stringify(lab, null, 2), { mode: 0o600 });
      return lab;
    },
    get(id) {
      if (!validId(id)) return null;
      try { return JSON.parse(fs.readFileSync(file(id), 'utf8')); } catch { return null; }
    },
    update(id, patch) {
      const lab = this.get(id);
      if (!lab) return null;
      return this.save({ ...lab, ...patch });
    },
    all() {
      let ids = [];
      try { ids = fs.readdirSync(config.labsDir); } catch { return []; }
      return ids.filter(validId).map((id) => this.get(id)).filter(Boolean);
    },
    isExpired(lab, now = Date.now()) { return Date.parse(lab.expires_at) <= now; },
    active(now = Date.now()) {
      return this.all().filter((l) => ['creating', 'ready'].includes(l.status) && !this.isExpired(l, now));
    },
    kubeconfigPath: (id) => path.join(dir(id), 'kubeconfig'),
    manifestsDir: (id) => path.join(dir(id), 'manifests'),
  };
}
