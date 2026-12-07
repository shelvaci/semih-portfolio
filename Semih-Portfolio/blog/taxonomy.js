const blogTaxonomy = {
  categories: {
    sohbet: { tr: "Sohbet", en: "Conversations" },
    "uygulama-notlari": { tr: "Uygulama Notları", en: "Practical Notes" },
    "vaka-incelemeleri": { tr: "Vaka İncelemeleri", en: "Case Studies" },
  },
  formats: {
    "nasil-cozdum": { tr: "Nasıl çözdüm?", en: "How I solved it" },
    "nasil-ogrendim": { tr: "Nasıl öğrendim?", en: "How I learned it" },
    "konu-ozeti": { tr: "Konu özeti", en: "Topic overview" },
    "pratik-ipucu": { tr: "Pratik ipucu", en: "Practical tip" },
  },
  notesCategory: "uygulama-notlari",
  caseCategory: "vaka-incelemeleri",
};

if (typeof module === "object" && module.exports) {
  module.exports = blogTaxonomy;
} else {
  window.portfolioBlogTaxonomy = blogTaxonomy;
}
