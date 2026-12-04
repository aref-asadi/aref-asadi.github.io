import fs from "node:fs";
import path from "node:path";

const SITE_URL = "https://aref-asadi.github.io";
const BLOG_DIR = path.resolve("blog");
const POSTS_DIR = path.resolve("posts");

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeXml(str) {
  return escapeHtml(str).replace(/'/g, "&apos;");
}

function renderInlineMarkdown(text) {
  let s = escapeHtml(text);
  const tokens = [];
  const stash = (html) => {
    const id = tokens.length;
    tokens.push(html);
    return `\u0000T${id}\u0000`;
  };

  // 1. Protect inline code first so underscores/asterisks inside code are never formatted
  s = s.replace(/`([^`]+)`/g, (_, code) => stash(`<code>${code}</code>`));

  // 2. Protect images
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, url) => {
    const fixedUrl = url.startsWith("/assets/") ? `..${url}` : url;
    return stash(`<img src="${fixedUrl}" alt="${alt}" loading="lazy">`);
  });

  // 3. Protect links (format bold/italic only inside link text safely, never inside URL or attributes)
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    let formattedLabel = label.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    formattedLabel = formattedLabel.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "<em>$1</em>");
    const isHandle = /^@[A-Za-z0-9_]+$/.test(label.trim());
    const dirAttr = isHandle ? ' dir="ltr"' : "";
    return stash(`<a href="${url}" target="_blank" rel="noopener noreferrer"${dirAttr}>${formattedLabel}</a>`);
  });

  // 4. Apply bold and italic only outside protected tokens, and never on intra-word underscores
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "<em>$1</em>");
  s = s.replace(/(?<![\p{L}\p{N}_])_([^_\n]+)_(?![\p{L}\p{N}_])/gu, "<em>$1</em>");

  // 5. Restore stashed HTML tokens
  s = s.replace(/\u0000T(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || "");
  return s;
}

function renderMarkdown(md) {
  if (!md) return "";
  const lines = String(md).replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeList();
      continue;
    }
    if (line.startsWith("### ")) {
      closeList();
      out.push(`<h3>${renderInlineMarkdown(line.slice(4))}</h3>`);
    } else if (line.startsWith("## ")) {
      closeList();
      out.push(`<h2>${renderInlineMarkdown(line.slice(3))}</h2>`);
    } else if (line.startsWith("> ")) {
      closeList();
      out.push(`<blockquote>${renderInlineMarkdown(line.slice(2))}</blockquote>`);
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${renderInlineMarkdown(line.slice(2))}</li>`);
    } else {
      closeList();
      out.push(`<p>${renderInlineMarkdown(line)}</p>`);
    }
  }
  closeList();
  return out.join("\n            ");
}

function makeExcerpt(post, isFa) {
  const explicit = isFa ? post.summary_fa : post.summary_en;
  if (explicit) return explicit;
  const raw = (isFa ? post.body_fa : post.body_en) || "";
  const plain = raw.replace(/[#>*_`[\]()]/g, "").trim();
  return plain.length > 160 ? plain.slice(0, 160) + "…" : plain;
}

function buildPostHtml(post) {
  const titleEn = post.title_en || post.title_fa || post.slug;
  const titleFa = post.title_fa || titleEn;
  const descFa = makeExcerpt(post, true);
  const descEn = makeExcerpt(post, false);
  const canonical = `${SITE_URL}/posts/${encodeURIComponent(post.slug)}.html`;
  const keywords = post.keywords || "Aref Asadi, عارف اسدی, HealthTech, Pharmacy, AI";
  const coverUrl = post.cover_image
    ? post.cover_image.startsWith("http")
      ? post.cover_image
      : `${SITE_URL}${post.cover_image.startsWith("/") ? "" : "/"}${post.cover_image}`
    : "";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: titleFa,
    alternativeHeadline: titleEn,
    description: descFa || descEn,
    datePublished: post.date || undefined,
    inLanguage: ["fa", "en"],
    author: { "@type": "Person", name: "Aref Asadi", alternateName: "عارف اسدی", url: `${SITE_URL}/` },
    publisher: { "@type": "Person", name: "Aref Asadi" },
    mainEntityOfPage: canonical,
    ...(coverUrl ? { image: coverUrl } : {}),
  };

  return `<!DOCTYPE html>
<html lang="en" dir="ltr" data-theme="light" data-base-path="../">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(titleFa)} — Aref Asadi</title>
  <meta name="description" content="${escapeHtml(descFa || descEn)}">
  <meta name="keywords" content="${escapeHtml(keywords)}">
  <meta name="author" content="Aref Asadi">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Aref Asadi">
  <meta property="og:title" content="${escapeHtml(titleFa)} — Aref Asadi">
  <meta property="og:description" content="${escapeHtml(descFa || descEn)}">
  <meta property="og:url" content="${canonical}">
  ${post.date ? `<meta property="article:published_time" content="${escapeHtml(post.date)}">` : ""}
  ${coverUrl ? `<meta property="og:image" content="${escapeHtml(coverUrl)}">` : ""}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(titleFa)} — Aref Asadi">
  <meta name="twitter:description" content="${escapeHtml(descFa || descEn)}">
  <script type="application/ld+json">
  ${JSON.stringify(jsonLd, null, 2)}
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Vazirmatn:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/style.css">
</head>
<body>
  <div class="shell">
    <div class="sticky-top">
      <div class="topline">
        <span class="topline-label"><span class="en">A small corner of the web</span><span class="fa">گوشه‌ای کوچک از وب</span></span>
        <div class="controls">
          <button id="theme-toggle" type="button" aria-pressed="false"><span class="en">Dark</span><span class="fa">تاریک</span></button>
          <button id="language-toggle" type="button" lang="fa" aria-label="Switch language">فارسی</button>
        </div>
      </div>

      <header class="top-nav-wrap">
        <div class="brand-row">
          <a class="site-brand" href="../index.html"><span class="en">Aref Asadi</span><span class="fa">عارف اسدی</span></a>
          <span class="muted" style="font-size: 11px;"><span class="en">Robat Karim, Tehran</span><span class="fa">رباط کریم، تهران</span></span>
        </div>
        <nav class="nav-bar" aria-label="Site navigation">
          <a href="../index.html"><span class="en">Home</span><span class="fa">خانه</span></a>
          <a href="../blog.html"><span class="en">Blog</span><span class="fa">وبلاگ</span></a>
          <a href="../about.html"><span class="en">About</span><span class="fa">درباره من</span></a>
          <a href="../contact.html"><span class="en">Contact</span><span class="fa">ارتباط با من</span></a>
        </nav>
      </header>
    </div>

    <main class="pg-main">
      <article data-post-slug="${escapeHtml(post.slug)}">
        <header class="page-header">
          <h1><span class="en">${escapeHtml(titleEn)}</span><span class="fa">${escapeHtml(titleFa)}</span></h1>
          <p class="subtitle">
            <time datetime="${escapeHtml(post.date)}" id="post-date-display">${escapeHtml(post.date)}</time>
          </p>
          <div id="post-meta-bar" class="post-meta-bar"></div>
        </header>

        <div id="post-toc-container"></div>

        <div class="essay-body">
          <div class="en">
            ${renderMarkdown(post.body_en)}
          </div>
          <div class="fa">
            ${renderMarkdown(post.body_fa)}
          </div>
        </div>

        <section id="post-engage-root" class="engage-box" aria-label="Post engagement"></section>
        <nav id="post-prev-next" class="post-nav-links" aria-label="Post navigation"></nav>
      </article>
    </main>

    <footer class="site-footer">
      <span><a href="../blog.html"><span class="en">← All posts</span><span class="fa">همه نوشته‌ها →</span></a></span>
      <span><a href="../about.html"><span class="en">About</span><span class="fa">درباره من</span></a></span>
    </footer>
  </div>

  <script src="../assets/app.js"></script>
  <script src="../assets/blog-engage.js"></script>
  <script>
    (function () {
      const el = document.getElementById("post-date-display");
      function syncDate() {
        if (!el || !window.SiteBlog) return;
        const isFa = document.documentElement.lang === "fa";
        el.textContent = window.SiteBlog.formatDisplayDate(el.getAttribute("datetime"), isFa);
      }
      syncDate();
      window.addEventListener("site:languagechange", syncDate);
    })();
  </script>
</body>
</html>
`;
}

function main() {
  fs.mkdirSync(POSTS_DIR, { recursive: true });
  const files = fs
    .readdirSync(BLOG_DIR)
    .filter((f) => f.endsWith(".json") && f !== "index.json");

  const posts = [];
  for (const file of files) {
    const slug = file.replace(/\.json$/, "");
    const raw = fs.readFileSync(path.join(BLOG_DIR, file), "utf8");
    const data = JSON.parse(raw);
    if (data.published === false) continue;

    const post = {
      slug,
      title_en: data.title_en || data.title_fa || slug,
      title_fa: data.title_fa || data.title_en || slug,
      date: data.date || "",
      published: true,
      category: data.category || "Essay",
      summary_en: data.summary_en || "",
      summary_fa: data.summary_fa || "",
      keywords: data.keywords || "",
      cover_image: data.cover_image || "",
      body_en: data.body_en || "",
      body_fa: data.body_fa || "",
      static_url: `posts/${slug}.html`,
    };
    posts.push(post);
    fs.writeFileSync(path.join(POSTS_DIR, `${slug}.html`), buildPostHtml(post), "utf8");
  }

  posts.sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  const indexData = posts.map(({ body_en, body_fa, ...meta }) => meta);
  fs.writeFileSync(path.join(BLOG_DIR, "index.json"), JSON.stringify(indexData, null, 2) + "\n", "utf8");

  const today = new Date().toISOString().slice(0, 10);
  const staticPages = [
    { loc: "/", priority: "1.0" },
    { loc: "/blog.html", priority: "0.9" },
    { loc: "/about.html", priority: "0.9" },
    { loc: "/contact.html", priority: "0.7" },
  ];

  const sitemapUrls = [
    ...staticPages.map(
      (p) => `  <url>\n    <loc>${SITE_URL}${p.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${p.priority}</priority>\n  </url>`
    ),
    ...posts.map(
      (p) =>
        `  <url>\n    <loc>${SITE_URL}/posts/${encodeURIComponent(p.slug)}.html</loc>\n    <lastmod>${p.date || today}</lastmod>\n    <priority>0.9</priority>\n  </url>`
    ),
  ].join("\n");

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapUrls}\n</urlset>\n`;
  fs.writeFileSync(path.resolve("sitemap.xml"), sitemap, "utf8");

  const feedItems = posts
    .map((p) => {
      const link = `${SITE_URL}/posts/${encodeURIComponent(p.slug)}.html`;
      const pubDate = p.date ? new Date(`${p.date}T00:00:00Z`).toUTCString() : new Date().toUTCString();
      return `    <item>
      <title>${escapeXml(p.title_fa || p.title_en)}</title>
      <link>${link}</link>
      <guid>${link}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(makeExcerpt(p, true) || makeExcerpt(p, false))}</description>
    </item>`;
    })
    .join("\n");

  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Aref Asadi — Blog &amp; Notes</title>
    <link>${SITE_URL}/blog.html</link>
    <description>Personal blog and essays by Aref Asadi on clinical pharmacy, HealthTech, AI, startups, and software.</description>
    <language>fa</language>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />
${feedItems}
  </channel>
</rss>
`;
  fs.writeFileSync(path.resolve("feed.xml"), feed, "utf8");

  console.log(`Generated ${posts.length} static SEO post page(s), blog/index.json, sitemap.xml, and feed.xml.`);
}

main();
