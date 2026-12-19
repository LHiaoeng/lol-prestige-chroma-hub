import { SITE } from "./site";
import { lolCosmeticCatalogs } from "../domain/lol-cosmetics";
import { blogArticles } from "../blog/articles";
import {
  SITE_LOCALES,
  alternateUrls,
  localizedPath,
  type Locale,
} from "../i18n/config";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function page(
  pathname: string,
  locale: Locale,
  image?: { location: string; title: string },
  lastModified?: string,
): string {
  const location = new URL(
    localizedPath(locale, pathname),
    SITE.origin,
  ).toString();
  const imageXml = image
    ? `<image:image><image:loc>${escapeXml(image.location)}</image:loc><image:title>${escapeXml(image.title)}</image:title></image:image>`
    : "";
  const lastModifiedXml = lastModified
    ? `<lastmod>${escapeXml(lastModified)}</lastmod>`
    : "";
  const alternateXml = alternateUrls(pathname)
    .map(
      (alternate) =>
        `<xhtml:link rel="alternate" hreflang="${alternate.hreflang}" href="${escapeXml(alternate.url)}"/>`,
    )
    .join("");
  return `<url><loc>${escapeXml(location)}</loc>${lastModifiedXml}${alternateXml}${imageXml}</url>`;
}

/** Sitemap contains stable editorial pages and runtime directory shells, never runtime entities. */
export function renderSitemap(): string {
  const crawlablePaths = [
    "/",
    "/prestige-chromas/",
    "/about/",
    "/privacy/",
    "/terms/",
    "/contact/",
    "/blog/",
    "/champions/",
    "/skins/",
    "/skinlines/",
    "/universes/",
    "/pbe-additions/",
    ...lolCosmeticCatalogs.map(({ slug }) => `/${slug}/`),
    "/tft/companions/",
    "/tft/arenas/",
  ];
  const fixed = SITE_LOCALES.flatMap((locale) => [
    ...crawlablePaths.map((pathname) => page(pathname, locale)),
    ...blogArticles.map((article) =>
      page(
        article.href,
        locale,
        {
          location: new URL(article.coverUrl, SITE.origin).toString(),
          title: locale === "zh-cn" ? article.coverAltZh : article.coverAltEn,
        },
        article.publishedAt,
      ),
    ),
  ]);
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:xhtml="http://www.w3.org/1999/xhtml">${fixed.join("")}</urlset>`;
}
