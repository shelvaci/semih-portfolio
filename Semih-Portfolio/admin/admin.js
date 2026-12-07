(() => {
  const { categories, formats, notesCategory } = window.portfolioBlogTaxonomy;
  const byId = (id) => document.getElementById(id);
  const auth = byId("admin-auth");
  const loginForm = byId("admin-login-form");
  const inviteForm = byId("admin-invite-form");
  const archive = byId("admin-archive");
  const editor = byId("admin-editor");
  const postForm = byId("admin-post-form");
  const fields = postForm.elements;
  const body = byId("admin-body");
  const logoutButton = byId("admin-logout");
  const publishButton = byId("admin-publish-button");
  const previewButton = byId("admin-preview-button");
  const deleteButton = byId("admin-delete-button");
  const imageButton = byId("admin-image-button");
  const confirmDialog = byId("admin-confirm");
  const previewDialog = byId("admin-preview");
  const deleteDialog = byId("admin-delete");
  const imageDialog = byId("admin-image");
  const imageForm = byId("admin-image-form");
  const imageStatus = byId("admin-image-status");
  const authStatus = byId("admin-auth-status");
  const archiveStatus = byId("admin-archive-status");
  const editorStatus = byId("admin-editor-status");
  const authEndpoint = "/api/blog/auth";
  const postsEndpoint = "/api/blog/posts";
  const adminEndpoint = "/api/blog/admin";
  const mediaEndpoint = "/api/blog/media";
  const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
  const maxUploadSize = 4 * 1024 * 1024;
  const maxImageSize = 20 * 1024 * 1024;
  const mediaIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const dateFormat = new Intl.DateTimeFormat("tr-TR", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });

  const hash = new URLSearchParams(window.location.hash.slice(1));
  let activation = null;
  if (hash.has("invite_token") || hash.has("recovery_token")) {
    activation = hash.get("invite_token")
      ? { action: "accept-invite", token: hash.get("invite_token") }
      : { action: "recover-password", token: hash.get("recovery_token") };
    if (!activation.token) activation = null;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }

  let activeArticle = null;
  let dirty = false;
  let resumeEditor = false;
  let editorBusy = false;
  let openingArticle = false;
  let lastBodyRange = null;
  let imageRange = null;

  const allowedTags = new Set([
    "p", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "pre", "code", "br", "hr",
    "strong", "em", "s", "a", "table", "thead", "tbody", "tfoot", "tr", "th", "td",
    "figure", "figcaption", "img",
  ]);
  const droppedTags = new Set([
    "script", "style", "svg", "math", "template", "iframe", "object", "embed", "noscript", "form",
  ]);
  const tagAliases = new Map([
    ["h1", "h2"], ["h5", "h4"], ["h6", "h4"], ["b", "strong"], ["i", "em"], ["del", "s"],
  ]);
  const blockTags = new Set([
    "div", "section", "article", "main", "p", "h1", "h2", "h3", "h4", "h5", "h6",
    "ul", "ol", "blockquote", "pre", "table", "hr", "figure", "figcaption", "img",
  ]);

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function status(region, message = "", state = "") {
    region.textContent = message;
    region.dataset.state = state;
  }

  async function request(endpoint, data) {
    const options = { credentials: "same-origin", cache: "no-store", redirect: "error" };
    if (data) {
      const upload = data instanceof Blob;
      options.method = "POST";
      options.headers = { "Content-Type": upload ? data.type : "application/json" };
      options.body = upload ? data : JSON.stringify(data);
    }
    let response;
    try {
      response = await fetch(endpoint, options);
    } catch {
      throw new Error("Yönetim servisine ulaşılamadı.");
    }
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(typeof payload.error === "string" ? payload.error : "Yönetim servisine ulaşılamadı.");
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function setScreen(screen) {
    auth.hidden = screen !== "auth";
    archive.hidden = screen !== "archive";
    editor.hidden = screen !== "editor";
    logoutButton.hidden = screen === "auth";
  }

  function showLogin(message = "", state = "") {
    setScreen("auth");
    loginForm.hidden = Boolean(activation);
    inviteForm.hidden = !activation;
    const isRecovery = activation?.action === "recover-password";
    byId("admin-auth-title").textContent = activation
      ? (isRecovery ? "Yeni parola belirle" : "Yönetici hesabını etkinleştir") : "Yönetim girişi";
    inviteForm.querySelector("button").textContent = isRecovery ? "Parolayı değiştir" : "Hesabı etkinleştir";
    status(authStatus, message, state);
  }

  function demandLogin(error) {
    if (error.status !== 401) return false;
    resumeEditor = !editor.hidden;
    showLogin("Yönetim işlemi için yeniden giriş yap.", "error");
    return true;
  }

  async function checkSession() {
    try {
      const { user } = await request(authEndpoint);
      if (!user?.email) throw new Error("Yönetici oturumu doğrulanamadı.");
      if (resumeEditor) {
        resumeEditor = false;
        setScreen("editor");
        status(editorStatus, "Oturum yenilendi.", "success");
      } else {
        await openArchive();
      }
    } catch (error) {
      showLogin(error.status === 401 ? "" : error.message, error.status === 401 ? "" : "error");
    }
  }

  function addOptions(select, values) {
    Object.entries(values).forEach(([value, label]) => select.add(new Option(label.tr, value)));
  }

  function updateFormat() {
    const visible = fields.category.value === notesCategory;
    byId("admin-format-field").hidden = !visible;
    fields.format.disabled = !visible;
  }

  function dateLabel(value) {
    const date = new Date(value);
    return Number.isFinite(date.valueOf()) ? dateFormat.format(date) : "";
  }

  function metadata(post) {
    const details = element("div", "blog-meta");
    const category = categories[post.category]?.tr;
    if (category) details.append(element("span", "blog-category", category));
    if (post.category === notesCategory && formats[post.format]) {
      details.append(element("span", "", formats[post.format].tr));
    }
    const value = dateLabel(post.date);
    if (value) {
      const time = element("time", "", value);
      time.dateTime = post.date;
      details.append(time);
    }
    return details;
  }

  async function openArchive(message = "") {
    setScreen("archive");
    const list = byId("admin-posts");
    list.replaceChildren();
    status(archiveStatus, message || "Yazılar yükleniyor…", message ? "success" : "");
    try {
      const { posts } = await request(postsEndpoint);
      if (!Array.isArray(posts)) throw new Error("Yazı listesi alınamadı.");
      if (archive.hidden) return;
      posts.forEach((post) => {
        const row = element("li");
        const info = element("div");
        const link = element("a", "", post.title);
        link.href = "../blog/index.html?" + new URLSearchParams({ yazi: post.slug });
        const button = element("button", "btn btn-ghost", "Düzenle");
        button.type = "button";
        button.setAttribute("aria-label", `${post.title} yazısını düzenle`);
        button.addEventListener("click", () => openExisting(post.slug));
        info.append(link, metadata(post));
        row.append(info, button);
        list.append(row);
      });
      status(archiveStatus, message || (posts.length ? "" : "Yayımlanmış yazı yok."), message ? "success" : "");
    } catch (error) {
      if (!archive.hidden) status(archiveStatus, error.message, "error");
    }
  }

  function safeHref(value) {
    const href = value?.trim();
    if (!href) return "";
    if (href.startsWith("#")) return href;
    if (href.startsWith("/") && !href.startsWith("//") && !href.includes("\\")) return href;
    try {
      const url = new URL(href);
      return ["https:", "http:", "mailto:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  function safeImageSource(value) {
    if (!value) return "";
    let url;
    try {
      url = new URL(value, window.location.origin);
    } catch {
      return "";
    }
    if (url.origin !== window.location.origin || url.pathname !== mediaEndpoint || url.hash || url.username || url.password) return "";
    const id = url.searchParams.get("id");
    const slug = url.searchParams.get("slug");
    if (!id || !mediaIdPattern.test(id)) return "";
    if (slug !== null && (slug.length > 100 || !slugPattern.test(slug))) return "";
    if (Array.from(url.searchParams).length !== (slug === null ? 1 : 2)) return "";
    const params = new URLSearchParams(slug === null ? { id } : { slug, id });
    return `${mediaEndpoint}?${params}`;
  }

  function cleanHtml(html) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const result = document.createDocumentFragment();

    function appendClean(source, destination) {
      if (source.nodeType === Node.TEXT_NODE) {
        destination.append(document.createTextNode(source.data));
        return;
      }
      if (source.nodeType !== Node.ELEMENT_NODE || droppedTags.has(source.localName)) return;
      let tag = tagAliases.get(source.localName) || source.localName;
      if (tag === "img") {
        const src = safeImageSource(source.getAttribute("src"));
        if (src) {
          const image = element("img");
          image.setAttribute("src", src);
          image.alt = source.getAttribute("alt") ?? "";
          destination.append(image);
        }
        return;
      }
      if (tag === "div" && !Array.from(source.children).some((child) => blockTags.has(child.localName))) tag = "p";
      if (tag === "strong" && source.style?.fontWeight === "normal") tag = "span";
      const href = tag === "a" ? safeHref(source.getAttribute("href")) : "";
      let target = destination;
      if (allowedTags.has(tag) && (tag !== "a" || href)) {
        target = element(tag);
        if (href) target.setAttribute("href", href);
        destination.append(target);
      }

      if (tag === "span") {
        const weight = source.style?.fontWeight;
        if (weight === "bold" || Number(weight) >= 600) {
          const strong = element("strong");
          target.append(strong);
          target = strong;
        }
        if (source.style?.fontStyle === "italic") {
          const emphasis = element("em");
          target.append(emphasis);
          target = emphasis;
        }
      }
      source.childNodes.forEach((child) => appendClean(child, target));
    }

    template.content.childNodes.forEach((node) => appendClean(node, result));
    return result;
  }

  function paragraphText(text) {
    const fragment = document.createDocumentFragment();
    text.replace(/\r\n?/g, "\n").split(/\n\s*\n/).forEach((paragraph) => {
      if (!paragraph.trim()) return;
      const node = element("p");
      paragraph.split("\n").forEach((line, index) => {
        if (index) node.append(element("br"));
        node.append(document.createTextNode(line));
      });
      fragment.append(node);
    });
    return fragment;
  }

  function hasEditorContent(node) {
    return Boolean(node.textContent.trim() || (node.nodeType === Node.ELEMENT_NODE && (
      node.matches("img, hr") || node.querySelector("img, hr")
    )));
  }

  function updateEmpty() {
    body.dataset.empty = String(!hasEditorContent(body));
  }

  function pasteArticle(event) {
    event.preventDefault();
    const transfer = event.clipboardData;
    if (!transfer) return;
    const rich = transfer.getData("text/html");
    let fragment = rich ? cleanHtml(rich) : null;
    if (!fragment?.textContent.trim() && !fragment?.querySelector("img")) {
      fragment = paragraphText(transfer.getData("text/plain"));
    }
    if (!fragment.childNodes.length) return;

    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const last = fragment.lastChild;
    const hasContent = hasEditorContent(body);
    if (!hasContent || !range || !body.contains(range.commonAncestorContainer)) {
      if (hasContent) body.append(fragment);
      else body.replaceChildren(fragment);
    } else {
      range.deleteContents();
      range.insertNode(fragment);
    }
    if (selection) {
      const end = document.createRange();
      end.setStartAfter(last);
      end.collapse(true);
      selection.removeAllRanges();
      selection.addRange(end);
    }
    updateEmpty();
    dirty = true;
  }

  function rememberBodyRange() {
    if (editor.hidden || editorBusy || imageDialog.open) return;
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (!range || !body.contains(range.commonAncestorContainer)) return;
    lastBodyRange = range.cloneRange();
    lastBodyRange.collapse(true);
  }

  function isBlock(node) {
    return blockTags.has(node?.localName);
  }

  function insertImage(range, src, alt) {
    const image = element("img");
    image.src = src;
    image.alt = alt;
    const figure = element("figure");
    figure.append(image);

    let anchor = null;
    let trailing = document.createDocumentFragment();
    if (range.startContainer === body) {
      anchor = body.childNodes[range.startOffset] ?? null;
    } else {
      let block = range.startContainer;
      while (block.parentNode !== body) block = block.parentNode;
      anchor = block.nextSibling;
      if (!block.matches?.("figure, img, hr")) {
        if (!isBlock(block)) {
          while (anchor && !isBlock(anchor)) anchor = anchor.nextSibling;
        }
        const tail = range.cloneRange();
        if (anchor) tail.setEndBefore(anchor);
        else tail.setEnd(body, body.childNodes.length);
        trailing = tail.extractContents();
        if (!hasEditorContent(block)) block.remove();
      }
    }

    let paragraph = trailing.firstChild;
    if (!paragraph?.matches?.("p, div") || Array.from(paragraph.children).some(isBlock)) {
      paragraph = element("p");
      while (trailing.firstChild && !isBlock(trailing.firstChild)) paragraph.append(trailing.firstChild);
      trailing.prepend(paragraph);
    }
    if (!hasEditorContent(paragraph)) paragraph.replaceChildren(element("br"));
    body.insertBefore(figure, anchor);
    body.insertBefore(trailing, anchor);
    return paragraph;
  }

  function openImageDialog() {
    if (editorBusy) return;
    rememberBodyRange();
    imageRange = lastBodyRange && body.contains(lastBodyRange.startContainer)
      ? lastBodyRange.cloneRange() : document.createRange();
    if (!body.contains(imageRange.startContainer)) {
      imageRange.selectNodeContents(body);
      imageRange.collapse(false);
    }
    imageForm.reset();
    status(imageStatus);
    imageDialog.returnValue = "cancel";
    imageDialog.showModal();
  }

  async function isAnimatedImage(file) {
    if (file.type === "image/jpeg") return false;
    const decoder = new TextDecoder();
    if (file.type === "image/webp") {
      const header = new Uint8Array(await file.slice(12, 21).arrayBuffer());
      return decoder.decode(header.subarray(0, 4)) === "VP8X" && (header[8] & 0x02) !== 0;
    }

    const bytes = await file.arrayBuffer();
    const chunks = new DataView(bytes);
    // In an animated PNG, the animation control chunk comes before the image data.
    for (let offset = 8; offset + 12 <= bytes.byteLength;) {
      const type = decoder.decode(new Uint8Array(bytes, offset + 4, 4));
      if (type === "acTL") return true;
      if (type === "IDAT" || type === "IEND") return false;
      offset += chunks.getUint32(offset) + 12;
    }
    return false;
  }

  async function prepareLargeImage(file) {
    if (await isAnimatedImage(file)) throw new Error("Hareketli görseller en fazla 4 MB olabilir.");
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error("Görsel açılamadı. Dosyayı kontrol edip yeniden dene.");
    }

    const canvas = element("canvas");
    try {
      const context = canvas.getContext("2d");
      const type = file.type === "image/jpeg" ? file.type : "image/webp";
      let scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
      for (let attempt = 0; context && attempt < 4; attempt += 1) {
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        context.imageSmoothingQuality = "high";
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const optimized = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.9));
        if (optimized?.size && optimized.size <= maxUploadSize) return optimized;
        scale *= 0.72;
      }
    } finally {
      bitmap.close();
      canvas.width = 0;
      canvas.height = 0;
    }
    throw new Error("Görsel küçültülemedi. Daha küçük bir dosya seç.");
  }

  async function uploadImage(file, alt) {
    if (!imageTypes.has(file?.type)) {
      status(imageStatus, "JPG, PNG veya WebP biçiminde bir görsel seç.", "error");
      return;
    }
    if (!file.size || file.size > maxImageSize) {
      status(imageStatus, file.size ? "Görsel en fazla 20 MB olabilir." : "Görsel dosyası boş.", "error");
      return;
    }
    const controls = Array.from(imageForm.elements);
    setEditorBusy(true);
    controls.forEach((control) => { control.disabled = true; });
    let paragraph;
    try {
      let upload = file;
      if (file.size > maxUploadSize) {
        status(imageStatus, "Görsel küçültülüyor…");
        upload = await prepareLargeImage(file);
      }
      status(imageStatus, "Görsel yükleniyor…");
      const { id, url } = await request(mediaEndpoint, upload);
      const src = safeImageSource(url);
      if (!id || src !== `${mediaEndpoint}?id=${id}`) throw new Error("Görsel yüklenemedi.");
      paragraph = insertImage(imageRange, src, alt);
      dirty = true;
      updateEmpty();
      status(editorStatus, "Görsel eklendi.", "success");
      imageDialog.close();
    } catch (error) {
      if (error.status === 401) imageDialog.close();
      if (!demandLogin(error)) status(imageStatus, error.message, "error");
    } finally {
      setEditorBusy(false);
      controls.forEach((control) => { control.disabled = false; });
    }
    if (!paragraph) return;
    body.focus({ preventScroll: true });
    const caret = document.createRange();
    caret.setStart(paragraph, 0);
    caret.collapse(true);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(caret);
    rememberBodyRange();
    paragraph.scrollIntoView({ block: "nearest" });
  }

  function openEditor(post = null) {
    activeArticle = post;
    lastBodyRange = null;
    postForm.reset();
    fields.title.value = post?.title ?? "";
    fields.summary.value = post?.summary ?? "";
    fields.category.value = post?.category ?? "";
    fields.format.value = post?.format ?? "";
    fields.language.value = post?.language ?? "tr";
    body.replaceChildren(...(post?.contentHtml ? [cleanHtml(post.contentHtml)] : []));
    dirty = false;
    updateFormat();
    updateEmpty();
    byId("admin-editor-title").textContent = post ? "Yazıyı düzenle" : "Yeni yazı";
    publishButton.textContent = post ? "Güncelle" : "Yayımla";
    deleteButton.hidden = !post;
    status(editorStatus);
    setScreen("editor");
    fields.title.focus();
  }

  async function openExisting(slug) {
    if (openingArticle) return;
    openingArticle = true;
    status(archiveStatus, "Yazı açılıyor…");
    try {
      const { post } = await request(adminEndpoint + "?" + new URLSearchParams({ slug }));
      if (!post) throw new Error("Yazı bulunamadı.");
      openEditor(post);
    } catch (error) {
      if (!demandLogin(error)) status(archiveStatus, error.message, "error");
    } finally {
      openingArticle = false;
    }
  }

  function collectPost() {
    if (!postForm.reportValidity()) return null;
    const title = fields.title.value.trim();
    if (!title) {
      status(editorStatus, "Başlık gerekli.", "error");
      fields.title.focus();
      return null;
    }
    const output = element("div");
    output.append(cleanHtml(body.innerHTML));
    if (!output.textContent.trim() && !output.querySelector("img")) {
      status(editorStatus, "Yazı metni veya görsel gerekli.", "error");
      body.focus();
      return null;
    }
    const contentHtml = output.innerHTML;
    if (contentHtml.length > 200000) {
      status(editorStatus, "Yazı metni sınırı aşıldı.", "error");
      return null;
    }
    return { title, summary: fields.summary.value.trim(), category: fields.category.value,
      format: fields.format.disabled ? "" : fields.format.value, language: fields.language.value, contentHtml };
  }

  function setEditorBusy(busy) {
    editorBusy = busy;
    previewButton.disabled = busy;
    publishButton.disabled = busy;
    deleteButton.disabled = busy;
    imageButton.disabled = busy;
    byId("admin-back").disabled = busy;
    logoutButton.disabled = busy;
  }

  async function showPreview(post) {
    setEditorBusy(true);
    status(editorStatus, "Önizleme hazırlanıyor…");
    try {
      const { post: result } = await request(adminEndpoint, { action: "preview", post });
      const previewTitle = element("h2", "blog-reading-title", result.title);
      previewTitle.lang = result.language;
      const summary = element("p", "blog-summary", result.summary);
      summary.lang = result.language;
      const content = element("div", "blog-reading-body");
      content.lang = result.language;
      content.append(cleanHtml(result.contentHtml));
      byId("admin-preview-post").replaceChildren(metadata(result), previewTitle,
        ...(result.summary ? [summary] : []), content);
      status(editorStatus);
      previewDialog.showModal();
    } catch (error) {
      if (!demandLogin(error)) status(editorStatus, error.message, "error");
    } finally {
      setEditorBusy(false);
    }
  }

  async function publish(post) {
    setEditorBusy(true);
    const updating = Boolean(activeArticle);
    status(editorStatus, updating ? "Yazı güncelleniyor…" : "Yazı yayımlanıyor…");
    try {
      await request(adminEndpoint, updating
        ? { action: "update", slug: activeArticle.slug, version: activeArticle.version, post }
        : { action: "publish", post });
      dirty = false;
      await openArchive(updating ? "Yazı güncellendi." : "Yazı yayımlandı.");
      byId("admin-archive-title").focus();
    } catch (error) {
      if (!demandLogin(error)) status(editorStatus, error.message, "error");
    } finally {
      setEditorBusy(false);
    }
  }

  async function deleteArticle({ slug, version }) {
    setEditorBusy(true);
    status(editorStatus, "Yazı siliniyor…");
    try {
      const { deleted } = await request(adminEndpoint, { action: "delete", slug, version });
      if (deleted !== true) throw new Error("Yazı silinemedi.");
      activeArticle = null;
      dirty = false;
      await openArchive("Yazı silindi.");
      byId("admin-archive-title").focus();
    } catch (error) {
      if (!demandLogin(error)) status(editorStatus, error.message, "error");
    } finally {
      setEditorBusy(false);
    }
  }

  function canLeaveEditor() {
    return !dirty || window.confirm("Yayımlanmamış değişiklikler var. Çıkmak istiyor musun?");
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = loginForm.querySelector("button");
    button.disabled = true;
    status(authStatus, "Giriş yapılıyor…");
    const values = new FormData(loginForm);
    try {
      await request(authEndpoint, { action: "login", email: values.get("email"), password: values.get("password") });
      await checkSession();
    } catch (error) {
      status(authStatus, error.message, "error");
    } finally {
      loginForm.elements.password.value = "";
      button.disabled = false;
    }
  });

  inviteForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!activation) return;
    const button = inviteForm.querySelector("button");
    button.disabled = true;
    status(authStatus, "Parola kaydediliyor…");
    const password = new FormData(inviteForm).get("password");
    try {
      const { completeIdentityCallback } = await import("./identity-callback.js");
      const { email } = await completeIdentityCallback({ ...activation, password });
      activation = null;
      loginForm.elements.email.value = email;
      await request(authEndpoint, { action: "login", email, password });
      await checkSession();
    } catch (error) {
      if (activation) {
        status(authStatus, "Parola kaydedilemedi. Bağlantının geçerliliğini kontrol et.", "error");
      } else {
        showLogin(error.message, "error");
      }
    } finally {
      inviteForm.reset();
      button.disabled = false;
    }
  });

  logoutButton.addEventListener("click", async () => {
    if (!canLeaveEditor()) return;
    logoutButton.disabled = true;
    try {
      await request(authEndpoint, { action: "logout" });
      activeArticle = null;
      resumeEditor = false;
      dirty = false;
      postForm.reset();
      body.replaceChildren();
      showLogin("Oturum kapatıldı.");
    } catch (error) {
      status(editor.hidden ? archiveStatus : editorStatus, error.message, "error");
    } finally {
      logoutButton.disabled = false;
    }
  });

  addOptions(fields.category, categories);
  addOptions(fields.format, formats);
  updateFormat();
  fields.category.addEventListener("change", updateFormat);
  postForm.addEventListener("input", () => { dirty = true; });
  body.addEventListener("input", updateEmpty);
  body.addEventListener("paste", pasteArticle);
  body.addEventListener("drop", (event) => event.preventDefault());
  document.addEventListener("selectionchange", rememberBodyRange);
  imageButton.addEventListener("pointerdown", rememberBodyRange);
  imageButton.addEventListener("click", openImageDialog);
  imageDialog.addEventListener("cancel", (event) => {
    if (editorBusy) event.preventDefault();
  });
  imageForm.addEventListener("submit", (event) => {
    if (event.submitter?.value === "cancel") return;
    event.preventDefault();
    if (!editorBusy) uploadImage(imageForm.elements.image.files[0], imageForm.elements.alt.value.trim());
  });
  byId("admin-new").addEventListener("click", () => {
    if (!openingArticle) openEditor();
  });
  byId("admin-back").addEventListener("click", () => {
    if (!canLeaveEditor()) return;
    dirty = false;
    openArchive();
    byId("admin-archive-title").focus();
  });
  previewButton.addEventListener("click", () => {
    const post = !editorBusy && collectPost();
    if (post) showPreview(post);
  });
  deleteButton.addEventListener("click", () => {
    if (editorBusy || !activeArticle) return;
    byId("admin-delete-description").textContent = `“${activeArticle.title}” blogdan kalıcı olarak silinecek.`;
    deleteDialog.returnValue = "cancel";
    deleteDialog.showModal();
  });
  deleteDialog.addEventListener("close", () => {
    if (deleteDialog.returnValue === "delete" && !editorBusy && activeArticle) deleteArticle(activeArticle);
  });
  postForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (editorBusy || !collectPost()) return;
    byId("admin-confirm-heading").textContent = activeArticle ? "Yazıyı güncelle" : "Yazıyı yayımla";
    byId("admin-confirm-description").textContent = activeArticle
      ? "Değişiklikler blogdaki yazıya uygulanacak." : "Yazı blogda herkese açık olacak.";
    byId("admin-confirm-button").textContent = activeArticle ? "Güncelle" : "Yayımla";
    confirmDialog.returnValue = "cancel";
    confirmDialog.showModal();
  });
  confirmDialog.addEventListener("close", () => {
    if (confirmDialog.returnValue !== "confirm" || editorBusy) return;
    const post = collectPost();
    if (post) publish(post);
  });
  window.addEventListener("beforeunload", (event) => {
    if (!dirty) return;
    event.preventDefault();
    event.returnValue = "";
  });

  if (activation) showLogin();
  else checkSession();
})();
