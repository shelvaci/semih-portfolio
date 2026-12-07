(() => {
  const header = document.getElementById("siteHeader");
  const menuToggle = document.getElementById("menuToggle");
  const navPanel = document.getElementById("navPanel");
  const languageToggle = document.getElementById("langToggle");
  const storageKey = "portfolio-language";
  const labels = {
    tr: {
      primary: "Ana menü",
      logo: "Semih.dev ana sayfa",
      openMenu: "Menüyü aç",
      closeMenu: "Menüyü kapat",
      switchLanguage: "İngilizceye geç",
      home: "Ana Sayfa",
      about: "Hakkımda",
      skills: "Yetenekler",
      projects: "Projeler",
      experience: "Deneyim",
      contact: "İletişim",
      resume: "CV",
    },
    en: {
      primary: "Primary navigation",
      logo: "Semih.dev home",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      switchLanguage: "Switch to Turkish",
      home: "Home",
      about: "About",
      skills: "Skills",
      projects: "Projects",
      experience: "Experience",
      contact: "Contact",
      resume: "Resume",
    },
  };
  let language = "tr";
  let menuOpen = false;

  function setMenuOpen(open) {
    menuOpen = open;
    navPanel.classList.toggle("open", open);
    menuToggle.setAttribute("aria-expanded", String(open));
    menuToggle.setAttribute("aria-label", labels[language][open ? "closeMenu" : "openMenu"]);
  }

  function setLanguage(nextLanguage) {
    const changed = language !== nextLanguage;
    language = nextLanguage;
    document.documentElement.lang = language;
    const copy = labels[language];
    header.querySelectorAll("[data-nav-copy]").forEach((node) => {
      node.textContent = copy[node.dataset.navCopy];
    });
    header.querySelectorAll("[data-nav-label]").forEach((node) => {
      node.setAttribute("aria-label", copy[node.dataset.navLabel]);
    });
    languageToggle.textContent = language === "tr" ? "EN" : "TR";
    setMenuOpen(menuOpen);
    if (changed) document.dispatchEvent(new Event("portfolio-languagechange"));
  }

  function savedLanguage() {
    try {
      return window.localStorage.getItem(storageKey) === "en" ? "en" : "tr";
    } catch {
      return language;
    }
  }

  menuToggle.addEventListener("click", () => setMenuOpen(!menuOpen));
  navPanel.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenuOpen(false);
  });
  header.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuOpen) {
      setMenuOpen(false);
      menuToggle.focus();
    }
  });
  languageToggle.addEventListener("click", () => {
    setLanguage(language === "tr" ? "en" : "tr");
    try {
      window.localStorage.setItem(storageKey, language);
    } catch {
      // The current page can still change language when storage is blocked.
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) setLanguage(savedLanguage());
  });

  setLanguage(savedLanguage());
  header.classList.add("menu-ready");
  menuToggle.hidden = false;
  languageToggle.hidden = false;
})();
