// Process runner + lab command runner (sibling throwaway containers via the Docker socket).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Run a program without a shell. Resolves (never rejects) with code/stdout/stderr.
export function run(cmd, args, { env, input, timeoutMs = 60e3, onTimeout } = {}) {
  return new Promise((resolve) => {
    const started = Date.now();
    let stdout = '', stderr = '', timedOut = false;
    let child;
    try {
      child = spawn(cmd, args, { env: env || process.env, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (err) {
      resolve({ code: 127, stdout: '', stderr: String(err.message), durationMs: 0, timedOut: false });
      return;
    }
    const timer = setTimeout(() => { timedOut = true; onTimeout?.(); child.kill('SIGKILL'); }, timeoutMs);
    child.stdout.on('data', (d) => { if (stdout.length < 2e6) stdout += d; });
    child.stderr.on('data', (d) => { if (stderr.length < 2e6) stderr += d; });
    child.on('error', (err) => { stderr += err.message; });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: timedOut ? 124 : (code ?? 1), stdout, stderr, durationMs: Date.now() - started, timedOut });
    });
    child.stdin.on('error', () => {});
    if (input !== undefined) child.stdin.end(input); else child.stdin.end();
  });
}

export function truncate(stdout, stderr, max) {
  const cut = (s, n) => (s.length > n ? s.slice(0, n) + `\n...[truncated ${s.length - n} chars]` : s);
  if (stdout.length + stderr.length <= max) return { stdout, stderr };
  const errMax = Math.min(stderr.length, Math.floor(max / 4));
  return { stdout: cut(stdout, max - errMax), stderr: cut(stderr, errMax) };
}

export function createRunner(config, state) {
  let seq = 0;
  let imageReady = null;
  // Pull the lab image quietly once, so pull progress never lands in command output or transcripts.
  const ensureLabImage = () => {
    if (!imageReady) {
      imageReady = (async () => {
        if ((await run('docker', ['image', 'inspect', config.labImage, '--format', '{{.Id}}'], { timeoutMs: 30e3 })).code === 0) return;
        const r = await run('docker', ['pull', '-q', config.labImage], { timeoutMs: 600e3 });
        if (r.code !== 0) { imageReady = null; throw new Error(`Could not pull ${config.labImage}: ${r.stderr.trim().slice(-300)}`); }
      })();
    }
    return imageReady;
  };
  return {
    // Run argv (kubectl/helm ...) inside alpine/k8s with ONLY the lab kubeconfig mounted.
    async inLab(lab, argv, { manifest } = {}) {
      await ensureLabImage();
      const mdir = state.manifestsDir(lab.id);
      fs.mkdirSync(mdir, { recursive: true, mode: 0o700 });
      let manifestName;
      if (manifest !== undefined) {
        manifestName = `m-${Date.now()}-${++seq}.yaml`;
        fs.writeFileSync(path.join(mdir, manifestName), manifest, { mode: 0o644 });
        argv = argv.map((a) => (a === '@MANIFEST@' ? `/manifests/${manifestName}` : a));
      }
      const name = `lab-${lab.id}-run-${Date.now().toString(36)}${++seq}`;
      const args = [
        'run', '--rm', '-i', '--name', name,
        '--network', lab.target === 'kind' ? 'kind' : 'bridge',
        '--pids-limit', '256', '--memory', '1g',
        '-v', `${state.kubeconfigPath(lab.id)}:/kube/config:ro`,
        '-v', `${mdir}:/manifests:ro`,
        '-e', 'KUBECONFIG=/kube/config',
        '--entrypoint', argv[0],
        config.labImage, ...argv.slice(1),
      ];
      const res = await run('docker', args, {
        timeoutMs: config.commandTimeoutMs + 10e3, // 60 s command limit + container start
        onTimeout: () => run('docker', ['rm', '-f', name], { timeoutMs: 15e3 }),
      });
      const out = truncate(res.stdout, res.stderr, config.maxOutput);
      return { command: argv.join(' '), ...out, exit_code: res.code, duration_ms: res.durationMs, timed_out: res.timedOut };
    },
  };
}
