import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { createBlogHandlers } from "../lib/blog/handlers.mjs";
import deployedAdmin from "../netlify/functions/blog-admin.mjs";

const origin = "https://portfolio.example";
const owner = { id: "owner-id", email: "owner@example.org" };
const visitor = { id: "visitor-id", email: "visitor@example.org" };
const production = { deploy: { context: "production", published: true } };
const preview = { deploy: { context: "deploy-preview", published: false } };
const pngImage = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jXp0AAAAASUVORK5CYII=",
  "base64"
);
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
  let nextWrite = null;
  function save(key, data, { metadata, onlyIfNew, onlyIfMatch }) {
    if (nextWrite) {
      const write = nextWrite;
      nextWrite = null;
      write(key);
    }
    if ((onlyIfNew && entries.has(key)) || (onlyIfMatch && entries.get(key)?.etag !== onlyIfMatch)) {
      return { modified: false };
    }
    writes += 1;
    const payload = data instanceof ArrayBuffer ? Buffer.from(data) : JSON.stringify(data);
    const etag = '"' + createHash("sha256").update(payload).digest("hex") + '"';
    entries.set(key, { data: structuredClone(data), metadata: structuredClone(metadata), etag });
    return { modified: true, etag };
  }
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
      return save(key, data, { metadata, onlyIfNew, onlyIfMatch });
    },
    async set(key, data, { metadata, onlyIfNew }) {
      return save(key, data, { metadata, onlyIfNew });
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
    setUser: (value) => { activeUser = value; },
    setTime: (value) => { time = new Date(value); },
    getEntry: (key) => structuredClone(entries.get(key)),
    changeVersionOnNextWrite: () => {
      nextWrite = (key) => { entries.get(key).etag = "concurrent-version"; };
    },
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

function upload(handler, {
  bytes = pngImage, type = "image/png", context = production, requestOrigin = origin,
} = {}) {
  return handler(new Request(origin + "/api/blog/media", {
    method: "POST",
    headers: { "Content-Type": type, Origin: requestOrigin },
    body: bytes,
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
  assert.ok(post.version);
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
  assert.notEqual(post.version, created.version);
  assert.equal(post.slug, created.slug);
  assert.equal(post.date, created.date);
  assert.equal((await send(api.admin, "admin", update)).status, 409);
  assert.equal(api.writes(), 2);
});

test("owner deletion checks the current version and removes published content while allowing slug reuse", async () => {
  const api = harness();
  const publish = { action: "publish", post: samplePost };
  const { post } = await (await send(api.admin, "admin", publish)).json();
  const postRoute = "posts?slug=" + post.slug;
  const adminRoute = "admin?slug=" + post.slug;
  const remove = { action: "delete", slug: post.slug, version: post.version };

  assert.equal((await send(api.admin, "admin", remove, preview)).status, 403);
  assert.equal((await send(api.admin, "admin", remove, production, "https://other.example")).status, 403);
  api.setUser(visitor);
  assert.equal((await send(api.admin, "admin", remove)).status, 403);
  api.setUser(owner);

  api.changeVersionOnNextWrite();
  assert.equal((await send(api.admin, "admin", remove)).status, 409);
  assert.equal((await read(api.posts, postRoute)).status, 200);
  assert.equal((await send(api.admin, "admin", remove)).status, 409);

  const { post: current } = await (await read(api.admin, adminRoute)).json();
  const deleted = await send(api.admin, "admin", { ...remove, version: current.version });
  assert.equal(deleted.status, 200);
  assert.deepEqual(await deleted.json(), { deleted: true });
  const tombstone = api.getEntry("posts/" + post.slug);
  const { revision, ...marker } = tombstone.data;
  assert.ok(revision);
  assert.deepEqual(marker, { deleted: true });
  assert.deepEqual(tombstone.metadata, {});
  assert.deepEqual(await (await read(api.posts, "posts")).json(), { posts: [] });
  assert.equal((await read(api.posts, postRoute)).status, 404);
  assert.equal((await read(api.admin, adminRoute)).status, 404);

  const replacement = await send(api.admin, "admin", publish);
  assert.equal(replacement.status, 201);
  const { post: recreated } = await replacement.json();
  assert.equal(recreated.slug, post.slug);
  assert.notEqual(recreated.version, post.version);
  assert.equal((await send(api.admin, "admin", remove)).status, 409);
  assert.equal((await read(api.posts, postRoute)).status, 200);
});

test("image uploads require a production owner and validate the body size and media signature", async () => {
  const api = harness(null);
  assert.equal((await upload(api.media)).status, 401);
  api.setUser(visitor);
  assert.equal((await upload(api.media)).status, 403);
  api.setUser(owner);

  assert.equal((await upload(api.media, { context: preview })).status, 403);
  assert.equal((await upload(api.media, { requestOrigin: "https://other.example" })).status, 403);
  assert.equal((await upload(api.media, { type: "image/gif" })).status, 415);
  assert.equal((await upload(api.media, { type: "image/jpeg" })).status, 415);
  const maxImageBytes = 4 * 1024 * 1024;
  assert.equal((await upload(api.media, { bytes: new Uint8Array(maxImageBytes + 1) })).status, 413);
  assert.equal(api.writes(), 0);

  const imageAtLimit = Buffer.alloc(maxImageBytes);
  pngImage.copy(imageAtLimit);
  const response = await upload(api.media, { bytes: imageAtLimit });
  assert.equal(response.status, 201);
  const { id, url } = await response.json();
  assert.match(id, /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
  assert.equal(url, "/api/blog/media?id=" + id);
  const imageRoute = "media?id=" + id;
  const image = await read(api.media, imageRoute);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/png");
  assert.equal(image.headers.get("cache-control"), "no-store");
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), imageAtLimit);

  api.setUser(visitor);
  assert.equal((await read(api.media, imageRoute)).status, 403);
  api.setUser(null);
  assert.equal((await read(api.media, imageRoute)).status, 401);
  assert.equal((await read(api.media, imageRoute + "&slug=ornek-yazi")).status, 404);
  assert.equal(api.writes(), 1);
});

test("sanitized images preserve article position and stay public only while a published post uses them", async () => {
  const api = harness();
  const { id, url } = await (await upload(api.media)).json();
  const content = {
    ...samplePost,
    contentHtml: '<p>Önceki paragraf</p><figure><img src="' + url +
      '" alt="Örnek" width="10"><figcaption>Görsel açıklaması</figcaption></figure>' +
      '<p>Sonraki paragraf</p><img src="https://images.example/other.png">',
  };
  const previewResponse = await send(api.admin, "admin", { action: "preview", post: content });
  assert.equal(previewResponse.status, 200);
  const { post: previewed } = await previewResponse.json();
  assert.ok(previewed.contentHtml.includes('<img src="' + url + '" alt="Örnek"'));
  assert.match(previewed.contentHtml, /Önceki paragraf<\/p><figure>.*<figcaption>Görsel açıklaması<\/figcaption><\/figure><p>Sonraki paragraf/);
  assert.doesNotMatch(previewed.contentHtml, /width=|images\.example/);
  assert.deepEqual(previewed.mediaIds, [id]);

  const missing = {
    ...samplePost,
    contentHtml: '<img src="/api/blog/media?id=00000000-0000-4000-8000-000000000000">',
  };
  assert.equal((await send(api.admin, "admin", { action: "preview", post: missing })).status, 400);
  assert.equal((await send(api.admin, "admin", { action: "publish", post: missing })).status, 400);

  const published = await send(api.admin, "admin", { action: "publish", post: content });
  assert.equal(published.status, 201);
  const { post } = await published.json();
  const articleRoute = "posts?slug=" + post.slug;
  const imageRoute = "media?slug=" + post.slug + "&id=" + id;
  assert.ok(post.contentHtml.includes('/api/blog/media?slug=' + post.slug + '&amp;id=' + id));
  const editPreview = await send(api.admin, "admin", { action: "preview", post });
  assert.ok((await editPreview.json()).post.contentHtml.includes('<img src="' + url + '"'));
  const edit = { action: "update", slug: post.slug, version: post.version, post };
  const retained = await send(api.admin, "admin", edit);
  assert.equal(retained.status, 200);
  const { post: updated } = await retained.json();

  api.setUser(null);
  const { post: article } = await (await read(api.posts, articleRoute)).json();
  assert.equal(article.contentHtml, updated.contentHtml);
  assert.equal(article.mediaIds, undefined);
  const image = await read(api.media, imageRoute);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("cache-control"), "no-store");
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), pngImage);

  api.setUser(owner);
  const removed = await send(api.admin, "admin", { ...edit, version: updated.version, post: samplePost });
  assert.equal(removed.status, 200);
  assert.equal((await read(api.media, imageRoute)).status, 404);
  assert.equal((await read(api.media, "media?id=" + id)).status, 200);

  const { post: withoutImage } = await removed.json();
  const restored = await send(api.admin, "admin", { ...edit, version: withoutImage.version });
  assert.equal(restored.status, 200);
  assert.equal((await read(api.media, imageRoute)).status, 200);
  const { post: restoredPost } = await restored.json();
  const deletion = { action: "delete", slug: restoredPost.slug, version: restoredPost.version };
  assert.equal((await send(api.admin, "admin", deletion)).status, 200);
  assert.equal((await read(api.media, imageRoute)).status, 404);
});
