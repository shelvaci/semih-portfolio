(() => {
  const languageStorageKey = "portfolio-language";
  const labels = {
    tr: {
      portfolio: "Portfolyo",
      title: "Blog",
      navigation: "Ana menü",
      categories: "Kategoriler",
      all: "Tümü",
      featured: "Öne çıkan yazı",
      recent: "Son yazılar",
      empty: "Henüz yayımlanmış yazı yok.",
      emptyCategory: "Bu kategoride henüz yazı yok.",
      loading: "Yazılar yükleniyor…",
      loadingArticle: "Yazı yükleniyor…",
      failed: "Yazılar yüklenemedi. Sayfayı yenileyip tekrar dene.",
      failedArticle: "Yazı yüklenemedi. Sayfayı yenileyip tekrar dene.",
      preview: "Önizleme · Örnek yazılar",
      back: "Yazılara dön",
      missing: "Yazı bulunamadı.",
      switchLanguage: "İngilizceye geç",
    },
    en: {
      portfolio: "Portfolio",
      title: "Blog",
      navigation: "Main menu",
      categories: "Categories",
      all: "All",
      featured: "Featured article",
      recent: "Recent articles",
      empty: "No articles have been published yet.",
      emptyCategory: "There are no articles in this category yet.",
      loading: "Loading articles…",
      loadingArticle: "Loading article…",
      failed: "Articles could not be loaded. Refresh the page to try again.",
      failedArticle: "The article could not be loaded. Refresh the page to try again.",
      preview: "Preview · Sample articles",
      back: "Back to articles",
      missing: "Article not found.",
      switchLanguage: "Switch to Turkish",
    },
  };

  const { categories, formats, notesCategory, caseCategory } = window.portfolioBlogTaxonomy;

  const previewPosts = [
    {
      slug: "guvenlik-uyarilarini-neden-bazen-gormezden-geliyoruz",
      title: "Güvenlik uyarılarını neden bazen görmezden geliyoruz?",
      category: "sohbet",
      date: "2026-12-06",
      summary: "Sık tekrarlanan uyarılara neden daha az dikkat ettiğimiz üzerine kısa bir gözlem.",
      paragraphs: [
        "Aynı uyarıyı tekrar tekrar gördüğümde bir süre sonra onu okumadan geçebiliyorum. Uyarı, benden ne yapmamı istediğini açıkça söylemediğinde bu daha kolay oluyor.",
        "Bir uyarıyı ekip arkadaşıma anlatırken önce ne olduğunu ve neden önemli olabileceğini söylerdim. Ardından kime, nasıl haber vermesi gerektiğini tek cümlede anlatırdım.",
      ],
    },
    {
      slug: "farkli-loglarda-saat-dilimi",
      title: "Farklı kaynaklardan gelen logları karşılaştırmadan önce saat dilimlerini neden eşitlerim?",
      category: notesCategory,
      format: "pratik-ipucu",
      date: "2026-12-05",
      summary: "İki farklı kaynaktaki olayların sırasını karşılaştırmak için kısa bir kontrol.",
      paragraphs: [
        "Aynı olay farklı kaynaklarda farklı saatlerle kayda geçmiş gibi görünebilir. Önce her kaynağın saat dilimini ve mümkünse saat farkını doğrularım.",
        "Karşılaştırma tablosuna özgün zaman damgasını ve ortak bir saat dilimine çevirdiğim değeri ayrı ayrı yazarım. Saat dilimi bilinmeyen kayıtları ayrıca işaretlerim.",
      ],
    },
    {
      slug: "supheli-baglanti-bildiriminde-ilk-bilgiler",
      title: "Bir çalışan şüpheli bir bağlantıya tıkladığını söylüyor. İlk hangi bilgileri toplardım?",
      category: caseCategory,
      date: "2026-12-04",
      summary: "Kurgusal bir olay bildiriminde gözlemleri, eksik bilgileri ve ilk kontrolleri ayırmak.",
      paragraphs: [
        "Çalışanın bildirdiği tek gözlem bir bağlantıya tıkladığı. Bildirimin saatini ve hangi kanaldan geldiğini kaydeder, bağlantının ardından ne gördüğünü sorardım.",
        "Açılan sayfaya bilgi girilip girilmediği ve bir dosya açılıp açılmadığı henüz belli değil. Güvenlik ekibine bu bilgileri ve belirsizlikleri birlikte iletirdim.",
      ],
    },
    {
      slug: "basarisiz-girislerden-sonra-oturum",
      title: "Art arda başarısız girişlerden sonra başarılı bir oturum açıldı. Neye bakardım?",
      category: caseCategory,
      date: "2026-12-02",
      summary: "Kurgusal bir giriş dizisinin ne gösterdiğini ve neyi belirsiz bıraktığını değerlendirmek.",
      paragraphs: [
        "Kayıtlarda birkaç başarısız girişin ardından başarılı bir oturum görünüyor. Bu dizinin tamamının aynı kullanıcıya ait olup olmadığını doğrulamak isterdim.",
        "Başarılı oturumun beklenen bir işlem olup olmadığını anlamak için zaman, cihaz ve kullanıcının bildirdiği etkinliği karşılaştırırdım. Sonucu mevcut gözlemler ve eksik bilgilerle birlikte kaydederdim.",
      ],
    },
  ];

  const query = new URLSearchParams(window.location.search);
  const isLoopback = ["http:", "https:"].includes(window.location.protocol) &&
    ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  const isLocal = window.location.protocol === "file:" || isLoopback;
  const isPreview = isLocal && query.get("preview") === "1";
  const selectedCategory = query.get("kategori") ?? "";
  const selectedFilters = selectedCategory ? { kategori: selectedCategory } : {};
  const selectedSlug = query.get("yazi");
  const postSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const mediaPath = "/api/blog/media";
  const mediaIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  const articleTags = new Set([
    "a", "b", "blockquote", "br", "code", "del", "div", "em", "figcaption", "figure", "h2", "h3", "h4", "hr", "i",
    "li", "ol", "p", "pre", "s", "strong", "table", "tbody", "td", "tfoot", "th", "thead", "tr", "ul",
  ]);
  const blockedTags = new Set(["embed", "iframe", "object", "script", "style", "template"]);
  let posts = [];
  let post = null;
  let loadState = "loading";

  const navigation = document.querySelector(".blog-nav");
  const languageToggle = document.getElementById("blog-language");
  const previewNotice = document.getElementById("blog-preview-notice");
  const listView = document.getElementById("blog-list-view");
  const filterList = document.getElementById("blog-filter-list");
  const emptyState = document.getElementById("blog-empty");
  const results = document.getElementById("blog-results");
  const featured = document.getElementById("blog-featured");
  const featuredPost = document.getElementById("blog-featured-post");
  const recent = document.getElementById("blog-recent");
  const postList = document.getElementById("blog-post-list");
  const reader = document.getElementById("blog-reader");
  const readingStatus = document.getElementById("blog-reading-status");
  const readingPost = document.getElementById("blog-reading-post");
  const back = document.getElementById("blog-back");

  let language = "tr";
  try {
    language = window.localStorage.getItem(languageStorageKey) === "en" ? "en" : "tr";
  } catch {
    // The blog remains usable when storage is blocked.
  }

  function isValidPost(post) {
    return post && typeof post.slug === "string" && postSlugPattern.test(post.slug) &&
      typeof post.title === "string" && (post.summary == null || typeof post.summary === "string") &&
      Object.hasOwn(categories, post.category) &&
      (post.format == null || post.format === "" ||
        (post.category === notesCategory && Object.hasOwn(formats, post.format))) &&
      typeof post.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(post.date) && Number.isFinite(Date.parse(post.date));
  }

  async function loadPosts() {
    if (selectedSlug !== null && !postSlugPattern.test(selectedSlug)) {
      loadState = "missing";
      return;
    }

    if (isPreview) {
      posts = previewPosts;
      post = posts.find((entry) => entry.slug === selectedSlug);
      loadState = selectedSlug !== null && !post ? "missing" : "ready";
      return;
    }

    try {
      const url = new URL("/api/blog/posts", window.location.href);
      if (selectedSlug !== null) url.searchParams.set("slug", selectedSlug);
      const response = await fetch(url, {
        credentials: "omit",
        mode: "same-origin",
        redirect: "error",
        headers: { Accept: "application/json" },
      });
      if (selectedSlug !== null && response.status === 404) {
        loadState = "missing";
        return;
      }
      if (!response.ok) throw new Error("Unexpected blog response");

      const data = await response.json();
      if (selectedSlug === null && Array.isArray(data.posts)) {
        posts = data.posts.filter(isValidPost).sort((first, second) => second.date.localeCompare(first.date));
      } else if (isValidPost(data.post) && data.post.slug === selectedSlug && typeof data.post.contentHtml === "string") {
        post = data.post;
      } else {
        throw new Error("Unexpected blog response");
      }
      loadState = "ready";
    } catch {
      loadState = "failed";
    }
  }

  function element(tag, className = "", text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function articleImage(source, postSlug) {
    const src = source.getAttribute("src");
    if (!src?.startsWith(`${mediaPath}?`) || src.includes("#")) return null;

    const params = new URLSearchParams(src.slice(mediaPath.length + 1));
    const slug = params.get("slug");
    const id = params.get("id");
    if (params.size !== 2 || slug !== postSlug || !id || !mediaIdPattern.test(id)) return null;

    const img = element("img");
    img.alt = source.getAttribute("alt") ?? "";
    img.loading = "lazy";
    img.decoding = "async";
    img.src = `${mediaPath}?${new URLSearchParams({ slug, id })}`;
    return img;
  }

  function articleContent(html, postSlug) {
    const template = document.createElement("template");
    template.innerHTML = html;

    function copyChildren(source, target) {
      for (const child of source.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          target.append(document.createTextNode(child.textContent));
          continue;
        }
        if (child.nodeType !== Node.ELEMENT_NODE || child.namespaceURI !== "http://www.w3.org/1999/xhtml" ||
          blockedTags.has(child.localName)) continue;

        if (child.localName === "img") {
          const img = articleImage(child, postSlug);
          if (img) target.append(img);
          continue;
        }
        if (!articleTags.has(child.localName)) {
          copyChildren(child, target);
          continue;
        }
        const clean = element(child.localName);
        if (child.localName === "a") {
          try {
            const href = child.getAttribute("href");
            if (href) {
              const url = new URL(href, window.location.href);
              if (["http:", "https:", "mailto:"].includes(url.protocol)) clean.href = url.href;
            }
          } catch {
            // Keep the label of an invalid link available as ordinary text.
          }
        }
        if (child.localName === "th" || child.localName === "td") {
          for (const span of ["colspan", "rowspan"]) {
            const value = Number(child.getAttribute(span));
            if (Number.isInteger(value) && value >= 1 && value <= 20) clean.setAttribute(span, value);
          }
          const scope = child.getAttribute("scope");
          if (child.localName === "th" && ["col", "row", "colgroup", "rowgroup"].includes(scope)) clean.scope = scope;
        }
        copyChildren(child, clean);
        if (child.localName === "table") {
          const scroll = element("div", "blog-table-scroll");
          scroll.append(clean);
          target.append(scroll);
        } else {
          target.append(clean);
        }
      }
    }

    const content = document.createDocumentFragment();
    copyChildren(template.content, content);
    return content;
  }

  function blogLink(parameters = {}) {
    const url = new URLSearchParams(parameters);
    if (isPreview) url.set("preview", "1");
    return url.size ? `index.html?${url}` : "index.html";
  }

  function createFilter(slug, caption) {
    const link = element("a", "blog-filter", caption);
    link.href = blogLink(slug ? { kategori: slug } : {});
    if (slug === selectedCategory) link.setAttribute("aria-current", "page");
    return link;
  }

  function createMeta(post, dateFormat) {
    const meta = element("div", "blog-meta");
    const category = element("span", "blog-category", categories[post.category][language]);
    const date = element("time", "", dateFormat.format(new Date(post.date)));
    date.dateTime = post.date;
    meta.append(category);
    if (post.format) meta.append(element("span", "blog-format", formats[post.format][language]));
    meta.append(date);
    return meta;
  }

  function createCard(post, dateFormat, isFeatured = false) {
    const card = element("article", isFeatured ? "blog-card blog-card-featured" : "blog-card");
    const link = element("a", "blog-card-link");
    link.href = blogLink({ ...selectedFilters, yazi: post.slug });
    const heading = element("h3", "blog-card-title", post.title);
    heading.id = `blog-post-${post.slug}`;
    heading.lang = post.language === "en" ? "en" : "tr";
    link.setAttribute("aria-labelledby", heading.id);
    link.append(createMeta(post, dateFormat), heading);
    if (post.summary) {
      const summary = element("p", "blog-summary", post.summary);
      summary.lang = heading.lang;
      link.append(summary);
    }
    card.append(link);
    return card;
  }

  function renderList(copy, dateFormat) {
    const filters = Object.entries(categories).map(([slug, name]) => createFilter(slug, name[language]));
    filterList.setAttribute("aria-label", copy.categories);
    filterList.replaceChildren(createFilter("", copy.all), ...filters);
    filterList.hidden = false;

    const visiblePosts = selectedCategory ? posts.filter((post) => post.category === selectedCategory) : posts;
    const featuredEntry = selectedCategory ? undefined :
      visiblePosts.find((post) => post.category === caseCategory) ?? visiblePosts[0];
    const recentPosts = visiblePosts.filter((post) => post !== featuredEntry);

    emptyState.textContent = copy[loadState] ?? (selectedCategory ? copy.emptyCategory : copy.empty);
    emptyState.hidden = visiblePosts.length > 0;
    results.hidden = visiblePosts.length === 0;
    featured.hidden = !featuredEntry;
    recent.hidden = recentPosts.length === 0;
    featuredPost.replaceChildren(...(featuredEntry ? [createCard(featuredEntry, dateFormat, true)] : []));
    postList.replaceChildren(...recentPosts.map((post) => createCard(post, dateFormat)));
  }

  function renderReader(copy, dateFormat) {
    back.href = blogLink(selectedFilters);
    readingStatus.hidden = loadState === "ready";
    readingPost.hidden = loadState !== "ready";

    if (loadState !== "ready") {
      readingStatus.textContent = loadState === "missing" ? copy.missing :
        loadState === "loading" ? copy.loadingArticle : copy.failedArticle;
      document.title = loadState === "missing" ? `${copy.missing} | Blog | Semih Helvacıkara` : "Blog | Semih Helvacıkara";
      return;
    }

    const heading = element("h1", "blog-reading-title", post.title);
    heading.lang = post.language === "en" ? "en" : "tr";
    const body = element("div", "blog-reading-body");
    body.lang = heading.lang;
    if (isPreview) {
      body.append(...post.paragraphs.map((paragraph) => element("p", "", paragraph)));
    } else {
      body.append(articleContent(post.contentHtml, post.slug));
    }
    readingPost.replaceChildren(createMeta(post, dateFormat), heading);
    if (post.summary) {
      const summary = element("p", "blog-summary", post.summary);
      summary.lang = heading.lang;
      readingPost.append(summary);
    }
    readingPost.append(body);
    document.title = `${post.title} | Blog | Semih Helvacıkara`;
  }

  function render() {
    const copy = labels[language];
    const dateFormat = new Intl.DateTimeFormat(language === "tr" ? "tr-TR" : "en-GB", {
      day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
    });
    document.documentElement.lang = language;
    document.querySelectorAll("[data-blog-copy]").forEach((node) => {
      const value = copy[node.dataset.blogCopy];
      if (value !== undefined) node.textContent = value;
    });
    navigation.setAttribute("aria-label", copy.navigation);
    languageToggle.textContent = language === "tr" ? "EN" : "TR";
    languageToggle.setAttribute("aria-label", copy.switchLanguage);
    previewNotice.hidden = !isPreview;
    listView.hidden = selectedSlug !== null;
    reader.hidden = selectedSlug === null;

    if (selectedSlug === null) {
      renderList(copy, dateFormat);
    } else {
      renderReader(copy, dateFormat);
    }
  }

  languageToggle.addEventListener("click", () => {
    language = language === "tr" ? "en" : "tr";
    try {
      window.localStorage.setItem(languageStorageKey, language);
    } catch {
      // The current page still changes language when storage is blocked.
    }
    render();
  });

  render();
  languageToggle.hidden = false;
  loadPosts().then(render);
})();
