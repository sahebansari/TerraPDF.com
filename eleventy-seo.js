/**
 * Build-time SEO helpers (used by .eleventy.js).
 *
 * Structured data is generated from the rendered page so it cannot drift from
 * what visitors see:
 *   - FAQPage:        the <h3> questions and their answers on /faq/
 *   - BreadcrumbList: the visible <nav class="breadcrumb"> on every inner page
 */

const ORIGIN = "https://terrapdf.com";

const NAMED_ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
  mdash: "—", ndash: "–", hellip: "…", middot: "·",
  rarr: "→", larr: "←", times: "×",
};

function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, n) => (NAMED_ENTITIES[n.toLowerCase()] !== undefined ? NAMED_ENTITIES[n.toLowerCase()] : m));
}

function textOf(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

// JSON that is safe inside a <script> element
function safeJson(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/** Fills <script id="faq-jsonld"> from the question/answer pairs on the page. */
function faqJsonLd(content) {
  const marker = /<script type="application\/ld\+json" id="faq-jsonld">[\s\S]*?<\/script>/;
  if (!marker.test(content)) return content;

  const mainStart = content.indexOf("<main");
  const mainEnd = content.indexOf("</main>");
  const main = content.slice(mainStart === -1 ? 0 : mainStart, mainEnd === -1 ? content.length : mainEnd);

  const entities = [];
  const parts = main.split(/<h3\b[^>]*>/).slice(1);
  for (const part of parts) {
    const close = part.indexOf("</h3>");
    if (close === -1) continue;
    const question = textOf(part.slice(0, close));
    // the answer runs until the next heading or the end of the section
    let answerHtml = part.slice(close + 5);
    const stop = answerHtml.search(/<h2\b|<\/div>/);
    if (stop !== -1) answerHtml = answerHtml.slice(0, stop);
    const answer = textOf(answerHtml);
    if (question && answer) {
      entities.push({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      });
    }
  }
  if (!entities.length) return content.replace(marker, "");

  const json = safeJson({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: entities });
  return content.replace(marker, () => '<script type="application/ld+json">' + json + "</script>");
}

/** Adds a BreadcrumbList built from the page's visible breadcrumb. */
function breadcrumbJsonLd(content, canonicalUrl) {
  const nav = /<nav class="breadcrumb"[^>]*>([\s\S]*?)<\/nav>/.exec(content);
  if (!nav) return content;

  const items = [];
  const re = /<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>|<span aria-current="page">([\s\S]*?)<\/span>/g;
  let m;
  while ((m = re.exec(nav[1]))) {
    if (m[1] !== undefined) {
      const href = m[1].startsWith("http") ? m[1] : ORIGIN + m[1];
      items.push({ name: textOf(m[2]), item: href });
    } else {
      items.push({ name: textOf(m[3]), item: canonicalUrl });
    }
  }
  if (items.length < 2) return content;

  const json = safeJson({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.item })),
  });
  return content.replace("</head>", '<script type="application/ld+json">' + json + "</script>\n</head>");
}

module.exports = { faqJsonLd, breadcrumbJsonLd, ORIGIN };
