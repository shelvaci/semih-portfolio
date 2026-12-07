import assert from "node:assert/strict";
import test from "node:test";
import { createBlogHandlers } from "../lib/blog/handlers.mjs";
import deployedAdmin from "../netlify/functions/blog-admin.mjs";

const origin = "https://portfolio.example";
const owner = { id: "owner-id", email: "owner@example.org" };
const visitor = { id: "visitor-id", email: "visitor@example.org" };
const production = { deploy: { context: "production", published: true } };
const preview = { deploy: { context: "deploy-preview", published: false } };
const samplePost = {
  title: "Örnek Yazı",
  summary: "Kısa açıklama",
  category: "uygulama-notlari",
  format: "konu-ozeti",
  language: "tr",
  contentHtml: '<h1>İlk bölüm</h1><p class="preserve-text"><strong>Metin</strong> ' +
    '<a href="https://example.org">bağlantı</a><a href="tel:123">not</a></p>' +
    '<script type="application/json">test marker</script>',
};

function harness(user = owner) {
  const entries = new Map();
  let writes = 0;
  let activeUser = user;
  let configuredOwner = owner.id;
  let time = new Date("2026-11-05T22:15:00.000Z");
  const store = {
    async list({ prefix }) {
      return { blobs: [...entries.keys()].filter((key) => key.startsWith(prefix)).map((key) => ({ key })) };
    },
    async getMetadata(key) {
      const entry = entries.get(key);
      return entry ? { metadata: structuredClone(entry.metadata), etag: entry.etag } : null;
    },
    async getWithMetadata(key) {
      return entries.has(key) ? structuredClone(entries.get(key)) : null;
    },
    async setJSON(key, data, { metadata, onlyIfNew, onlyIfMatch }) {
      if ((onlyIfNew && entries.has(key)) || (onlyIfMatch && entries.get(key)?.etag !== onlyIfMatch)) {
        return { modified: false };
      }
      const etag = "version-" + ++writes;
      entries.set(key, { data: structuredClone(data), metadata: structuredClone(metadata), etag });
      return { modified: true, etag };
    },
  };
  const handlers = createBlogHandlers({
    identity: {
      getUser: async () => activeUser,
      login: async (email) => {
        activeUser = email === owner.email ? owner : visitor;
        return activeUser;
      },
      logout: async () => { activeUser = null; },
    },
    openStore: () => store,
    getAdminUserId: () => configuredOwner,
    canWrite: (context) => context?.deploy?.context === "production" && context.deploy.published === true,
    now: () => time,
  });
  return {
    ...handlers,
    writes: () => writes,
    disableOwner: () => { configuredOwner = ""; },
    setTime: (value) => { time = new Date(value); },
  };
}

function read(handler, route, context = production) {
  return handler(new Request(origin + "/api/blog/" + route), context);
}

function send(handler, route, body, context = production, requestOrigin = origin) {
  return handler(new Request(origin + "/api/blog/" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: requestOrigin },
    body: JSON.stringify(body),
  }), context);
}

test("anonymous sessions, other Identity users and missing owner config cannot publish", async () => {
  for (const [user, status] of [[null, 401], [visitor, 403]]) {
    const api = harness(user);
    const response = await send(api.admin, "admin", { action: "publish", post: samplePost });
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(api.writes(), 0);
  }
  const api = harness();
  api.disableOwner();
  assert.equal((await read(api.auth, "auth")).status, 503);
  assert.equal((await send(api.admin, "admin", { action: "publish", post: samplePost })).status, 503);
  assert.equal(api.writes(), 0);
  assert.equal((await send(deployedAdmin, "admin", { action: "publish", post: samplePost }, preview)).ok, false);
});

test("login endpoints and article writes require a same-origin browser request", async () => {
  const api = harness(null);
  const credentials = { action: "login", email: owner.email, password: "example-test-password" };
  assert.equal((await send(api.auth, "auth", credentials, production, "https://other.example")).status, 403);
  assert.equal((await read(api.auth, "auth")).status, 401);
  assert.equal((await send(api.auth, "auth", { ...credentials, email: visitor.email })).status, 403);
  assert.equal((await read(api.auth, "auth")).status, 401);
  assert.deepEqual(await (await send(api.auth, "auth", credentials)).json(), { user: { email: owner.email } });
  assert.equal((await send(api.admin, "admin", { action: "publish", post: samplePost }, production, "")).status, 403);
  assert.equal(api.writes(), 0);
  assert.equal((await send(api.posts, "posts", { post: samplePost })).status, 405);
});

test("format validation and HTML sanitization apply to previews without a storage write", async () => {
  const api = harness();
  const response = await send(api.admin, "admin", { action: "preview", post: samplePost }, preview);
  assert.equal(response.status, 200);
  const { post } = await response.json();
  assert.equal(post.date, "2026-11-06");
  assert.match(post.contentHtml, /<h2>İlk bölüm<\/h2>/);
  assert.match(post.contentHtml, /<strong>Metin<\/strong>/);
  assert.match(post.contentHtml, /<a href="https:\/\/example.org">bağlantı<\/a>/);
  assert.doesNotMatch(post.contentHtml, /script|class=|tel:123|test marker/);
  const wrongFormat = { ...samplePost, category: "sohbet" };
  assert.equal((await send(api.admin, "admin", { action: "preview", post: wrongFormat })).status, 400);
  assert.equal((await send(api.admin, "admin", { action: "preview", post: { ...samplePost, contentHtml: "<p>&nbsp;</p>" } })).status, 400);
  assert.deepEqual(await (await read(api.posts, "posts")).json(), { posts: [] });
  assert.equal(api.writes(), 0);
});

test("only the active production deploy can publish, and the public list excludes article bodies", async () => {
  const api = harness();
  const publish = { action: "publish", post: samplePost };
  const oldProduction = { deploy: { context: "production", published: false } };
  assert.equal((await send(api.admin, "admin", publish, preview)).status, 403);
  assert.equal((await send(api.admin, "admin", publish, oldProduction)).status, 403);
  assert.equal(api.writes(), 0);
  const response = await send(api.admin, "admin", publish);
  assert.equal(response.status, 201);
  const { post } = await response.json();
  assert.equal(post.slug, "ornek-yazi");
  assert.equal(post.version, "version-1");
  const { posts: listing } = await (await read(api.posts, "posts")).json();
  assert.equal(listing.length, 1);
  assert.equal(listing[0].date, "2026-11-06");
  assert.equal(listing[0].contentHtml, undefined);
  assert.equal(listing[0].version, undefined);
  const { post: article } = await (await read(api.posts, "posts?slug=ornek-yazi")).json();
  assert.equal(article.contentHtml, post.contentHtml);
  assert.equal(article.version, undefined);
  assert.equal((await send(api.admin, "admin", publish)).status, 409);
  assert.equal(api.writes(), 1);

  api.setTime("2026-11-06T11:00:00.000Z");
  const second = await send(api.admin, "admin", { action: "publish", post: { ...samplePost, title: "İkinci Yazı" } });
  assert.equal(second.status, 201);
  const { posts: ordered } = await (await read(api.posts, "posts")).json();
  assert.deepEqual(ordered.map((article) => article.slug), ["ikinci-yazi", "ornek-yazi"]);
});

test("updating keeps the original URL and rejects a stale author version", async () => {
  const api = harness();
  const creation = await send(api.admin, "admin", { action: "publish", post: samplePost });
  const { post: created } = await creation.json();
  const update = {
    action: "update",
    slug: created.slug,
    version: created.version,
    post: { ...samplePost, title: "Yeni Başlık" },
  };
  assert.equal((await send(api.admin, "admin", update, preview)).status, 403);
  const changed = await send(api.admin, "admin", update);
  assert.equal(changed.status, 200);
  const { post } = await changed.json();
  assert.equal(post.version, "version-2");
  assert.equal(post.slug, created.slug);
  assert.equal(post.date, created.date);
  assert.equal((await send(api.admin, "admin", update)).status, 409);
  assert.equal(api.writes(), 2);
});
