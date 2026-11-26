import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { readFileSync } from 'node:fs';
import { loadConfig } from './config.js';
import * as ghost from './ghost.js';
import { toolList, createHandlers, callTool, errorResult } from './tools.js';

const pkgVersion = process.env.IMAGE_VERSION || JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version;
const config = loadConfig();
const handlers = createHandlers(ghost, config);

// One line per call: time, tool, ok/error. Never content, never key.
const log = (tool, outcome) => process.stderr.write(`${new Date().toISOString()} ${tool} ${outcome}\n`);

const server = new Server({ name: 'skills-ghost-drafts', version: pkgVersion }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: toolList() }));
server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args } = req.params;
  try {
    const result = await callTool(handlers, config, name, args);
    log(name, result.isError ? 'error' : 'ok');
    return result;
  } catch (err) {
    log(name, 'error');
    const msg = err?.context || err?.message || 'Ghost request failed';
    return errorResult(`Ghost error: ${String(msg).slice(0, 500)}`);
  }
});

await server.connect(new StdioServerTransport());
process.stderr.write(`${new Date().toISOString()} skills-ghost-drafts ${pkgVersion} ready (key ${config.adminKey ? 'set' : 'missing'})\n`);
