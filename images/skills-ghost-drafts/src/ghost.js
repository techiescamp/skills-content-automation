// The ONLY Ghost Admin API calls this server can make.
// browse/read posts, add a post (forced to draft by tools.js), browse tags. Nothing else.
import GhostAdminAPI from '@tryghost/admin-api';

let client = null;
function api(config) {
  if (!client) client = new GhostAdminAPI({ url: config.apiUrl, key: config.adminKey, version: config.apiVersion });
  return client;
}

export function browsePosts(config, options) {
  return api(config).posts.browse(options);
}

export function readPost(config, data, options) {
  return api(config).posts.read(data, options);
}

export function addDraftPost(config, post) {
  return api(config).posts.add({ ...post, status: 'draft' }, { source: 'html' });
}

export function browseTags(config, options) {
  return api(config).tags.browse(options);
}
