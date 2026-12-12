const fs = require("fs");
const path = require("path");
const seo = require("./eleventy-seo.js");

module.exports = function(eleventyConfig) {
  // Passthrough copy for static assets
  eleventyConfig.addPassthroughCopy("css");
  eleventyConfig.addPassthroughCopy("js");
  eleventyConfig.addPassthroughCopy("images");
  eleventyConfig.addPassthroughCopy("samples");
  eleventyConfig.addPassthroughCopy("sample-codes");
  // Browsers request /favicon.ico regardless of the <link> tags
  eleventyConfig.addPassthroughCopy({"images/favicon/favicon.ico": "favicon.ico"});
  eleventyConfig.addPassthroughCopy({"robots.txt": "robots.txt"});
  eleventyConfig.addPassthroughCopy({"fadaf02a8f60aa45b5defad2f2eb83eb.txt": "fadaf02a8f60aa45b5defad2f2eb83eb.txt"}); // IndexNow ownership key
  eleventyConfig.addPassthroughCopy("LICENSE");

  // Markdown tables: emit <th scope="col"> for accessibility (WCAG H63).
  // markdown-it only produces <th> from the header row, so "col" is always correct.
  function addThScope(md) {
    md.renderer.rules.th_open = function(tokens, idx, options, env, self) {
      tokens[idx].attrSet("scope", "col");
      return self.renderToken(tokens, idx, options);
    };
    return md;
  }

  // Markdown headings: assign a GitHub-style slug id to every heading, so
  // in-page anchors (TOCs, "see X below" cross-references) have something
  // to point at. markdown-it doesn't do this itself.
  function addHeadingIds(md) {
    const seenByTokens = new WeakMap();

    function slugify(text) {
      return String(text)
        .toLowerCase()
        .replace(/`/g, "")
        .replace(/[^\w\s-]/g, "")
        .trim()
        .replace(/[\s_]+/g, "-")
        .replace(/-+/g, "-");
    }

    md.renderer.rules.heading_open = function(tokens, idx, options, env, self) {
      const inlineToken = tokens[idx + 1];
      const text = inlineToken && inlineToken.type === "inline" ? inlineToken.content : "";
      let slug = slugify(text) || "section";
      // IDs must begin with a letter (headings like "[1.5.1] - 2026-07-10"
      // or "1. Create an account" would otherwise slugify to a leading digit).
      if (!/^[a-z]/.test(slug)) {
        slug = "section-" + slug;
      }

      let seen = seenByTokens.get(tokens);
      if (!seen) {
        seen = new Map();
        seenByTokens.set(tokens, seen);
      }
      const count = seen.get(slug) || 0;
      seen.set(slug, count + 1);
      if (count > 0) slug = `${slug}-${count + 1}`;

      tokens[idx].attrSet("id", slug);
      return self.renderToken(tokens, idx, options);
    };
    return md;
  }

  function configureMarkdown(md) {
    return addHeadingIds(addThScope(md));
  }
  eleventyConfig.amendLibrary("md", configureMarkdown);

  // Markdown shortcode for inline markdown
  let markdownIt = require("markdown-it");
  let md = configureMarkdown(markdownIt());
  eleventyConfig.addShortcode("markdown", function(content) {
    return md.render(content);
  });

  function sampleCode(sourceUrl) {
    if (!sourceUrl) {
      return "// No sample source file configured for this page.";
    }

    const relativePath = String(sourceUrl).replace(/^\/+/, "");
    const resolvedPath = path.resolve(__dirname, relativePath);
    const sampleRoot = path.resolve(__dirname, "sample-codes");

    if (!resolvedPath.startsWith(sampleRoot + path.sep)) {
      return `// Invalid sample source path: ${sourceUrl}`;
    }

    try {
      return fs.readFileSync(resolvedPath, "utf8");
    } catch (err) {
      return `// Unable to load sample source code from ${sourceUrl}.`;
    }
  }

  eleventyConfig.addShortcode("sampleCode", sampleCode);
  eleventyConfig.addNunjucksGlobal("sampleCode", sampleCode);

  // Wrap every <pre><code> block in the same editor-window chrome as the
  // homepage showcase panel (titlebar with dots + language label).
  // Skipped: the showcase panel itself (has its own titlebar) and the
  // sample-code modal (its <pre> is sized by the dialog's flex layout).
  const codeWindowLabels = {
    csharp: "C#", cs: "C#", bash: "Terminal", sh: "Terminal", shell: "Terminal",
    console: "Terminal", powershell: "PowerShell", ps1: "PowerShell",
    xml: "XML", html: "HTML", css: "CSS", js: "JavaScript", javascript: "JavaScript",
    json: "JSON", yaml: "YAML", yml: "YAML", text: "Code", plaintext: "Code"
  };

  eleventyConfig.addTransform("codeWindows", function (content) {
    if (!this.page.outputPath || !this.page.outputPath.endsWith(".html")) {
      return content;
    }

    return content.replace(/<pre\b([^>]*)>[\s\S]*?<\/pre>/g, function (block, preAttrs) {
      if (/showcase-pre|sample-code-output/.test(preAttrs)) {
        return block;
      }

      const langMatch = block.match(/<code[^>]*\blanguage-([\w#+-]+)/);
      const lang = langMatch ? langMatch[1].toLowerCase() : null;
      const label = (lang && codeWindowLabels[lang]) ||
        (lang ? lang.charAt(0).toUpperCase() + lang.slice(1) : "Code");

      return '<div class="code-window" data-theme="dark">'
        + '<div class="code-titlebar">'
        + '<span class="dots" aria-hidden="true"><span></span><span></span><span></span></span>'
        + '<span class="code-titlebar-label">' + label + '</span>'
        + '</div>'
        + block
        + '</div>';
    });
  });

  // The docs and sample layouts render the page title as a header band, so the
  // Markdown's own leading <h1> would be a second one: drop it at build time.
  eleventyConfig.addTransform("dedupeH1", function (content) {
    if (!this.page.outputPath || !this.page.outputPath.endsWith(".html")) {
      return content;
    }
    for (const marker of ["class=\"docs-main", "class=\"sample-content\""]) {
      const at = content.indexOf(marker);
      if (at === -1) continue;
      const tagEnd = content.indexOf(">", at);
      const open = content.indexOf("<h1", tagEnd);
      const close = open === -1 ? -1 : content.indexOf("</h1>", open);
      // only when the <h1> is the very first thing inside the container
      if (open === -1 || close === -1 || content.slice(tagEnd + 1, open).trim() !== "") continue;
      content = content.slice(0, open) + content.slice(close + 5);
    }
    return content;
  });

  // "On this page" outline for documentation pages: collects the <h2>s of the
  // rendered page (heading ids come from addHeadingIds above) and fills the
  // placeholder in the docs layout. Pages with fewer than two headings drop
  // the whole outline.
  eleventyConfig.addTransform("docsToc", function (content) {
    if (!this.page.outputPath || !this.page.outputPath.endsWith(".html")) {
      return content;
    }
    const marker = "<!--DOCS_TOC-->";
    const at = content.indexOf(marker);
    if (at === -1) return content;

    const start = content.indexOf('class="docs-main');
    const region = start === -1 ? "" : content.slice(start, at);
    const items = [];
    const re = /<h2 id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g;
    let m;
    while ((m = re.exec(region))) {
      const label = m[2].replace(/<[^>]+>/g, "").trim();
      if (label) items.push({ id: m[1], label });
    }

    if (items.length < 2) {
      return content.replace(/<aside class="docs-toc"[^>]*>\s*<!--DOCS_TOC-->\s*<\/aside>/, "");
    }
    const list = items.map((i) => '<li><a href="#' + i.id + '">' + i.label + "</a></li>").join("");
    return content.replace(marker, '<p class="docs-toc-title">On this page</p><ul>' + list + "</ul>");
  });

  // Structured data generated from the rendered page (FAQPage, BreadcrumbList)
  eleventyConfig.addTransform("seoJsonLd", function (content) {
    if (!this.page.outputPath || !this.page.outputPath.endsWith(".html")) {
      return content;
    }
    return seo.breadcrumbJsonLd(seo.faqJsonLd(content), seo.ORIGIN + this.page.url);
  });

  // Minify the stylesheet in the production output only; the source stays
  // readable and "serve"/"watch" keep serving it unminified.
  eleventyConfig.on("eleventy.after", ({ runMode }) => {
    if (runMode !== "build") return;
    const file = path.join(__dirname, "_site", "css", "style.css");
    if (!fs.existsSync(file)) return;
    const csso = require("csso");
    const minified = csso.minify(fs.readFileSync(file, "utf8"), { restructure: false }).css;
    fs.writeFileSync(file, minified);
  });

  // security.txt must carry an Expires under a year out; derive it from the
  // build date so a periodic rebuild keeps it valid.
  eleventyConfig.addNunjucksGlobal("securityExpires", new Date(Date.now() + 330 * 24 * 3600 * 1000).toISOString());

  // Build year for the footer copyright (evaluated at build time)
  eleventyConfig.addNunjucksGlobal("buildYear", new Date().getFullYear());

  // Custom filter for startsWith
  eleventyConfig.addNunjucksFilter("startsWith", function(str, prefix) {
    return String(str).startsWith(prefix);
  });

  eleventyConfig.addNunjucksFilter("htmlDateString", function(dateObj) {
    return new Date(dateObj).toISOString().slice(0, 10);
  });

  // Custom filter for active top-level navigation sections
  eleventyConfig.addNunjucksFilter("isActiveNav", function(currentUrl, navUrl) {
    currentUrl = String(currentUrl || "");
    navUrl = String(navUrl || "");

    if (navUrl === "/") {
      return currentUrl === "/";
    }

    return currentUrl === navUrl || currentUrl.startsWith(navUrl);
  });

  return {
    dir: {
      input: "src",
      output: "_site",
      includes: "_includes",
      layouts: "_layouts"
    },
    templateFormats: ["md", "njk", "html"],
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk"
  };
};
