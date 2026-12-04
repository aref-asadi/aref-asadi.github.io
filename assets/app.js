(function () {
  const root = document.documentElement;
  const themeButton = document.getElementById("theme-toggle");
  const languageButton = document.getElementById("language-toggle");

  const BASE_PATH = root.dataset.basePath || "";
  const SITE_URL = "https://aref-asadi.github.io";
  const GITHUB_OWNER = "aref-asadi";
  const GITHUB_REPO = "aref-asadi.github.io";
  const GITHUB_BRANCH = "main";
  const ANALYTICS_NS = "aref-asadi-site-v1";
  const COUNTER_API = "https://api.counterapi.dev/v1";

  function savePreference(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {}
  }

  function readPreference(key) {
    try {
      return localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function setTheme(theme, persist) {
    const isDark = theme === "dark";
    root.dataset.theme = theme;
    if (themeButton) {
      themeButton.setAttribute("aria-pressed", String(isDark));
      themeButton.innerHTML = isDark
        ? '<span class="en">Light</span><span class="fa">روشن</span>'
        : '<span class="en">Dark</span><span class="fa">تاریک</span>';
    }
    if (persist) savePreference("theme", theme);
  }

  function setLanguage(language, persist) {
    const isPersian = language === "fa";
    root.lang = language;
    root.dir = isPersian ? "rtl" : "ltr";
    if (languageButton) {
      languageButton.textContent = isPersian ? "EN" : "فارسی";
      languageButton.lang = isPersian ? "en" : "fa";
      languageButton.setAttribute(
        "aria-label",
        isPersian ? "Switch to English" : "تغییر زبان به فارسی"
      );
    }
    if (persist) savePreference("language", language);
    window.dispatchEvent(new CustomEvent("site:languagechange", { detail: { language } }));
  }

  if (themeButton) {
    themeButton.addEventListener("click", function () {
      const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
      setTheme(nextTheme, true);
    });
  }

  if (languageButton) {
    languageButton.addEventListener("click", function () {
      const nextLanguage = root.lang === "fa" ? "en" : "fa";
      setLanguage(nextLanguage, true);
    });
  }

  const savedTheme = readPreference("theme");
  const savedLanguage = readPreference("language");
  setTheme(savedTheme === "dark" ? "dark" : "light", false);
  setLanguage(savedLanguage === "fa" ? "fa" : "en", false);

  // Highlight active navigation link (Home, Blog, About, Contact)
  const currentPath = window.location.pathname.split("/").pop() || "index.html";
  const isPostPage = currentPath === "post.html" || window.location.pathname.includes("/posts/");
  document.querySelectorAll(".nav-bar a").forEach(function (link) {
    const href = (link.getAttribute("href") || "").replace(/^\.\.\//, "");
    if (href === currentPath || (isPostPage && href === "blog.html")) {
      link.setAttribute("aria-current", "page");
    }
  });

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function linkifyInline(str) {
    return escapeHtml(str)
      .replace(
        /@the_contrarianism/g,
        '<a href="https://t.me/the_contrarianism" target="_blank" rel="noopener noreferrer" dir="ltr">@the_contrarianism</a>'
      )
      .replace(
        /@r_aref_f/g,
        '<a href="https://t.me/r_aref_f" target="_blank" rel="noopener noreferrer" dir="ltr">@r_aref_f</a>'
      )
      .replace(
        /arshid\.tech/g,
        '<a href="https://arshid.tech/" target="_blank" rel="noopener noreferrer" dir="ltr">arshid.tech</a>'
      );
  }

  const CATEGORY_LABELS_FA = {
    Essay: "جستار و یادداشت",
    HealthTech: "سلامت دیجیتال",
    "AI & Software": "هوش مصنوعی و نرم‌افزار",
    Startups: "استارتاپ",
    Pharmacy: "داروسازی",
    Notes: "یادداشت کوتاه",
  };

  function translateCategory(cat, isPersian) {
    if (!cat) return "";
    if (!isPersian) return cat;
    return CATEGORY_LABELS_FA[cat] || cat;
  }

  function formatDisplayDate(dateStr, isPersian) {
    if (!dateStr) return "";
    if (!isPersian) return dateStr;
    const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return dateStr;
    try {
      const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
      return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(d);
    } catch (e) {
      return dateStr;
    }
  }

  function getPostYear(dateStr, isPersian) {
    if (!dateStr) return "";
    const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return String(dateStr).slice(0, 4);
    if (!isPersian) return match[1];
    try {
      const d = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
      return new Intl.DateTimeFormat("fa-IR-u-ca-persian", { year: "numeric" }).format(d);
    } catch (e) {
      return match[1];
    }
  }

  async function fetchJsonSafe(path) {
    try {
      const res = await fetch(`${BASE_PATH}${path}`, { cache: "no-cache" });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  function renderSimpleMarkdown(text) {
    if (!text) return "";
    if (window.marked && typeof window.marked.parse === "function") {
      return window.marked.parse(text);
    }
    return text
      .split(/\n{2,}/)
      .map((block) => {
        const trimmed = block.trim();
        if (trimmed.startsWith("### ")) return `<h3>${escapeHtml(trimmed.slice(4))}</h3>`;
        if (trimmed.startsWith("## ")) return `<h2>${escapeHtml(trimmed.slice(3))}</h2>`;
        if (trimmed.startsWith("> ")) return `<blockquote>${escapeHtml(trimmed.slice(2))}</blockquote>`;
        return `<p>${escapeHtml(trimmed).replace(/\n/g, "<br>")}</p>`;
      })
      .join("");
  }

  function makeExcerpt(post, isPersian) {
    const explicit = isPersian ? post.summary_fa : post.summary_en;
    if (explicit) return explicit;
    const raw = (isPersian ? post.body_fa : post.body_en) || "";
    const plain = raw.replace(/[#>*_`[\]()]/g, "").trim();
    return plain.length > 160 ? plain.slice(0, 160) + "…" : plain;
  }

  function getPostUrl(post) {
    if (post.static_url) return `${BASE_PATH}${post.static_url}`;
    return `${BASE_PATH}post.html?slug=${encodeURIComponent(post.slug)}`;
  }

  async function fetchAllBlogPosts() {
    const cacheKey = "pg_blog_posts_cache_v5";
    const cacheTimeKey = "pg_blog_posts_cache_time_v5";
    const now = Date.now();

    try {
      const cached = sessionStorage.getItem(cacheKey);
      const cachedAt = Number(sessionStorage.getItem(cacheTimeKey) || 0);
      if (cached && now - cachedAt < 180000) {
        return JSON.parse(cached);
      }
    } catch (e) {}

    const staticIndex = await fetchJsonSafe("blog/index.json");
    if (Array.isArray(staticIndex) && staticIndex.length > 0) {
      const posts = staticIndex
        .filter((p) => p && p.published !== false)
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(posts));
        sessionStorage.setItem(cacheTimeKey, String(now));
      } catch (e) {}
      return posts;
    }

    let fileList = [];
    try {
      const apiUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/blog?ref=${GITHUB_BRANCH}`;
      const res = await fetch(apiUrl, { headers: { Accept: "application/vnd.github.v3+json" } });
      if (res.ok) {
        const items = await res.json();
        fileList = items
          .filter((item) => item.type === "file" && item.name.endsWith(".json") && item.name !== "index.json")
          .map((item) => ({
            slug: item.name.replace(/\.json$/, ""),
            path: `blog/${item.name}`,
            downloadUrl: item.download_url,
          }));
      }
    } catch (e) {}

    if (fileList.length === 0) {
      fileList = [{ slug: "university-years", path: "blog/university-years.json", downloadUrl: null }];
    }

    const posts = await Promise.all(
      fileList.map(async function (file) {
        try {
          let r = await fetch(`${BASE_PATH}${file.path}`);
          if (!r.ok && file.downloadUrl) {
            r = await fetch(file.downloadUrl);
          }
          if (!r.ok) return null;
          const data = await r.json();
          if (data.published === false) return null;
          return {
            slug: file.slug,
            title_en: data.title_en || data.title_fa || file.slug,
            title_fa: data.title_fa || data.title_en || file.slug,
            summary_en: data.summary_en || "",
            summary_fa: data.summary_fa || "",
            keywords: data.keywords || "",
            cover_image: data.cover_image || "",
            category: data.category || "Essay",
            date: data.date || "",
            body_en: data.body_en || "",
            body_fa: data.body_fa || "",
            static_url: `posts/${file.slug}.html`,
          };
        } catch (err) {
          return null;
        }
      })
    );

    const validPosts = posts
      .filter(Boolean)
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

    try {
      sessionStorage.setItem(cacheKey, JSON.stringify(validPosts));
      sessionStorage.setItem(cacheTimeKey, String(now));
    } catch (e) {}

    return validPosts;
  }

  function updatePostSeoMeta(post, isPersian) {
    const title = isPersian ? post.title_fa : post.title_en;
    const desc = makeExcerpt(post, isPersian);
    const canonical = `${SITE_URL}/posts/${encodeURIComponent(post.slug)}.html`;

    document.title = `${title} — Aref Asadi`;

    const setMeta = (selector, attr, value) => {
      if (!value) return;
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement("meta");
        if (selector.includes("property=")) {
          el.setAttribute("property", selector.match(/property="([^"]+)"/)[1]);
        } else {
          el.setAttribute("name", selector.match(/name="([^"]+)"/)[1]);
        }
        document.head.appendChild(el);
      }
      el.setAttribute(attr, value);
    };

    setMeta('meta[name="description"]', "content", desc);
    setMeta('meta[name="keywords"]', "content", post.keywords || "Aref Asadi, HealthTech, Pharmacy, AI");
    setMeta('meta[property="og:title"]', "content", `${title} — Aref Asadi`);
    setMeta('meta[property="og:description"]', "content", desc);
    setMeta('meta[property="og:type"]', "content", "article");
    setMeta('meta[property="og:url"]', "content", canonical);
    if (post.cover_image) {
      const imgUrl = post.cover_image.startsWith("http")
        ? post.cover_image
        : `${SITE_URL}${post.cover_image.startsWith("/") ? "" : "/"}${post.cover_image}`;
      setMeta('meta[property="og:image"]', "content", imgUrl);
    }

    let canonicalEl = document.querySelector('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement("link");
      canonicalEl.setAttribute("rel", "canonical");
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute("href", canonical);

    const existingLd = document.getElementById("dynamic-post-jsonld");
    if (existingLd) existingLd.remove();
    const ld = document.createElement("script");
    ld.id = "dynamic-post-jsonld";
    ld.type = "application/ld+json";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: title,
      description: desc,
      datePublished: post.date || undefined,
      inLanguage: isPersian ? "fa" : "en",
      author: {
        "@type": "Person",
        name: "Aref Asadi",
        url: SITE_URL,
      },
      mainEntityOfPage: canonical,
    });
    document.head.appendChild(ld);
  }

  // Lightweight privacy-friendly site analytics engine
  function sanitizeKey(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_")
      .replace(/_+/g, "_")
      .slice(0, 60);
  }

  function isAnalyticsIgnored() {
    try {
      return (
        window.location.pathname.includes("/admin/") ||
        localStorage.getItem("site_analytics_ignore") === "1"
      );
    } catch (e) {
      return false;
    }
  }

  async function counterHit(key) {
    if (!key || isAnalyticsIgnored()) return null;
    try {
      const res = await fetch(`${COUNTER_API}/${ANALYTICS_NS}/${sanitizeKey(key)}/up`, {
        method: "GET",
        mode: "cors",
      });
      if (!res.ok) return null;
      const data = await res.json();
      return typeof data.count === "number" ? data.count : null;
    } catch (e) {
      return null;
    }
  }

  async function counterDown(key) {
    if (!key || isAnalyticsIgnored()) return null;
    try {
      const res = await fetch(`${COUNTER_API}/${ANALYTICS_NS}/${sanitizeKey(key)}/down`, {
        method: "GET",
        mode: "cors",
      });
      if (!res.ok) return null;
      const data = await res.json();
      return typeof data.count === "number" ? data.count : null;
    } catch (e) {
      return null;
    }
  }

  async function counterGet(key) {
    if (!key) return 0;
    try {
      const res = await fetch(`${COUNTER_API}/${ANALYTICS_NS}/${sanitizeKey(key)}/`, {
        method: "GET",
        mode: "cors",
      });
      if (!res.ok) return 0;
      const data = await res.json();
      return typeof data.count === "number" ? data.count : 0;
    } catch (e) {
      return 0;
    }
  }

  function detectReferrerBucket() {
    const ref = (document.referrer || "").toLowerCase();
    if (!ref || ref.includes(window.location.hostname)) return "direct";
    if (ref.includes("google.") || ref.includes("bing.") || ref.includes("duckduckgo.")) return "google";
    if (ref.includes("t.me") || ref.includes("telegram")) return "telegram";
    if (ref.includes("github.")) return "github";
    if (ref.includes("linkedin.")) return "linkedin";
    return "other";
  }

  function detectDeviceBucket() {
    const w = window.innerWidth || 1024;
    const ua = navigator.userAgent || "";
    if (/ipad|tablet/i.test(ua) || (w >= 640 && w <= 1024 && /android|mobile/i.test(ua))) return "tablet";
    if (/mobi|android|iphone/i.test(ua) || w < 640) return "mobile";
    return "desktop";
  }

  function initSiteAnalytics() {
    if (isAnalyticsIgnored()) return;

    fetchJsonSafe("data/analytics-config.json").then(function (cfg) {
      if (cfg && cfg.goatcounter_code && typeof cfg.goatcounter_code === "string") {
        const code = cfg.goatcounter_code.trim().replace(/[^a-zA-Z0-9_-]/g, "");
        if (code) {
          const s = document.createElement("script");
          s.async = true;
          s.dataset.goatcounter = `https://${code}.goatcounter.com/count`;
          s.src = "https://gc.zgo.at/count.js";
          document.head.appendChild(s);
        }
      }
    });

    counterHit("site_views");
    if (currentPath === "" || currentPath === "index.html") counterHit("page_home");
    else if (currentPath === "blog.html") counterHit("page_blog");
    else if (currentPath === "about.html") counterHit("page_about");
    else if (currentPath === "contact.html") counterHit("page_contact");
    else if (isPostPage) counterHit("page_post");

    try {
      if (!sessionStorage.getItem("site_analytics_session_v1")) {
        sessionStorage.setItem("site_analytics_session_v1", "1");
        counterHit(root.lang === "fa" ? "lang_fa" : "lang_en");
        counterHit(`dev_${detectDeviceBucket()}`);
        counterHit(root.dataset.theme === "dark" ? "theme_dark" : "theme_light");
        counterHit(`ref_${detectReferrerBucket()}`);
      }
    } catch (e) {}
  }

  // Hydrate CMS-managed pages dynamically from data/*.json
  async function hydrateCmsPages() {
    const homeBio = document.getElementById("home-bio-container");
    if (homeBio) {
      const profile = await fetchJsonSafe("data/profile.json");
      if (profile && Array.isArray(profile.home_paragraphs) && profile.home_paragraphs.length) {
        homeBio.innerHTML = profile.home_paragraphs
          .map(
            (p) =>
              `<p><span class="en">${linkifyInline(p.en)}</span><span class="fa">${linkifyInline(p.fa)}</span></p>`
          )
          .join("");
      }
    }

    const aboutBio = document.getElementById("about-bio-container");
    if (aboutBio) {
      const profile = await fetchJsonSafe("data/profile.json");
      if (profile && (profile.about_bio_en || profile.about_bio_fa)) {
        aboutBio.innerHTML = `<p><span class="en">${linkifyInline(profile.about_bio_en)}</span><span class="fa">${linkifyInline(profile.about_bio_fa)}</span></p>`;
      }
    }

    const workList = document.getElementById("work-experience-list");
    const volList = document.getElementById("volunteer-list");
    if (workList || volList) {
      const exp = await fetchJsonSafe("data/experience.json");
      if (exp) {
        if (workList && Array.isArray(exp.work)) {
          workList.innerHTML = exp.work
            .map((item) => {
              const bEn = item.bullets_en || [];
              const bFa = item.bullets_fa || [];
              const maxLen = Math.max(bEn.length, bFa.length);
              let bodyHtml = "";
              if (maxLen === 1) {
                bodyHtml = `<p><span class="en">${escapeHtml(bEn[0] || "")}</span><span class="fa">${escapeHtml(bFa[0] || "")}</span></p>`;
              } else if (maxLen > 1) {
                bodyHtml =
                  "<ul>" +
                  Array.from({ length: maxLen })
                    .map(
                      (_, i) =>
                        `<li><span class="en">${escapeHtml(bEn[i] || "")}</span><span class="fa">${escapeHtml(bFa[i] || "")}</span></li>`
                    )
                    .join("") +
                  "</ul>";
              }
              return `
                <div class="entry">
                  <div class="entry-head">
                    <h3><span class="en">${escapeHtml(item.role_en)} · ${escapeHtml(item.company_en)}</span><span class="fa">${escapeHtml(item.role_fa)} · ${escapeHtml(item.company_fa)}</span></h3>
                    <span class="entry-meta"><span class="en">${escapeHtml(item.period_en)}</span><span class="fa">${escapeHtml(item.period_fa)}</span></span>
                  </div>
                  ${bodyHtml}
                </div>
              `;
            })
            .join("");
        }
        if (volList && Array.isArray(exp.volunteer)) {
          volList.innerHTML = exp.volunteer
            .map(
              (v) =>
                `<li><span class="en"><strong>${escapeHtml(v.role_en)}</strong> – ${escapeHtml(v.org_en)} (${escapeHtml(v.period_en)})</span><span class="fa"><strong>${escapeHtml(v.role_fa)}</strong> – ${escapeHtml(v.org_fa)} (${escapeHtml(v.period_fa)})</span></li>`
            )
            .join("");
        }
      }
    }

    const projectsList = document.getElementById("projects-list");
    if (projectsList) {
      const data = await fetchJsonSafe("data/projects.json");
      if (data && Array.isArray(data.projects)) {
        projectsList.innerHTML = data.projects
          .map((proj) => {
            const linksHtml = (proj.links || [])
              .map(
                (l) =>
                  `<a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer"><span class="en">${escapeHtml(l.label_en)}</span><span class="fa">${escapeHtml(l.label_fa || l.label_en)}</span></a>`
              )
              .join(" · ");
            return `
              <div class="entry">
                <div class="entry-head">
                  <h3><span class="en">${escapeHtml(proj.name_en)}</span><span class="fa">${escapeHtml(proj.name_fa)}</span></h3>
                  ${linksHtml ? `<span class="entry-meta">${linksHtml}</span>` : ""}
                </div>
                <p><span class="en">${escapeHtml(proj.description_en)}</span><span class="fa">${escapeHtml(proj.description_fa)}</span></p>
              </div>
            `;
          })
          .join("");
      }
    }

    const degreesList = document.getElementById("degrees-list");
    const certsList = document.getElementById("certs-list");
    if (degreesList || certsList) {
      const edu = await fetchJsonSafe("data/education.json");
      if (edu) {
        if (degreesList && Array.isArray(edu.degrees)) {
          degreesList.innerHTML = edu.degrees
            .map(
              (d) => `
                <div class="entry">
                  <div class="entry-head">
                    <h3><span class="en">${escapeHtml(d.title_en)}</span><span class="fa">${escapeHtml(d.title_fa)}</span></h3>
                    <span class="entry-meta"><span class="en">${escapeHtml(d.period_en)}</span><span class="fa">${escapeHtml(d.period_fa)}</span></span>
                  </div>
                  <p><span class="en">${escapeHtml(d.institution_en)}</span><span class="fa">${escapeHtml(d.institution_fa)}</span></p>
                </div>
              `
            )
            .join("");
        }
        if (certsList && Array.isArray(edu.certifications)) {
          certsList.innerHTML = edu.certifications
            .map(
              (c) =>
                `<li><span class="en"><strong>${escapeHtml(c.title_en)}</strong> — ${escapeHtml(c.issuer_en)} (${escapeHtml(c.date_en)})</span><span class="fa"><strong>${escapeHtml(c.title_fa)}</strong> — ${escapeHtml(c.issuer_fa)} (${escapeHtml(c.date_fa)})</span></li>`
            )
            .join("");
        }
      }
    }

    const techContainer = document.getElementById("skills-technical-container");
    const softList = document.getElementById("skills-soft-list");
    const langList = document.getElementById("skills-languages-list");
    if (techContainer || softList || langList) {
      const sk = await fetchJsonSafe("data/skills.json");
      if (sk) {
        if (techContainer && Array.isArray(sk.technical_groups)) {
          techContainer.innerHTML = sk.technical_groups
            .map(
              (g) => `
                <p><strong><span class="en">${escapeHtml(g.title_en)}:</span><span class="fa">${escapeHtml(g.title_fa)}:</span></strong></p>
                <ul class="tag-list">
                  ${(g.items || [])
                    .map(
                      (i) =>
                        `<li><span class="en">${escapeHtml(i.en)}</span><span class="fa">${escapeHtml(i.fa)}</span></li>`
                    )
                    .join("")}
                </ul>
              `
            )
            .join("");
        }
        if (softList && Array.isArray(sk.soft_skills)) {
          softList.innerHTML = sk.soft_skills
            .map(
              (s) =>
                `<li><span class="en">${escapeHtml(s.en)}</span><span class="fa">${escapeHtml(s.fa)}</span></li>`
            )
            .join("");
        }
        if (langList && Array.isArray(sk.languages)) {
          langList.innerHTML = sk.languages
            .map(
              (l) =>
                `<li><span class="en"><strong>${escapeHtml(l.name_en)}</strong> — ${escapeHtml(l.level_en)}</span><span class="fa"><strong>${escapeHtml(l.name_fa)}</strong> — ${escapeHtml(l.level_fa)}</span></li>`
            )
            .join("");
        }
      }
    }

    const contactIntro = document.getElementById("contact-intro-container");
    const contactList = document.getElementById("contact-list-container");
    if (contactList) {
      const profile = await fetchJsonSafe("data/profile.json");
      if (profile && profile.contact) {
        if (contactIntro) {
          contactIntro.innerHTML = `<span class="en">${escapeHtml(profile.contact_intro_en)}</span><span class="fa">${escapeHtml(profile.contact_intro_fa)}</span>`;
        }
        const c = profile.contact;
        const channelLi = c.telegram_channel_url
          ? `<li><span class="en"><strong>Telegram Channel:</strong> <a href="${escapeHtml(c.telegram_channel_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.telegram_channel_label)}</a></span><span class="fa"><strong>کانال تلگرام:</strong> <a href="${escapeHtml(c.telegram_channel_url)}" target="_blank" rel="noopener noreferrer" dir="ltr">${escapeHtml(c.telegram_channel_label)}</a></span></li>`
          : "";
        contactList.innerHTML = `
          <li><span class="en"><strong>Email:</strong> <a href="mailto:${escapeHtml(c.email)}">${escapeHtml(c.email)}</a></span><span class="fa"><strong>ایمیل:</strong> <a href="mailto:${escapeHtml(c.email)}" dir="ltr">${escapeHtml(c.email)}</a></span></li>
          <li><span class="en"><strong>Telegram (Direct):</strong> <a href="${escapeHtml(c.telegram_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.telegram_label)}</a></span><span class="fa"><strong>تلگرام (ارتباط مستقیم):</strong> <a href="${escapeHtml(c.telegram_url)}" target="_blank" rel="noopener noreferrer" dir="ltr">${escapeHtml(c.telegram_label)}</a></span></li>
          ${channelLi}
          <li><span class="en"><strong>GitHub:</strong> <a href="${escapeHtml(c.github_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.github_label)}</a></span><span class="fa"><strong>گیت‌هاب:</strong> <a href="${escapeHtml(c.github_url)}" target="_blank" rel="noopener noreferrer" dir="ltr">${escapeHtml(c.github_label)}</a></span></li>
          <li><span class="en"><strong>LinkedIn:</strong> <a href="${escapeHtml(c.linkedin_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.linkedin_label)}</a></span><span class="fa"><strong>لینکدین:</strong> <a href="${escapeHtml(c.linkedin_url)}" target="_blank" rel="noopener noreferrer" dir="ltr">${escapeHtml(c.linkedin_label)}</a></span></li>
          <li><span class="en"><strong>Location:</strong> ${escapeHtml(profile.location_full_en)}</span><span class="fa"><strong>موقعیت:</strong> ${escapeHtml(profile.location_full_fa)}</span></li>
        `;
      }
    }
  }

  function boot() {
    hydrateCmsPages();
    initSiteAnalytics();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  window.SiteBlog = {
    fetchAllBlogPosts,
    renderSimpleMarkdown,
    makeExcerpt,
    escapeHtml,
    formatDisplayDate,
    getPostYear,
    translateCategory,
    getPostUrl,
    updatePostSeoMeta,
  };

  window.SiteAnalytics = {
    namespace: ANALYTICS_NS,
    endpoint: COUNTER_API,
    sanitizeKey,
    counterHit,
    counterDown,
    counterGet,
    isAnalyticsIgnored,
  };
})();
