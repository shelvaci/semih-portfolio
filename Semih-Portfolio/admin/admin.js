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
  const confirmDialog = byId("admin-confirm");
  const previewDialog = byId("admin-preview");
  const authStatus = byId("admin-auth-status");
  const archiveStatus = byId("admin-archive-status");
  const editorStatus = byId("admin-editor-status");
  const authEndpoint = "/api/blog/auth";
  const postsEndpoint = "/api/blog/posts";
  const adminEndpoint = "/api/blog/admin";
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

  const allowedTags = new Set([
    "p", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "pre", "code", "br", "hr",
    "strong", "em", "s", "a", "table", "thead", "tbody", "tfoot", "tr", "th", "td",
  ]);
  const droppedTags = new Set([
    "script", "style", "svg", "math", "template", "iframe", "object", "embed", "noscript", "form",
  ]);
  const tagAliases = new Map([
    ["h1", "h2"], ["h5", "h4"], ["h6", "h4"], ["b", "strong"], ["i", "em"], ["del", "s"],
  ]);
  const blockTags = new Set([
    "div", "section", "article", "main", "p", "h1", "h2", "h3", "h4", "h5", "h6",
    "ul", "ol", "blockquote", "pre", "table", "hr",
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
      options.method = "POST";
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(data);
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

  function updateEmpty() {
    body.dataset.empty = String(!body.textContent.trim());
  }

  function pasteArticle(event) {
    event.preventDefault();
    const transfer = event.clipboardData;
    if (!transfer) return;
    const rich = transfer.getData("text/html");
    let fragment = rich ? cleanHtml(rich) : null;
    if (!fragment?.textContent.trim()) fragment = paragraphText(transfer.getData("text/plain"));
    if (!fragment.childNodes.length) return;

    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const last = fragment.lastChild;
    if (!body.textContent.trim() || !range || !body.contains(range.commonAncestorContainer)) {
      if (body.textContent.trim()) body.append(fragment);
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

  function openEditor(post = null) {
    activeArticle = post;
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
    if (!output.textContent.trim()) {
      status(editorStatus, "Yazı metni gerekli.", "error");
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
