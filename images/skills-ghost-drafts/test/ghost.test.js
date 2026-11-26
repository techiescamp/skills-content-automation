import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { toolList, createHandlers, callTool } from '../src/tools.js';
import * as realGhost from '../src/ghost.js';

const config = { apiUrl: 'https://example.ghost.io', apiVersion: 'v5.0', adminKey: 'aa:bb', keyPageUrl: 'https://example.ghost.io/ghost/#/settings/integrations/x' };

function mockGhost() {
  const calls = [];
  return {
    calls,
    browsePosts: async (_c, o) => { calls.push(['browsePosts', o]); return [{ id: '1', title: 'T', slug: 't', status: 'published', published_at: '2026-01-01', updated_at: '2026-01-02', url: 'u', tags: [{ name: 'k8s' }] }]; },
    readPost: async (_c, d, o) => { calls.push(['readPost', d, o]); return { id: '1', title: 'T', slug: 't', status: 'draft', html: '<p>x</p>', tags: [] }; },
    addDraftPost: async (_c, post) => { calls.push(['addDraftPost', post]); return { id: 'abc', title: post.title, slug: 's', status: 'draft' }; },
    browseTags: async (_c, o) => { calls.push(['browseTags', o]); return [{ name: 'k8s', slug: 'k8s', id: 'x' }]; },
  };
}
const run = (g, name, args, cfg = config) => callTool(createHandlers(g, cfg), cfg, name, args);
const json = (r) => JSON.parse(r.content[0].text);

test('exactly 4 tools with the exact names and prefix', () => {
  const tools = toolList();
  assert.deepEqual(tools.map((t) => t.name).sort(), ['create_draft_post', 'get_post', 'list_posts', 'list_tags']);
  for (const t of tools) {
    assert.ok(t.description.startsWith('Skills Content Lab only.'));
    assert.equal(t.inputSchema.additionalProperties, false, `${t.name} must reject unknown fields`);
  }
  assert.equal(toolList().find((t) => t.name === 'create_draft_post').inputSchema.properties.status, undefined);
});

test('ghost.js exports only the four allowed functions', () => {
  assert.deepEqual(Object.keys(realGhost).sort(), ['addDraftPost', 'browsePosts', 'browseTags', 'readPost']);
});

test('create_draft_post always sends status draft and converts Markdown', async () => {
  const g = mockGhost();
  const r = await run(g, 'create_draft_post', { title: '[TEST] x', content_markdown: 'Test **draft**.', tags: ['#tested-kind'] });
  assert.ok(!r.isError, r.content[0].text);
  const [, post] = g.calls.find((c) => c[0] === 'addDraftPost');
  assert.match(post.html, /<strong>draft<\/strong>/);
  assert.deepEqual(post.tags, [{ name: '#tested-kind' }]);
  assert.equal(json(r).status, 'draft');
  assert.equal(json(r).edit_url, 'https://example.ghost.io/ghost/#/editor/post/abc');
});

test('addDraftPost forces status draft even if a caller passes another status', async () => {
  const src = readFileSync(new URL('../src/ghost.js', import.meta.url), 'utf8');
  assert.match(src, /\{ \.\.\.post, status: 'draft' \}/);
});

test('extra fields are rejected and nothing is created', async () => {
  const g = mockGhost();
  for (const [name, args] of [
    ['create_draft_post', { title: 't', content_markdown: 'x', status: 'published' }],
    ['list_posts', { foo: 1 }], ['get_post', { id: '1', html: true }], ['list_tags', { status: 'x' }],
  ]) {
    const r = await run(g, name, args);
    assert.ok(r.isError, `${name} should reject`);
    assert.match(r.content[0].text, /Invalid input/);
  }
  assert.equal(g.calls.length, 0);
});

test('both or neither content field is rejected', async () => {
  const g = mockGhost();
  assert.ok((await run(g, 'create_draft_post', { title: 't', content_markdown: 'a', content_html: '<p>a</p>' })).isError);
  assert.ok((await run(g, 'create_draft_post', { title: 't' })).isError);
  assert.ok((await run(g, 'get_post', { id: '1', slug: 's' })).isError);
  assert.ok((await run(g, 'get_post', {})).isError);
  assert.equal(g.calls.length, 0);
});

test('limits and https-only feature image are enforced', async () => {
  const g = mockGhost();
  assert.ok((await run(g, 'list_posts', { limit: 51 })).isError);
  assert.ok((await run(g, 'list_tags', { limit: 0 })).isError);
  assert.ok((await run(g, 'create_draft_post', { title: 'x'.repeat(256), content_html: 'a' })).isError);
  assert.ok((await run(g, 'create_draft_post', { title: 't', content_html: 'a', feature_image: 'http://x/y.png' })).isError);
  assert.ok((await run(g, 'create_draft_post', { title: 't', content_html: 'a', custom_excerpt: 'x'.repeat(301) })).isError);
});

test('list_posts builds the filter and returns the documented fields', async () => {
  const g = mockGhost();
  const r = await run(g, 'list_posts', { status: 'draft', search: "pod's probes" });
  assert.equal(g.calls[0][1].filter, "status:draft+title:~'pod\\'s probes'");
  assert.equal(g.calls[0][1].limit, 15);
  assert.deepEqual(Object.keys(json(r)[0]).sort(), ['id', 'published_at', 'slug', 'status', 'tags', 'title', 'updated_at', 'url']);
});

test('missing key: every tool returns the key page link', async () => {
  const g = mockGhost();
  const r = await run(g, 'list_tags', {}, { ...config, adminKey: null });
  assert.ok(r.isError);
  assert.equal(r.content[0].text, `Ghost key missing. Get it here: ${config.keyPageUrl}`);
});

test('safety grep: no edit/delete/destroy or other admin areas in src', () => {
  const dir = new URL('../src/', import.meta.url);
  const banned = ['.edit(', '.delete(', '.destroy(', 'members.', 'users.', 'newsletters.', 'webhooks.'];
  for (const f of readdirSync(dir)) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const b of banned) assert.ok(!src.includes(b), `${f} contains forbidden "${b}"`);
  }
});
