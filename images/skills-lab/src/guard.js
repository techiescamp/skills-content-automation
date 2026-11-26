// Command guard for lab_run. Commands are parsed (no shell) and must pass every rule.

const BLOCKED_FLAGS = new Set([
  '--kubeconfig', '--context', '--cluster', '--user', '--token', '--as', '--as-group', '--as-uid',
  '--server', '-s', '--insecure-skip-tls-verify', '--kube-context', '--kube-token', '--kube-apiserver',
  '--kube-as-user', '--kube-as-group', '--kube-ca-file', '--kube-insecure-skip-tls-verify',
]);
const KUBECTL_BLOCKED = new Set(['config', 'proxy', 'port-forward', 'plugin', 'krew']);
// Global flags that take a value as the next word (so the value is not the subcommand).
const VALUE_FLAGS = new Set(['-n', '--namespace', '-v', '--v', '--request-timeout', '-o', '--output', '-l', '--selector']);

export class GuardError extends Error {}

// Split like a shell would for plain words and quotes, but with NO expansion of any kind.
export function tokenize(command) {
  const out = [];
  let cur = '';
  let quote = null;
  let started = false;
  for (const ch of command) {
    if (quote) {
      if (ch === quote) quote = null; else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch; started = true;
    } else if (/\s/.test(ch)) {
      if (started) { out.push(cur); cur = ''; started = false; }
    } else {
      cur += ch; started = true;
    }
  }
  if (quote) throw new GuardError('Unclosed quote');
  if (started) out.push(cur);
  return out;
}

export function check(command) {
  if (typeof command !== 'string' || !command.trim()) throw new GuardError('Empty command');
  if (/[\n\r\0]/.test(command)) throw new GuardError('Newlines are not allowed');
  if (/[|;&]/.test(command)) throw new GuardError('Pipes, ";" and "&" / "&&" are not allowed');
  if (/\$\(|\$\{|`/.test(command)) throw new GuardError('Command substitution is not allowed');
  if (/[<>]/.test(command)) throw new GuardError('Redirects are not allowed');

  const argv = tokenize(command);
  const tool = argv[0];
  if (tool !== 'kubectl' && tool !== 'helm') throw new GuardError('Only kubectl and helm commands are allowed');

  for (const a of argv.slice(1)) {
    const flag = a.startsWith('-') ? a.split('=')[0] : null;
    if (flag && BLOCKED_FLAGS.has(flag)) throw new GuardError(`Flag ${flag} is not allowed`);
    if (/^-s.+/.test(a) && !a.startsWith('--')) throw new GuardError('Flag -s is not allowed');
  }

  const positional = [];
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('-')) { if (VALUE_FLAGS.has(a)) i++; continue; }
    positional.push(a);
  }
  const sub = positional[0];

  if (tool === 'kubectl') {
    if (KUBECTL_BLOCKED.has(sub)) throw new GuardError(`kubectl ${sub} is not allowed`);
    if (sub === 'cp') {
      const dest = positional[positional.length - 1] || '';
      if (!dest.includes(':')) throw new GuardError('kubectl cp to the local machine is not allowed');
    }
    if (sub === 'exec' || sub === 'run' || sub === 'attach' || sub === 'debug') {
      const dash = argv.indexOf('--');
      const opts = dash === -1 ? argv : argv.slice(0, dash);
      for (const a of opts) {
        if (a === '--tty' || a === '--stdin' || a.startsWith('--tty=') || a.startsWith('--stdin=')) throw new GuardError('Interactive -i/-t is not allowed');
        if (/^-[a-zA-Z]+$/.test(a) && /[it]/.test(a)) throw new GuardError('Interactive -i/-t is not allowed');
      }
    }
  } else {
    if (sub === 'plugin') throw new GuardError('helm plugin is not allowed');
    if (sub === 'registry' && positional[1] === 'login') throw new GuardError('helm registry login is not allowed');
  }
  return argv;
}
