// Choose which kubeconfig context a platform's lab uses. Never chosen by Claude.
// The kubeconfig itself is read only by broker.js; this file has the selection logic.

export function platformOf(contextName, serverUrl) {
  let host = '';
  try { host = new URL(serverUrl).hostname; } catch { /* ignore */ }
  if (host.endsWith('.k8s.ondigitalocean.com')) return 'doks';
  if (host.includes('.eks.amazonaws.com')) return 'eks';
  if (contextName.startsWith('kind-')) return 'kind-existing';
  return 'other';
}

// contexts: [{ name, server }], current: string, probe: async (name) => ({ reachable, version })
export async function pickFrom(platform, contexts, current, probe) {
  const matching = contexts.filter((c) => platformOf(c.name, c.server) === platform);
  const ordered = [
    ...matching.filter((c) => c.name === current),
    ...matching.filter((c) => c.name !== current).sort((a, b) => a.name.localeCompare(b.name)),
  ];
  const results = await Promise.all(ordered.map(async (c) => ({ ...c, ...(await probe(c.name)) })));
  return results.find((r) => r.reachable) || null;
}
