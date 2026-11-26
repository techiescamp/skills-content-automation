import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { loadConfig } from './config.js';
import { createState } from './state.js';
import { createTranscript } from './transcript.js';
import { createRunner } from './runner.js';
import { createReaper } from './reaper.js';
import * as broker from './broker.js';
import * as kind from './kind.js';
import { toolList, createHandlers, callTool, errorResult } from './tools.js';

const config = loadConfig();
const state = createState(config);
const transcript = createTranscript(state);
const runner = createRunner(config, state);
const reaper = createReaper({ config, state, broker, kind });
const handlers = createHandlers({ config, state, transcript, runner, broker, kind, reaper });

const log = (msg) => process.stderr.write(`${new Date().toISOString()} ${msg}\n`);

const server = new Server({ name: 'skills-lab', version: config.version }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: toolList() }));
server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;
  try {
    const result = await callTool(handlers, name, args);
    log(`${name} ${result.isError ? 'error' : 'ok'}`);
    return result;
  } catch (err) {
    log(`${name} error`);
    return errorResult(`skills-lab error: ${String(err?.message || err).slice(0, 1500)}`);
  }
});

await server.connect(new StdioServerTransport());
log(`skills-lab ${config.version} ready`);

// Background start-up work; never blocks the MCP handshake.
(async () => {
  if (await kind.dockerReady()) {
    const nets = await kind.list();
    if (nets.length) await kind.connectSelfToKindNetwork();
  }
  const r = await reaper.reap();
  log(`start-up reap: ${r.namespaces.length} namespaces, ${r.kind_clusters.length} kind clusters, ${r.iam_roles.length} IAM roles, ${r.kubeconfigs.length} kubeconfigs`);
})().catch((e) => log(`start-up reap failed: ${e.message}`));
