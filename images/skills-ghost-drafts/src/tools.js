import { z } from 'zod';
import { marked } from 'marked';

const PREFIX = 'Skills Content Lab only.';

const exactlyOne = (a, b) => (v) => (v[a] === undefined) !== (v[b] === undefined);

export const schemas = {
  list_posts: z.object({
    limit: z.number().int().min(1).max(50).default(15),
    status: z.enum(['all', 'draft', 'published', 'scheduled']).default('all'),
    search: z.string().min(1).max(200).optional().describe('Text to find in post titles'),
  }).strict(),
  get_post: z.object({
    id: z.string().min(1).max(64).optional(),
    slug: z.string().min(1).max(191).optional(),
  }).strict().refine(exactlyOne('id', 'slug'), { message: 'Give exactly one of id or slug' }),
  list_tags: z.object({
    limit: z.number().int().min(1).max(100).default(50),
  }).strict(),
  create_draft_post: z.object({
    title: z.string().min(1).max(255),
    content_markdown: z.string().min(1).optional(),
    content_html: z.string().min(1).optional(),
    tags: z.array(z.string().min(1).max(191)).max(20).optional(),
    custom_excerpt: z.string().max(300).optional(),
    meta_title: z.string().max(300).optional(),
    meta_description: z.string().max(500).optional(),
    feature_image: z.string().url().startsWith('https://').optional(),
    slug: z.string().min(1).max(191).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  }).strict().refine(exactlyOne('content_markdown', 'content_html'), {
    message: 'Give exactly one of content_markdown or content_html',
  }),
};

const descriptions = {
  list_posts: `${PREFIX} List DevOpsCube Ghost posts (newest first). Filter by status and title text.`,
  get_post: `${PREFIX} Read one Ghost post by id or slug, including its HTML.`,
  list_tags: `${PREFIX} List existing Ghost tags (name, slug).`,
  create_draft_post: `${PREFIX} Create a NEW Ghost post as a DRAFT. It is never published, scheduled or emailed. Give exactly one of content_markdown or content_html.`,
};

export function toolList() {
  return Object.entries(schemas).map(([name, schema]) => {
    const inputSchema = z.toJSONSchema(schema, { io: 'input' });
    delete inputSchema.$schema;
    return { name, description: descriptions[name], inputSchema };
  });
}

const tagNames = (tags) => (tags || []).map((t) => t.name);
const nqlString = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export function createHandlers(ghost, config) {
  return {
    async list_posts({ limit, status, search }) {
      const filters = [];
      if (status !== 'all') filters.push(`status:${status}`);
      if (search) filters.push(`title:~${nqlString(search)}`);
      const opts = { limit, include: 'tags', order: 'updated_at desc' };
      if (filters.length) opts.filter = filters.join('+');
      const posts = await ghost.browsePosts(config, opts);
      return [...posts].map((p) => ({
        id: p.id, title: p.title, slug: p.slug, status: p.status,
        published_at: p.published_at, updated_at: p.updated_at, url: p.url, tags: tagNames(p.tags),
      }));
    },
    async get_post({ id, slug }) {
      const p = await ghost.readPost(config, id ? { id } : { slug }, { formats: 'html', include: 'tags' });
      return {
        id: p.id, title: p.title, slug: p.slug, status: p.status, custom_excerpt: p.custom_excerpt,
        tags: tagNames(p.tags), url: p.url, html: p.html,
      };
    },
    async list_tags({ limit }) {
      const tags = await ghost.browseTags(config, { limit });
      return [...tags].map((t) => ({ name: t.name, slug: t.slug }));
    },
    async create_draft_post(input) {
      const html = input.content_html ?? (await marked.parse(input.content_markdown));
      const post = { title: input.title, html };
      for (const k of ['custom_excerpt', 'meta_title', 'meta_description', 'feature_image', 'slug']) {
        if (input[k] !== undefined) post[k] = input[k];
      }
      if (input.tags) post.tags = input.tags.map((name) => ({ name }));
      const p = await ghost.addDraftPost(config, post);
      return {
        id: p.id, title: p.title, slug: p.slug, status: p.status,
        edit_url: `${config.apiUrl}/ghost/#/editor/post/${p.id}`,
      };
    },
  };
}

// Validate + run one call. Returns an MCP CallToolResult.
export async function callTool(handlers, config, name, args) {
  const schema = schemas[name];
  if (!schema) return errorResult(`Unknown tool: ${name}`);
  if (!config.adminKey) return errorResult(`Ghost key missing. Get it here: ${config.keyPageUrl}`);
  const parsed = schema.safeParse(args ?? {});
  if (!parsed.success) {
    return errorResult(`Invalid input: ${parsed.error.issues.map((i) => `${i.path.join('.') || '(input)'}: ${i.message}`).join('; ')}`);
  }
  const data = await handlers[name](parsed.data);
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
}

export function errorResult(text) {
  return { content: [{ type: 'text', text }], isError: true };
}
