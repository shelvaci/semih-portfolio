/* ================================
   Portfolio interaction layer
   Keeps the site framework-free.
   ================================ */

const identityLink = new URLSearchParams(window.location.hash.slice(1));
const identityToken = ["invite_token", "recovery_token"].find((key) => identityLink.get(key));
if (identityToken) {
  const admin = new URL("admin/", window.location.href);
  admin.hash = new URLSearchParams({ [identityToken]: identityLink.get(identityToken) }).toString();
  window.location.replace(admin);
}

const siteHeader = document.getElementById("siteHeader");
const loader = document.getElementById("loader");
const menuToggle = document.getElementById("menuToggle");
const navPanel = document.getElementById("navPanel");
const navLinks = document.querySelectorAll(".nav-link");
const typingText = document.getElementById("typingText");
const heroOrbit = document.getElementById("heroOrbit");
const cursorGlow = document.querySelector(".cursor-glow");
const contactForm = document.getElementById("contactForm");
const formMessage = document.getElementById("formMessage");
const year = document.getElementById("year");
const langToggle = document.getElementById("langToggle");
const languageStorageKey = "portfolio-language";
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const translations = {
  tr: {
    "loader.title": "Portfolio Sistemi Başlatılıyor",
    "nav.primary": "Ana menü",
    "nav.logo": "Semih.dev ana sayfa",
    "nav.openMenu": "Menüyü aç",
    "nav.closeMenu": "Menüyü kapat",
    "nav.switchLanguage": "İngilizceye geç",
    "nav.home": "Ana Sayfa",
    "nav.about": "Hakkımda",
    "nav.skills": "Yetenekler",
    "nav.projects": "Projeler",
    "nav.experience": "Deneyim",
    "nav.contact": "İletişim",
    "nav.resume": "CV",
    "hero.eyebrow": "Bilgisayar Mühendisliği / Yazılım / Dijital Ürünler",
    "hero.social": "Sosyal bağlantılar",
    "hero.scroll": "Hakkımda bölümüne git",
    "hero.role": "Yazılım Geliştirme | Yapay Zeka Sistemleri | Otomasyon | Web, Veri & Dijital Ürünler",
    "hero.projects": "Projeleri Gör",
    "hero.contact": "İletişime Geç",
    "hero.status": "status: building",
    "hero.stack": "stack: ai / web / data",
    "about.eyebrow": "Kimlik Katmanı",
    "about.title": "Hakkımda",
    "about.copy1": "Ben Semih Helvacıkara. Bilgisayar Mühendisliği öğrencisi, yazılımcı ve dijital ürün geliştirme odağında çalışan bir teknoloji üreticisiyim. Web tarafının yanında yapay zeka tabanlı sistemler, otomasyonlar, entegrasyonlar, iş süreçleri ve teknik ürün fikirleri geliştiriyorum.",
    "about.copy2": "Kurumsal ihtiyaçları startup hızında ele almayı seviyorum: problemi anlamak, doğru teknolojiyi seçmek ve fikri kullanılabilir bir dijital ürüne dönüştürmek. Yazılım, yapay zeka sistemleri, otomasyon, siber güvenlik temelleri, IT yönetimi ve dijital büyüme taraflarını tek bir ürün bakışıyla birleştiriyorum.",
    "about.tag1": "Bilgisayar Mühendisliği",
    "about.tag2": "Yazılım & Entegrasyon",
    "about.tag3": "AI & Otomasyon",
    "about.tag4": "IT Yönetimi",
    "about.tag5": "Dijital Ürün Geliştirme",
    "about.role": "Bilgisayar Mühendisliği & Yazılım",
    "about.focus": "yapay zeka sistemleri, yazılım, otomasyon, entegrasyon, web, veri, dijital ürünler",
    "about.mission": "fikirlerinizi kullanılabilir, ölçeklenebilir dijital işlere dönüştürmek",
    "skills.eyebrow": "Teknik Yetkinlikler",
    "skills.title": "Yazılım, Ürün ve Teknoloji Becerileri",
    "skill.advanced": "İleri",
    "skill.intermediate": "Orta",
    "skill.learning": "Öğreniyor / Orta",
    "skill.html": "Semantik yapı, erişilebilirlik, SEO uyumlu markup ve temiz sayfa mimarisi.",
    "skill.css": "Responsive layout, animasyon sistemleri, glassmorphism ve arayüz detaylarında polish.",
    "skill.js": "Etkileşimli UI mantığı, validasyon, DOM sistemleri ve frontend davranışları.",
    "skill.react": "Component tabanlı arayüzler, yeniden kullanılabilir UI yapıları ve stateful view mantığı.",
    "skill.node": "Backend route yapısı, API kurgusu, sunucu mantığı ve ürün odaklı entegrasyonlar.",
    "skill.python": "Otomasyon, veri işleme, scriptler, AI denemeleri ve backend yardımcı akışları.",
    "skill.sql": "İlişkisel veri modelleme, sorgular, uygulama veri akışları ve raporlama temelleri.",
    "skill.wordpress": "İşletme siteleri, CMS akışları, sayfa yapısı, içerik güncelleme ve yayına alma desteği.",
    "skill.git": "Versiyon kontrolü, repository akışları, proje organizasyonu ve kod işbirliği temelleri.",
    "skill.ai": "Yapay zeka sistemlerini ürün geliştirme, otomasyon, analiz ve teknik prototipleme süreçlerine uygulama.",
    "skill.cyber": "Ağ güvenliği farkındalığı, intrusion detection kavramları ve güvenli geliştirme alışkanlıkları.",
    "skill.ui": "Görsel hiyerarşi, kullanıcı akışları, arayüz polish'i ve ürün sunum sistemleri.",
    "skill.video": "Kurgu, ritim, sosyal medya içerikleri, temel renk/ses düzenleme ve yayın formatına hazırlama.",
    "projects.eyebrow": "Seçili Projeler",
    "projects.title": "Geliştirdiğim Ürün ve Sistemler",
    "project1.type": "AI + Siber Güvenlik",
    "project1.desc": "Şüpheli ağ trafiğini makine öğrenmesiyle tespit etmeye odaklanan gerçek zamanlı intrusion detection sistemi.",
    "project2.type": "Yönetim Uygulaması",
    "project2.desc": "Ürün, sipariş ve kullanıcı yönetimi özellikleri olan cafe yönetim uygulaması.",
    "project.deck.type": "Görev Yönetimi",
    "project.deck.desc": "Görev atama, onay akışları, ekip takvimi ve iş yükü takibini bir araya getiren uygulama.",
    "project4.type": "Data / Otomasyon Aracı",
    "project4.desc": "Ürün tarama, pazar verisi toplama ve e-ticaret fırsatlarını puanlama üzerine çalışan analiz aracı.",
    "project5.type": "Startup / Mobil Uygulama Konsepti",
    "project5.desc": "Kafeler ve küçük işletmeler için tasarlanan QR tabanlı sadakat ve müşteri etkileşim platformu.",
    "project5.note": "Bu proje ile TÜBİTAK başvurusu yapılmıştır.",
    "project6.type": "Kişisel Yönetim Uygulaması",
    "project6.desc": "Görevler, bütçe takibi, kişisel planlama ve günlük üretkenlik akışlarını tek panelde toplayan masaüstü uygulaması.",
    "project.kiosk.type": "Kiosk Uygulaması",
    "project.kiosk.desc": "Operasyon ekranını Android tabletlerde kiosk modunda çalıştıran, cihaz durumunu izleyen ve uzaktan yönetim sağlayan uygulama.",
    "project.kys.type": "Kalite Yönetimi",
    "project.kys.desc": "Doküman revizyonlarını, denetimleri, riskleri ve düzeltici faaliyetleri tek yerde yöneten kalite yönetim sistemi.",
    "experience.eyebrow": "Deneyim Devresi",
    "experience.title": "İş, Eğitim ve Teknoloji Sinyali",
    "exp.sonmez.ongoing": "Devam ediyor",
    "exp.sonmez.title": "Yazılım Geliştirici - Sönmez Global A.Ş.",
    "exp.sonmez.desc": "İdari ekiplerin iş takibi ve saha operasyonları için şirket içi uygulamalar geliştirdim.",
    "exp.sonmez.tasks": "Görev atama, onay akışları, ekip takvimi ve iş yükü takibini tek platformda birleştirdim.",
    "exp.sonmez.kiosk": "Operasyon ekranları için Android kiosk uygulaması ve uzaktan cihaz takibi geliştirdim.",
    "exp.sonmez.waste": "Üretimde fire takibi için kayıt ve izleme uygulaması geliştirdim.",
    "exp.sonmez.reports": "Operasyon verilerini düzenli raporlara dönüştüren otomatik raporlama sistemleri geliştirdim.",
    "exp1.title": "BT Müdürü - Uğurlu Group Hotels",
    "exp1.desc": "Otel ve bağlı işletmeler için web siteleri ve dijital altyapı geliştirdim. Teknik danışmanlık, departmanlar arası ihtiyaç analizi, ekip koordinasyonu, SEO ve performans odaklı çevrimiçi reklam çalışmalarını yürüttüm.",
    "exp2.title": "Yazılım Geliştirici ve Grup Direktörü - OCTA WORKS A.Ş",
    "exp2.desc": "Yazılım geliştirme tarafını grup operasyonlarıyla birleştiren; ekip, süreç ve proje yürütme sorumluluğu taşıyan yönetici/geliştirici deneyimi.",
    "exp3.title": "Yazılım Geliştirici - ILGIZAN Electronic Services and Trade",
    "exp3.desc": "AI destekli masaüstü asistan, API entegrasyonları, entegrasyon sistemleri, Kali Linux ile güvenlik çalışmaları ve e-ticaret geliştirme deneyimi.",
    "exp4.period": "2020 - Devam ediyor",
    "exp4.title": "Bilgisayar Mühendisliği + Yönetim Bilişim Sistemleri",
    "exp4.desc": "Hasan Kalyoncu Üniversitesi Bilgisayar Mühendisliği ve İstanbul Üniversitesi Yönetim Bilişim Sistemleri lisans eğitimleri.",
    "exp5.category": "Projeler ve Sertifikalar",
    "exp5.title": "Erasmus+, Hackathon ve AI Projeleri",
    "exp5.desc": "Youthpass sertifikaları, Erasmus+ youth exchange deneyimi ve lojistik şirketleri için en karlı sevkiyat rotalarını belirleyen AI destekli hackathon projesi.",
    "stat1": "Erasmus+ Projesi",
    "stat2": "Dijital Proje",
    "stat3": "Web Uygulaması",
    "stat4": "AI / Otomasyon Konsepti",
    "stat5": "Kampanya Erişimi",
    "resume.title": "Özgeçmiş",
    "resume.download": "CV İndir",
    "resume.linkedin": "LinkedIn Gör",
    "form.name": "İsim",
    "form.email": "E-posta",
    "form.message": "Mesaj",
    "form.send": "Mesaj Gönder",
    "form.namePlaceholder": "Adın",
    "form.emailPlaceholder": "mail@adresin.com",
    "form.messagePlaceholder": "Projen hakkında yaz",
    "form.required": "Lütfen göndermeden önce tüm alanları doldur.",
    "form.invalidEmail": "Lütfen geçerli bir e-posta adresi gir.",
    "form.sending": "Mesaj gönderiliyor...",
    "form.success": "Mesaj gönderildi. En kısa zamanda dönüş yapacağım.",
    "form.failure": "Mesaj gönderilemedi. Lütfen e-posta ile iletişime geç.",
    "contact.phone": "Telefon",
    "contact.location": "Konum: Türkiye",
    "footer.rights": "Tüm hakları saklıdır.",
  },
  en: {
    "loader.title": "Initializing Portfolio System",
    "nav.primary": "Primary navigation",
    "nav.logo": "Semih.dev home",
    "nav.openMenu": "Open menu",
    "nav.closeMenu": "Close menu",
    "nav.switchLanguage": "Switch to Turkish",
    "nav.home": "Home",
    "nav.about": "About",
    "nav.skills": "Skills",
    "nav.projects": "Projects",
    "nav.experience": "Experience",
    "nav.contact": "Contact",
    "nav.resume": "Resume",
    "hero.eyebrow": "Computer Engineering / Software / Digital Products",
    "hero.social": "Social links",
    "hero.scroll": "Go to About Me",
    "hero.role": "Software Development | Artificial Intelligence Systems | Automation | Web, Data & Digital Products",
    "hero.projects": "View Projects",
    "hero.contact": "Contact Me",
    "hero.status": "status: building",
    "hero.stack": "stack: ai / web / data",
    "about.eyebrow": "Identity Layer",
    "about.title": "About Me",
    "about.copy1": "I am Semih Helvacıkara, a Computer Engineering student, software developer, and technology builder focused on digital products. Beyond web work, I develop artificial intelligence systems, automations, integrations, business workflows, and technical product ideas.",
    "about.copy2": "I like approaching corporate needs with startup speed: understanding the problem, choosing the right technology, and turning ideas into usable digital products. I combine software, artificial intelligence systems, automation, cybersecurity basics, IT management, and digital growth with a product mindset.",
    "about.tag1": "Computer Engineering",
    "about.tag2": "Software & Integration",
    "about.tag3": "AI & Automation",
    "about.tag4": "IT Management",
    "about.tag5": "Digital Product Building",
    "about.role": "Computer Engineering & Software",
    "about.focus": "artificial intelligence systems, software, automation, integrations, web, data, digital products",
    "about.mission": "turn your ideas into usable, scalable digital businesses",
    "skills.eyebrow": "Technical Capabilities",
    "skills.title": "Software, Product and Technology Skills",
    "skill.advanced": "Advanced",
    "skill.intermediate": "Intermediate",
    "skill.learning": "Learning / Intermediate",
    "skill.html": "Semantic structure, accessibility, SEO-ready markup, and clean page architecture.",
    "skill.css": "Responsive layouts, animation systems, glassmorphism, and polished interface details.",
    "skill.js": "Interactive UI logic, validation, DOM systems, and frontend application behavior.",
    "skill.react": "Component-based interfaces, reusable UI patterns, stateful views, and app thinking.",
    "skill.node": "Backend routes, API structure, server-side logic, and product-oriented integrations.",
    "skill.python": "Automation, data processing, scripts, AI experiments, and backend utility workflows.",
    "skill.sql": "Relational data modeling, queries, application data flows, and reporting foundations.",
    "skill.wordpress": "Business websites, CMS workflows, page structure, content updates, and launch support.",
    "skill.git": "Version control, repository workflows, project organization, and code collaboration basics.",
    "skill.ai": "Applying artificial intelligence systems to product development, automation, analysis, and technical prototyping.",
    "skill.cyber": "Network security awareness, intrusion detection concepts, and secure development habits.",
    "skill.ui": "Visual hierarchy, user flows, interface polish, and product presentation systems.",
    "skill.video": "Editing rhythm, social media content, basic color/audio adjustments, and export preparation for publishing formats.",
    "projects.eyebrow": "Selected Projects",
    "projects.title": "Products and Systems I Have Built",
    "project1.type": "AI + Cybersecurity",
    "project1.desc": "A real-time intrusion detection system focused on detecting suspicious network traffic with machine learning.",
    "project2.type": "Management Application",
    "project2.desc": "A cafe management application with product, order, and user management features.",
    "project.deck.type": "Task Management",
    "project.deck.desc": "A task management app for assignments, approvals, team scheduling, and workload tracking.",
    "project4.type": "Data / Automation Tool",
    "project4.desc": "A tool for scanning products, collecting market data, and scoring e-commerce opportunities.",
    "project5.type": "Startup / Mobile App Concept",
    "project5.desc": "A QR-based loyalty and customer engagement platform designed for cafes and small businesses.",
    "project5.note": "A TÜBİTAK application was submitted with this project.",
    "project6.type": "Personal Management Application",
    "project6.desc": "A desktop application that brings tasks, budget tracking, personal planning, and daily productivity flows into one control panel.",
    "project.kiosk.type": "Kiosk App",
    "project.kiosk.desc": "An Android tablet app that runs an operations screen in kiosk mode and supports device monitoring and remote management.",
    "project.kys.type": "Quality Management",
    "project.kys.desc": "A quality management system for document revisions, audits, risks, and corrective actions.",
    "experience.eyebrow": "Timeline Circuit",
    "experience.title": "Work, Education and Technology Signal",
    "exp.sonmez.ongoing": "Present",
    "exp.sonmez.title": "Software Developer - Sönmez Global A.Ş.",
    "exp.sonmez.desc": "I developed internal applications for administrative teams and on-site operations.",
    "exp.sonmez.tasks": "I brought task assignments, approval workflows, team scheduling, and workload tracking together in one platform.",
    "exp.sonmez.kiosk": "I developed an Android kiosk app for operations screens with remote device monitoring.",
    "exp.sonmez.waste": "I built an application for recording and monitoring production waste.",
    "exp.sonmez.reports": "I built automated reporting systems that turn operational data into recurring reports.",
    "exp1.title": "IT Manager - Uğurlu Group Hotels",
    "exp1.desc": "I built websites and digital infrastructure for hotels and affiliated businesses. I handled technical consulting, cross-department needs assessment, team coordination, SEO, and performance-focused online advertising.",
    "exp2.title": "Developer and Group Director - OCTA WORKS A.Ş",
    "exp2.desc": "A developer/director experience that combined software development with group operations, team coordination, process design, and project execution.",
    "exp3.title": "Developer - ILGIZAN Electronic Services and Trade",
    "exp3.desc": "Experience across an AI-powered desktop assistant, API integrations, integration systems, Kali Linux security work, and e-commerce development.",
    "exp4.period": "2020 - Present",
    "exp4.title": "Computer Engineering + Management Information Systems",
    "exp4.desc": "Bachelor studies in Computer Engineering at Hasan Kalyoncu University and Management Information Systems at Istanbul University.",
    "exp5.category": "Projects and Certificates",
    "exp5.title": "Erasmus+, Hackathon and AI Projects",
    "exp5.desc": "Youthpass certificates, Erasmus+ youth exchange experience, and an AI-powered hackathon project for optimizing profitable shipping routes for logistics companies.",
    "stat1": "Erasmus+ Projects",
    "stat2": "Digital Projects",
    "stat3": "Web Applications",
    "stat4": "AI / Automation Concepts",
    "stat5": "Campaign Reach",
    "resume.title": "Resume",
    "resume.download": "Download Resume",
    "resume.linkedin": "View LinkedIn",
    "form.name": "Name",
    "form.email": "Email",
    "form.message": "Message",
    "form.send": "Send Message",
    "form.namePlaceholder": "Your name",
    "form.emailPlaceholder": "your@email.com",
    "form.messagePlaceholder": "Tell me about your project",
    "form.required": "Please complete all fields before sending.",
    "form.invalidEmail": "Please enter a valid email address.",
    "form.sending": "Sending message...",
    "form.success": "Message sent successfully. I will reply as soon as possible.",
    "form.failure": "Message could not be sent. Please contact me by email.",
    "contact.phone": "Phone",
    "contact.location": "Location: Türkiye",
    "footer.rights": "All rights reserved.",
  }
};

const roleSets = {
  tr: [
    "Yapay zeka sistemleri, yazılım ve dijital ürünler geliştiriyorum.",
    "Otomasyon, entegrasyon ve veri odaklı teknik sistemler kuruyorum.",
    "İş fikirlerini çalışan teknoloji ürünlerine dönüştürüyorum.",
    "Kurumsal ihtiyaçlara startup hızında yazılım çözümleri tasarlıyorum."
  ],
  en: [
    "I build artificial intelligence systems, software, and digital products.",
    "I create automation, integration, and data-driven technical systems.",
    "I turn business ideas into working technology products.",
    "I design software solutions for corporate needs with startup speed."
  ]
};

let currentLanguage = "tr";
let roles = roleSets[currentLanguage];

let roleIndex = 0;
let charIndex = 0;
let deleting = false;
let typingTimer;

// Keep footer year current without touching the HTML later.
year.textContent = new Date().getFullYear();

// Hero typing animation with a type/delete loop.
function typeLoop() {
  const currentRole = roles[roleIndex];

  if (!deleting) {
    charIndex += 1;
    typingText.textContent = currentRole.slice(0, charIndex);

    if (charIndex === currentRole.length) {
      deleting = true;
      typingTimer = window.setTimeout(typeLoop, 1400);
      return;
    }
  } else {
    charIndex -= 1;
    typingText.textContent = currentRole.slice(0, charIndex);

    if (charIndex === 0) {
      deleting = false;
      roleIndex = (roleIndex + 1) % roles.length;
    }
  }

  typingTimer = window.setTimeout(typeLoop, deleting ? 38 : 72);
}

function applyLanguage(language) {
  currentLanguage = language;
  const copy = translations[language];
  roles = roleSets[currentLanguage];
  roleIndex = 0;
  charIndex = 0;
  deleting = false;

  document.documentElement.lang = currentLanguage;
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.dataset.i18n;
    if (copy[key]) {
      element.textContent = copy[key];
    }
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    const key = element.dataset.i18nPlaceholder;
    if (copy[key]) {
      element.placeholder = copy[key];
    }
  });

  document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
    element.setAttribute("aria-label", copy[element.dataset.i18nAriaLabel]);
  });

  const menuLabel = menuToggle.getAttribute("aria-expanded") === "true" ? "nav.closeMenu" : "nav.openMenu";
  menuToggle.setAttribute("aria-label", copy[menuLabel]);
  langToggle.textContent = currentLanguage === "tr" ? "EN" : "TR";

  window.clearTimeout(typingTimer);
  if (prefersReducedMotion) {
    typingText.textContent = roles[0];
  } else {
    typeLoop();
  }
}

function getSavedLanguage() {
  try {
    return window.localStorage.getItem(languageStorageKey) === "en" ? "en" : "tr";
  } catch {
    return "tr";
  }
}

langToggle.addEventListener("click", () => {
  applyLanguage(currentLanguage === "tr" ? "en" : "tr");
  try {
    window.localStorage.setItem(languageStorageKey, currentLanguage);
  } catch {
    // Language switching still works when the browser blocks storage.
  }
});

applyLanguage(getSavedLanguage());
langToggle.hidden = false;

// Fade after loading, with a time limit for a slow resource.
const dismissLoader = () => loader.classList.add("hidden");
const loaderTimeout = window.setTimeout(dismissLoader, 5000);
window.addEventListener("load", () => {
  window.setTimeout(() => {
    window.clearTimeout(loaderTimeout);
    dismissLoader();
  }, 1200);
}, { once: true });
loader.hidden = false;

// Mobile navigation toggle with accessible expanded state.
function setMenuOpen(isOpen) {
  navPanel.classList.toggle("open", isOpen);
  menuToggle.setAttribute("aria-expanded", String(isOpen));
  menuToggle.setAttribute(
    "aria-label",
    translations[currentLanguage][isOpen ? "nav.closeMenu" : "nav.openMenu"]
  );
}

menuToggle.addEventListener("click", () => {
  setMenuOpen(!navPanel.classList.contains("open"));
});

navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    setMenuOpen(false);
  });
});

siteHeader.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && navPanel.classList.contains("open")) {
    setMenuOpen(false);
    menuToggle.focus();
  }
});

siteHeader.classList.add("menu-ready");
menuToggle.hidden = false;

// Intersection observer handles reveal animations and active nav state.
if ("IntersectionObserver" in window) {
  if (!prefersReducedMotion) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );

    document.querySelectorAll(".reveal").forEach((element) => revealObserver.observe(element));
  }

  const sectionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;

        const activeLink = document.querySelector(`.nav-link[href="#${entry.target.id}"]`);
        navLinks.forEach((link) => link.classList.toggle("active", link === activeLink));
      });
    },
    { rootMargin: "-45% 0px -45% 0px", threshold: 0 }
  );

  document.querySelectorAll("main section[id]").forEach((section) => sectionObserver.observe(section));
}

// Touch-friendly skill cards: desktop flips on hover, mobile and keyboard can toggle.
document.querySelectorAll(".skill-card").forEach((card) => {
  card.addEventListener("click", () => {
    card.classList.toggle("flipped");
  });

  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      card.classList.toggle("flipped");
    }
  });

  card.classList.add("skill-interactive");
  card.tabIndex = 0;
});

// Animated counters start once the stats section becomes visible.
function animateCounter(counter) {
  const target = Number(counter.dataset.count);
  const prefix = counter.dataset.prefix || "";
  const suffix = counter.dataset.suffix || "";
  const duration = 1500;
  const startTime = performance.now();

  function updateCounter(currentTime) {
    const progress = Math.min((currentTime - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const value = Math.floor(eased * target);

    counter.textContent = `${prefix}${value}${suffix}`;

    if (progress < 1) {
      requestAnimationFrame(updateCounter);
    } else {
      counter.textContent = `${prefix}${target}${suffix}`;
    }
  }

  requestAnimationFrame(updateCounter);
}

const statsSection = document.querySelector(".stats");
if (statsSection && "IntersectionObserver" in window && !prefersReducedMotion) {
  const statsObserver = new IntersectionObserver(
    (entries, observer) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        statsSection.querySelectorAll("[data-count]").forEach(animateCounter);
      }
    },
    { threshold: 0.35 }
  );
  statsObserver.observe(statsSection);
}

function showFormMessage(key, color) {
  formMessage.dataset.i18n = key;
  formMessage.textContent = translations[currentLanguage][key];
  formMessage.style.color = color;
}

// Contact form validation and Netlify Forms submission.
contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const message = document.getElementById("message").value.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const submitButton = contactForm.querySelector('button[type="submit"]');

  if (!name || !email || !message) {
    showFormMessage("form.required", "#ff7adf");
    return;
  }

  if (!emailPattern.test(email)) {
    showFormMessage("form.invalidEmail", "#ff7adf");
    return;
  }

  try {
    submitButton.disabled = true;
    showFormMessage("form.sending", "#22f7ff");

    const formData = new FormData(contactForm);

    const response = await fetch(contactForm.action, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: new URLSearchParams(formData).toString()
    });

    if (!response.ok) {
      throw new Error("Netlify form submission failed.");
    }

    showFormMessage("form.success", "#44ffb7");

    contactForm.reset();
  } catch {
    showFormMessage("form.failure", "#ff7adf");
  } finally {
    submitButton.disabled = false;
  }
});
contactForm.noValidate = true;

// Mouse glow and subtle neon triangle parallax.
window.addEventListener("pointermove", (event) => {
  if (prefersReducedMotion) return;

  const { clientX, clientY } = event;

  if (cursorGlow) {
    cursorGlow.style.left = `${clientX}px`;
    cursorGlow.style.top = `${clientY}px`;
  }

  if (heroOrbit) {
    const x = (clientX / window.innerWidth - 0.5) * 18;
    const y = (clientY / window.innerHeight - 0.5) * 18;
    heroOrbit.style.transform = `translate(${x}px, ${y}px)`;
  }
});

// Project cards get a small 3D tilt on precise pointers.
document.querySelectorAll(".project-card").forEach((card) => {
  card.addEventListener("pointermove", (event) => {
    if (prefersReducedMotion || window.matchMedia("(pointer: coarse)").matches) return;

    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const rotateX = ((y / rect.height) - 0.5) * -8;
    const rotateY = ((x / rect.width) - 0.5) * 8;

    card.style.transform = `rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`;
  });

  card.addEventListener("pointerleave", () => {
    if (prefersReducedMotion) return;

    card.style.transform = "rotateX(0deg) rotateY(0deg) translateY(0)";
  });
});
