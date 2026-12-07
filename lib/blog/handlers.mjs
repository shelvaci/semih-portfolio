import { randomUUID } from "node:crypto";
import { HttpError, isMediaId, isRecord, issueDate, mediaUrl, publicSummary, requireSlug, validatePost } from "./content.mjs";

const postPrefix = "posts/";
const mediaPrefix = "media/";
const maxRequestBytes = 512 * 1024;
const authRequestBytes = 8 * 1024;
// Leave room for Netlify Functions to encode the binary request as Base64.
const maxImageBytes = 4 * 1024 * 1024;
const metadataBatchSize = 20;
const imageSignatures = new Map([
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ["image/webp", [0x52, 0x49, 0x46, 0x46]],
]);

function json(body, status = 200, headers = {}) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers },
  });
}

function requireMethod(request, allowed) {
  if (!allowed.includes(request.method)) {
    throw new HttpError(405, "Bu işlem desteklenmiyor.", { Allow: allowed.join(", ") });
  }
}

function requireSameOrigin(request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    throw new HttpError(403, "İstek kaynağı doğrulanamadı.");
  }
}

function requestContentType(request) {
  return request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
}

async function readBytes(request, limit) {
  if (Number(request.headers.get("content-length")) > limit) {
    throw new HttpError(413, "İstek çok büyük.");
  }
  if (!request.body) throw new HttpError(400, "İstek içeriği eksik.");

  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => {});
        throw new HttpError(413, "İstek çok büyük.");
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "İstek içeriği geçersiz.");
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function readJson(request, limit = maxRequestBytes) {
  if (requestContentType(request) !== "application/json") throw new HttpError(415, "JSON isteği gerekli.");
  const bytes = await readBytes(request, limit);
  try {
    const body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (isRecord(body)) return body;
  } catch {
    throw new HttpError(400, "İstek içeriği geçersiz.");
  }
  throw new HttpError(400, "İstek içeriği geçersiz.");
}

function matchesImageSignature(bytes, type) {
  if (!imageSignatures.get(type).every((byte, index) => bytes[index] === byte)) return false;
  if (type !== "image/webp") return true;
  const format = String.fromCharCode(...bytes.subarray(8, 16));
  return format === "WEBPVP8 " || format === "WEBPVP8L" || format === "WEBPVP8X";
}

function credentials(body) {
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = body.password;
  if (!/^[^\s@]+@[^\s@]+$/.test(email) || email.length > 254 ||
    typeof password !== "string" || !password || password.length > 1024) {
    throw new HttpError(400, "E-posta ve parolayı girin.");
  }
  return { email, password };
}

async function articleEntry(store, slug) {
  const entry = await store.getWithMetadata(postPrefix + slug, { type: "json" });
  if (!entry || entry.data?.deleted === true) throw new HttpError(404, "Yazı bulunamadı.");
  return entry;
}

async function requirePostImages(store, mediaIds) {
  for (let start = 0; start < mediaIds.length; start += metadataBatchSize) {
    const entries = await Promise.all(
      mediaIds.slice(start, start + metadataBatchSize).map((id) => store.getMetadata(mediaPrefix + id))
    );
    if (entries.some((entry) => !imageSignatures.has(entry?.metadata?.contentType))) {
      throw new HttpError(400, "Yazıdaki bir görsel bulunamadı. Görseli yeniden yükleyin.");
    }
  }
}

async function publishedSummaries(store) {
  const { blobs } = await store.list({ prefix: postPrefix });
  const summaries = [];
  for (let start = 0; start < blobs.length; start += metadataBatchSize) {
    const entries = await Promise.all(
      blobs.slice(start, start + metadataBatchSize).map(({ key }) => store.getMetadata(key))
    );
    entries.forEach((entry) => {
      if (entry?.metadata?.slug) summaries.push(publicSummary(entry.metadata));
    });
  }
  return summaries.sort((previous, next) => next.publishedAt.localeCompare(previous.publishedAt));
}

function guarded(operation, handler) {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status, error.headers);
      console.error("Blog service request failed", { operation, requestId: context?.requestId });
      return json({ error: "Blog hizmetine şu anda erişilemiyor." }, 503);
    }
  };
}

export function createBlogHandlers({ identity, openStore, getAdminUserId, canWrite, now = () => new Date() }) {
  function adminUserId() {
    const owner = getAdminUserId()?.trim();
    if (!owner) throw new HttpError(503, "Blog yönetici hesabı henüz tanımlanmadı.");
    return owner;
  }

  async function requireAdmin() {
    const owner = adminUserId();
    const user = await identity.getUser();
    if (!user) throw new HttpError(401, "Yönetici girişi gerekli.");
    if (user.id !== owner) throw new HttpError(403, "Bu hesabın blog yönetimi yetkisi yok.");
    return user;
  }

  const auth = guarded("auth", async (request) => {
    requireMethod(request, ["GET", "POST"]);
    if (request.method === "GET") {
      const user = await requireAdmin();
      return json({ user: { email: user.email } });
    }

    requireSameOrigin(request);
    const owner = adminUserId();
    const body = await readJson(request, authRequestBytes);
    if (body.action === "logout") {
      await identity.logout();
      return json({ user: null });
    }
    if (body.action !== "login") throw new HttpError(400, "Giriş işlemi geçersiz.");

    const { email, password } = credentials(body);
    let user;
    try {
      user = await identity.login(email, password);
    } catch (error) {
      if (error?.status === 429) throw new HttpError(429, "Çok fazla giriş denemesi yapıldı. Biraz sonra tekrar deneyin.");
      if ([400, 401, 403, 422].includes(error?.status)) {
        throw new HttpError(401, "Giriş yapılamadı. E-posta ve parolayı kontrol edin.");
      }
      throw error;
    }
    if (user?.id !== owner) {
      await identity.logout();
      throw new HttpError(403, "Bu hesabın blog yönetimi yetkisi yok.");
    }
    return json({ user: { email: user.email } });
  });

  const posts = guarded("posts", async (request, context) => {
    requireMethod(request, ["GET"]);
    const slug = new URL(request.url).searchParams.get("slug");
    const store = openStore(context);
    if (slug === null) return json({ posts: await publishedSummaries(store) });
    const { data } = await articleEntry(store, requireSlug(slug));
    return json({ post: { ...publicSummary(data), contentHtml: data.contentHtml } });
  });

  const admin = guarded("admin", async (request, context) => {
    requireMethod(request, ["GET", "POST"]);
    if (request.method === "POST") requireSameOrigin(request);
    await requireAdmin();
    if (request.method === "GET") {
      const slug = requireSlug(new URL(request.url).searchParams.get("slug"));
      const { data, etag } = await articleEntry(openStore(context), slug);
      const { revision, ...post } = data;
      return json({ post: { ...post, version: etag } });
    }

    const body = await readJson(request);
    if (!["preview", "publish", "update", "delete"].includes(body.action)) {
      throw new HttpError(400, "Yazı işlemi geçersiz.");
    }
    if (body.action === "preview") {
      const post = validatePost(body.post);
      if (post.mediaIds.length) await requirePostImages(openStore(context), post.mediaIds);
      return json({ post: { ...post, date: issueDate(now()) } });
    }
    if (!canWrite(context)) {
      const message = body.action === "delete" ? "Bu ortamda yazı silme kapalı." : "Bu ortamda yazı yayımlama kapalı.";
      throw new HttpError(403, message);
    }

    const store = openStore(context);
    if (body.action === "publish") {
      const post = validatePost(body.post, { generateSlug: true });
      const key = postPrefix + post.slug;
      const current = await store.getWithMetadata(key, { type: "json" });
      const conflictMessage = "Bu başlığa ait yazı adresi zaten kullanılıyor.";
      if (current && (current.data?.deleted !== true || !current.etag)) {
        throw new HttpError(409, conflictMessage);
      }
      await requirePostImages(store, post.mediaIds);
      const timestamp = now();
      const updatedAt = timestamp.toISOString();
      const article = { ...post, date: issueDate(timestamp), publishedAt: updatedAt, updatedAt };
      const saved = await store.setJSON(key, { ...article, revision: randomUUID() }, {
        metadata: publicSummary(article),
        ...(current ? { onlyIfMatch: current.etag } : { onlyIfNew: true }),
      });
      if (!saved.modified) throw new HttpError(409, conflictMessage);
      return json({ post: { ...article, version: saved.etag } }, 201);
    }

    const slug = requireSlug(body.slug);
    const current = await articleEntry(store, slug);
    const conflictMessage = "Yazı başka bir oturumda değişti. Güncel yazıyı yeniden açın.";
    if (typeof body.version !== "string" || !current.etag || body.version !== current.etag) {
      throw new HttpError(409, conflictMessage);
    }

    if (body.action === "delete") {
      // Give each replacement distinct data even if the backing store derives ETags from content.
      const deleted = await store.setJSON(postPrefix + slug, { deleted: true, revision: randomUUID() }, {
        metadata: {}, onlyIfMatch: current.etag,
      });
      if (!deleted.modified) throw new HttpError(409, conflictMessage);
      return json({ deleted: true });
    }

    const post = validatePost(body.post, { slug });
    await requirePostImages(store, post.mediaIds);
    const article = {
      ...post, date: current.data.date, publishedAt: current.data.publishedAt, updatedAt: now().toISOString(),
    };
    const saved = await store.setJSON(postPrefix + slug, { ...article, revision: randomUUID() }, {
      metadata: publicSummary(article), onlyIfMatch: current.etag,
    });
    if (!saved.modified) throw new HttpError(409, conflictMessage);
    return json({ post: { ...article, version: saved.etag } });
  });

  const media = guarded("media", async (request, context) => {
    requireMethod(request, ["GET", "POST"]);
    if (request.method === "POST") {
      requireSameOrigin(request);
      await requireAdmin();
      if (!canWrite(context)) throw new HttpError(403, "Bu ortamda görsel yükleme kapalı.");

      const contentType = requestContentType(request);
      const formatError = "JPEG, PNG veya WebP biçiminde geçerli bir görsel seçin.";
      if (!imageSignatures.has(contentType)) throw new HttpError(415, formatError);
      const bytes = await readBytes(request, maxImageBytes);
      if (!matchesImageSignature(bytes, contentType)) throw new HttpError(415, formatError);

      const id = randomUUID();
      const saved = await openStore(context).set(mediaPrefix + id, bytes.buffer, {
        metadata: { contentType }, onlyIfNew: true,
      });
      if (!saved.modified) throw new HttpError(409, "Görsel kaydedilemedi. Yeniden deneyin.");
      return json({ id, url: mediaUrl(id) }, 201);
    }

    const params = new URL(request.url).searchParams;
    const slug = params.get("slug");
    if (slug === null) await requireAdmin();

    const id = params.get("id");
    if (!isMediaId(id)) throw new HttpError(400, "Görsel adresi geçersiz.");
    const store = openStore(context);
    const notFound = "Görsel bulunamadı.";
    if (slug !== null) {
      const { data } = await articleEntry(store, requireSlug(slug));
      if (!Array.isArray(data.mediaIds) || !data.mediaIds.includes(id)) {
        throw new HttpError(404, notFound);
      }
    }

    const entry = await store.getWithMetadata(mediaPrefix + id, { type: "arrayBuffer" });
    if (!imageSignatures.has(entry?.metadata?.contentType)) throw new HttpError(404, notFound);
    return new Response(entry.data, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": entry.metadata.contentType,
        "X-Content-Type-Options": "nosniff",
        ...(slug === null && { "Cross-Origin-Resource-Policy": "same-origin" }),
      },
    });
  });

  return { auth, posts, admin, media };
}
