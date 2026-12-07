import { randomUUID } from "node:crypto";
import taxonomy from "../../Semih-Portfolio/blog/taxonomy.js";
import sanitizeHtml from "./sanitizer.generated.mjs";

const { categories, formats, notesCategory } = taxonomy;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const istanbulDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export class HttpError extends Error {
  constructor(status, message, headers = {}) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

export function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function requireSlug(value) {
  if (typeof value !== "string" || value.length > 100 || !slugPattern.test(value)) {
    throw new HttpError(400, "Yazı adresi geçersiz.");
  }
  return value;
}

export function slugFor(title) {
  const slug = title.toLocaleLowerCase("tr").normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ı/g, "i")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 100)
    .replace(/^-|-$/g, "");
  return slug || "yazi-" + randomUUID().slice(0, 8);
}

export function issueDate(now) {
  const { year, month, day } = Object.fromEntries(
    istanbulDate.formatToParts(now).map(({ type, value }) => [type, value])
  );
  return [year, month, day].join("-");
}

export function publicSummary(post) {
  const { slug, title, summary, category, format, language, date, publishedAt, updatedAt } = post;
  return { slug, title, summary, category, format, language, date, publishedAt, updatedAt };
}

function plainField(value, max, label, required = false) {
  if (value == null && !required) return "";
  if (typeof value !== "string") throw new HttpError(400, label + " alanı geçersiz.");
  const text = value.trim();
  if ((required && !text) || text.length > max) {
    throw new HttpError(400, label + " alanı geçersiz.");
  }
  return text;
}

function anchor(_tag, attributes) {
  const href = attributes.href?.trim();
  const internal = href?.startsWith("#") || (href?.startsWith("/") && !href.startsWith("//"));
  const external = /^(https?:\/\/|mailto:)/i.test(href ?? "") && URL.canParse(href);
  const safe = href && !/[\x00-\x20\x7f\\]/.test(href) && (internal || external);
  return { tagName: "a", attribs: safe ? { href } : {} };
}

function tableCell(tagName, attributes) {
  const attribs = {};
  for (const name of ["colspan", "rowspan"]) {
    if (/^(?:[1-9]|1[0-9]|20)$/.test(attributes[name] ?? "")) attribs[name] = attributes[name];
  }
  if (tagName === "th" && ["col", "row", "colgroup", "rowgroup"].includes(attributes.scope)) {
    attribs.scope = attributes.scope;
  }
  return { tagName, attribs };
}

const cleanOptions = {
  allowedTags: [
    "div", "p", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "pre", "code", "strong",
    "b", "em", "i", "a", "br", "hr", "s", "del", "table", "thead", "tbody", "tfoot", "tr", "th", "td",
  ],
  allowedAttributes: { a: ["href"], th: ["colspan", "rowspan", "scope"], td: ["colspan", "rowspan"] },
  allowedSchemes: ["http", "https", "mailto"],
  allowProtocolRelative: false,
  transformTags: { a: anchor, h1: "h2", h5: "h4", h6: "h4", th: tableCell, td: tableCell },
};

export function validatePost(input) {
  if (!isRecord(input)) throw new HttpError(400, "Yazı bilgileri geçersiz.");

  const title = plainField(input.title, 160, "Başlık", true);
  const summary = plainField(input.summary, 360, "Özet");
  const category = input.category;
  const format = input.format ?? "";
  const language = input.language ?? "tr";

  if (typeof category !== "string" || !Object.hasOwn(categories, category)) {
    throw new HttpError(400, "Bir kategori seçin.");
  }
  if (typeof format !== "string" || (format && (category !== notesCategory || !Object.hasOwn(formats, format)))) {
    throw new HttpError(400, "Yazı biçimi seçilen kategoriye uygun değil.");
  }
  if (language !== "tr" && language !== "en") throw new HttpError(400, "Yazı dili geçersiz.");
  if (typeof input.contentHtml !== "string" || input.contentHtml.length > 200_000) {
    throw new HttpError(400, "Yazı metni geçersiz veya çok uzun.");
  }

  const contentHtml = sanitizeHtml(input.contentHtml, cleanOptions).trim();
  const text = sanitizeHtml(contentHtml, { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;|&#160;|&#xa0;|[\u00ad\u200b-\u200d\ufeff]/gi, "").trim();
  if (!text) throw new HttpError(400, "Yazı metnini girin.");
  return { title, summary, category, format, language, contentHtml };
}
