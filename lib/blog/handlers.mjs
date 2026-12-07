import { HttpError, isRecord, issueDate, publicSummary, requireSlug, slugFor, validatePost } from "./content.mjs";

const postPrefix = "posts/";
const maxRequestBytes = 512 * 1024;
const authRequestBytes = 8 * 1024;
const metadataBatchSize = 20;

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

async function readJson(request, limit = maxRequestBytes) {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") throw new HttpError(415, "JSON isteği gerekli.");
  if (Number(request.headers.get("content-length")) > limit) {
    throw new HttpError(413, "İstek çok büyük.");
  }
  if (!request.body) throw new HttpError(400, "İstek içeriği eksik.");

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => {});
        throw new HttpError(413, "İstek çok büyük.");
      }
      text += decoder.decode(value, { stream: true });
    }
    const body = JSON.parse(text + decoder.decode());
    if (!isRecord(body)) throw new HttpError(400, "İstek içeriği geçersiz.");
    return body;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "İstek içeriği geçersiz.");
  } finally {
    reader.releaseLock();
  }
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
  if (!entry) throw new HttpError(404, "Yazı bulunamadı.");
  return entry;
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
      return json({ post: { ...data, version: etag } });
    }

    const body = await readJson(request);
    if (!["preview", "publish", "update"].includes(body.action)) {
      throw new HttpError(400, "Yazı işlemi geçersiz.");
    }
    const post = validatePost(body.post);
    const timestamp = now();
    const updatedAt = timestamp.toISOString();
    const date = issueDate(timestamp);
    if (body.action === "preview") return json({ post: { ...post, date } });
    if (!canWrite(context)) throw new HttpError(403, "Bu ortamda yazı yayımlama kapalı.");

    const store = openStore(context);
    if (body.action === "publish") {
      const slug = slugFor(post.title);
      const article = { ...post, slug, date, publishedAt: updatedAt, updatedAt };
      const saved = await store.setJSON(postPrefix + slug, article, {
        metadata: publicSummary(article), onlyIfNew: true,
      });
      if (!saved.modified) throw new HttpError(409, "Bu başlığa ait yazı adresi zaten kullanılıyor.");
      return json({ post: { ...article, version: saved.etag } }, 201);
    }

    const slug = requireSlug(body.slug);
    const current = await articleEntry(store, slug);
    const conflictMessage = "Yazı başka bir oturumda değişti. Güncel yazıyı yeniden açın.";
    if (typeof body.version !== "string" || !current.etag || body.version !== current.etag) {
      throw new HttpError(409, conflictMessage);
    }
    const article = { ...post, slug, date: current.data.date, publishedAt: current.data.publishedAt, updatedAt };
    const saved = await store.setJSON(postPrefix + slug, article, {
      metadata: publicSummary(article), onlyIfMatch: current.etag,
    });
    if (!saved.modified) throw new HttpError(409, conflictMessage);
    return json({ post: { ...article, version: saved.etag } });
  });

  return { auth, posts, admin };
}
