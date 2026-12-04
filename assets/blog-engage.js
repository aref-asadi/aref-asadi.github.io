(function () {
  const REACTIONS = [
    { id: "heart", emoji: "❤️", en: "Helpful", fa: "مفید بود" },
    { id: "fire", emoji: "🔥", en: "Great", fa: "عالی" },
    { id: "bulb", emoji: "💡", en: "Insightful", fa: "جالب" },
    { id: "clap", emoji: "👏", en: "Respect", fa: "دمت گرم" },
  ];

  let activeSlug = null;
  let metrics = {
    views: 0,
    likes: 0,
    shares: 0,
    heart: 0,
    fire: 0,
    bulb: 0,
    clap: 0,
  };
  let readTracked = false;
  let startTime = Date.now();
  let fontDelta = 0;

  function isFa() {
    return document.documentElement.lang === "fa";
  }

  function fmtNum(n) {
    const val = Number(n) || 0;
    return isFa() ? val.toLocaleString("fa-IR") : val.toLocaleString("en-US");
  }

  function storageGet(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  }

  function storageSet(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  }

  function getActiveBodyEl() {
    const body = document.querySelector(".essay-body");
    if (!body) return null;
    const langBlock = body.querySelector(isFa() ? ":scope > .fa" : ":scope > .en");
    return langBlock || body;
  }

  function computeReadingStats() {
    const el = getActiveBodyEl();
    if (!el) return { words: 0, mins: 1 };
    const text = (el.textContent || "").trim();
    const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    const mins = Math.max(1, Math.round(words / 200));
    return { words, mins };
  }

  function ensureProgressBar() {
    if (document.getElementById("read-progress-bar")) return;
    const bar = document.createElement("div");
    bar.id = "read-progress-bar";
    bar.className = "read-progress-bar";
    bar.setAttribute("aria-hidden", "true");
    document.body.prepend(bar);

    const topBtn = document.createElement("button");
    topBtn.id = "back-to-top-btn";
    topBtn.className = "back-to-top-btn";
    topBtn.type = "button";
    topBtn.textContent = "↑";
    topBtn.setAttribute("aria-label", "Back to top");
    topBtn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    document.body.appendChild(topBtn);

    window.addEventListener(
      "scroll",
      function () {
        const doc = document.documentElement;
        const scrollTop = window.scrollY || doc.scrollTop || 0;
        const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
        const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
        bar.style.width = `${pct.toFixed(1)}%`;
        topBtn.classList.toggle("visible", scrollTop > 420);

        // Track full read (80%+ scroll & >=12s reading time)
        if (
          activeSlug &&
          !readTracked &&
          pct >= 80 &&
          Date.now() - startTime >= 12000 &&
          window.SiteAnalytics
        ) {
          readTracked = true;
          const sKey = `post_read_done_${activeSlug}`;
          try {
            if (!sessionStorage.getItem(sKey)) {
              sessionStorage.setItem(sKey, "1");
              window.SiteAnalytics.counterHit(`p_${activeSlug}_reads`);
            }
          } catch (e) {}
        }
      },
      { passive: true }
    );
  }

  function applyFontSize() {
    const body = document.querySelector(".essay-body");
    if (!body) return;
    const base = isFa() ? 14 : 13.5;
    body.style.fontSize = `${base + fontDelta}px`;
  }

  function renderMetaBar() {
    const bar = document.getElementById("post-meta-bar");
    if (!bar) return;
    const fa = isFa();
    const { words, mins } = computeReadingStats();
    const readText = fa
      ? `${fmtNum(mins)} دقیقه مطالعه · ${fmtNum(words)} کلمه`
      : `${fmtNum(mins)} min read · ${fmtNum(words)} words`;
    const viewsText = fa
      ? `👁 ${fmtNum(metrics.views)} بازدید`
      : `👁 ${fmtNum(metrics.views)} views`;

    bar.innerHTML = `
      <span class="post-meta-info">${readText} · <span id="post-views-badge">${viewsText}</span></span>
      <span class="post-font-controls" aria-label="${fa ? "اندازه متن" : "Text size"}">
        <button type="button" id="font-dec-btn" title="${fa ? "کوچک‌تر" : "Smaller"}">A-</button>
        <button type="button" id="font-inc-btn" title="${fa ? "بزرگ‌تر" : "Larger"}">A+</button>
      </span>
    `;

    const dec = document.getElementById("font-dec-btn");
    const inc = document.getElementById("font-inc-btn");
    if (dec) {
      dec.addEventListener("click", function () {
        fontDelta = Math.max(-2, fontDelta - 1);
        applyFontSize();
      });
    }
    if (inc) {
      inc.addEventListener("click", function () {
        fontDelta = Math.min(4, fontDelta + 1);
        applyFontSize();
      });
    }
    applyFontSize();
  }

  function renderToc() {
    const tocRoot = document.getElementById("post-toc-container");
    const bodyEl = getActiveBodyEl();
    if (!tocRoot || !bodyEl) return;

    const headings = Array.from(bodyEl.querySelectorAll("h2, h3"));
    if (headings.length < 2) {
      tocRoot.innerHTML = "";
      return;
    }

    const prefix = isFa() ? "sec-fa-" : "sec-en-";
    const itemsHtml = headings
      .map(function (h, i) {
        const id = `${prefix}${i + 1}`;
        h.id = id;
        const levelClass = h.tagName === "H3" ? "toc-sub" : "";
        return `<li class="${levelClass}"><a href="#${id}">${window.SiteBlog.escapeHtml(h.textContent)}</a></li>`;
      })
      .join("");

    tocRoot.innerHTML = `
      <details class="post-toc">
        <summary>${isFa() ? "فهرست مطالب" : "Table of contents"} (${fmtNum(headings.length)})</summary>
        <ol>${itemsHtml}</ol>
      </details>
    `;
  }

  function getPostTitle() {
    const h1 = document.querySelector("article h1");
    if (!h1) return document.title;
    const span = h1.querySelector(isFa() ? ".fa" : ".en");
    return (span ? span.textContent : h1.textContent || document.title).trim();
  }

  function showToast(msg) {
    const toast = document.getElementById("engage-toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove("show"), 2200);
  }

  function recordShare(channel) {
    metrics.shares += 1;
    const sc = document.getElementById("share-count-label");
    if (sc) sc.textContent = fmtNum(metrics.shares);
    if (window.SiteAnalytics && activeSlug) {
      window.SiteAnalytics.counterHit(`p_${activeSlug}_shares`);
      window.SiteAnalytics.counterHit(`share_${channel}`);
    }
  }

  function renderEngageBox() {
    const root = document.getElementById("post-engage-root");
    if (!root || !activeSlug) return;

    const fa = isFa();
    const liked = storageGet(`post_liked_${activeSlug}`) === "1";

    const reactionsHtml = REACTIONS.map(function (r) {
      const active = storageGet(`post_react_${activeSlug}_${r.id}`) === "1";
      return `
        <button type="button" class="react-pill${active ? " is-active" : ""}" data-react="${r.id}" title="${fa ? r.fa : r.en}">
          <span>${r.emoji}</span>
          <span class="react-label">${fa ? r.fa : r.en}</span>
          <span class="react-count" id="rc-${r.id}">${fmtNum(metrics[r.id])}</span>
        </button>
      `;
    }).join("");

    const canNativeShare = typeof navigator.share === "function";

    root.innerHTML = `
      <div class="engage-row">
        <button type="button" id="post-like-btn" class="like-btn${liked ? " is-liked" : ""}" aria-pressed="${liked}">
          <span class="like-icon">${liked ? "♥" : "♡"}</span>
          <span>${fa ? (liked ? "پسندیدید" : "پسندیدم") : liked ? "Liked" : "Like"}</span>
          <span class="like-count" id="like-count-val">${fmtNum(metrics.likes)}</span>
        </button>
        <div class="share-group">
          <span class="share-heading">${fa ? "اشتراک‌گذاری" : "Share"} (<span id="share-count-label">${fmtNum(metrics.shares)}</span>):</span>
          <button type="button" class="share-btn" data-share="copy">${fa ? "کپی لینک" : "Copy"}</button>
          <button type="button" class="share-btn" data-share="telegram">${fa ? "تلگرام" : "Telegram"}</button>
          <button type="button" class="share-btn" data-share="twitter">X</button>
          <button type="button" class="share-btn" data-share="linkedin">LinkedIn</button>
          ${canNativeShare ? `<button type="button" class="share-btn" data-share="native">${fa ? "بیشتر" : "More"}</button>` : ""}
        </div>
      </div>
      <div class="reactions-row" role="group" aria-label="${fa ? "واکنش سریع" : "Quick reactions"}">
        ${reactionsHtml}
      </div>
      <div id="engage-toast" class="engage-toast" aria-live="polite"></div>
    `;

    // Like handler
    const likeBtn = document.getElementById("post-like-btn");
    if (likeBtn) {
      likeBtn.addEventListener("click", async function () {
        if (storageGet(`post_liked_${activeSlug}`) === "1") {
          showToast(fa ? "قبلاً این نوشته را پسندیده‌اید ♥" : "You already liked this post ♥");
          return;
        }
        storageSet(`post_liked_${activeSlug}`, "1");
        metrics.likes += 1;
        renderEngageBox();
        showToast(fa ? "ممنون از همراهی‌تان ♥" : "Thanks for the like ♥");
        if (window.SiteAnalytics) {
          const updated = await window.SiteAnalytics.counterHit(`p_${activeSlug}_likes`);
          if (typeof updated === "number" && updated >= metrics.likes) {
            metrics.likes = updated;
            const el = document.getElementById("like-count-val");
            if (el) el.textContent = fmtNum(metrics.likes);
          }
        }
      });
    }

    // Reactions handler
    root.querySelectorAll(".react-pill").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        const rId = btn.dataset.react;
        if (!rId) return;
        const key = `post_react_${activeSlug}_${rId}`;
        if (storageGet(key) === "1") {
          showToast(fa ? "واکنش شما ثبت شده است." : "Reaction already recorded.");
          return;
        }
        storageSet(key, "1");
        metrics[rId] = (metrics[rId] || 0) + 1;
        renderEngageBox();
        if (window.SiteAnalytics) {
          const updated = await window.SiteAnalytics.counterHit(`p_${activeSlug}_r_${rId}`);
          if (typeof updated === "number" && updated >= metrics[rId]) {
            metrics[rId] = updated;
            const el = document.getElementById(`rc-${rId}`);
            if (el) el.textContent = fmtNum(metrics[rId]);
          }
        }
      });
    });

    // Share handlers
    root.querySelectorAll(".share-btn").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        const ch = btn.dataset.share;
        const url = window.location.href;
        const title = getPostTitle();
        const encUrl = encodeURIComponent(url);
        const encTitle = encodeURIComponent(title);

        if (ch === "copy") {
          try {
            await navigator.clipboard.writeText(url);
            showToast(fa ? "لینک نوشته کپی شد!" : "Link copied to clipboard!");
          } catch (e) {
            showToast(url);
          }
          recordShare("copy");
        } else if (ch === "telegram") {
          window.open(`https://t.me/share/url?url=${encUrl}&text=${encTitle}`, "_blank", "noopener");
          recordShare("telegram");
        } else if (ch === "twitter") {
          window.open(`https://twitter.com/intent/tweet?url=${encUrl}&text=${encTitle}`, "_blank", "noopener");
          recordShare("twitter");
        } else if (ch === "linkedin") {
          window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}`, "_blank", "noopener");
          recordShare("linkedin");
        } else if (ch === "native" && navigator.share) {
          try {
            await navigator.share({ title, url });
            recordShare("native");
          } catch (e) {}
        }
      });
    });
  }

  async function renderPrevNext() {
    const nav = document.getElementById("post-prev-next");
    if (!nav || !activeSlug || !window.SiteBlog) return;
    const posts = await window.SiteBlog.fetchAllBlogPosts();
    const idx = posts.findIndex((p) => p.slug === activeSlug);
    if (idx === -1 || posts.length < 2) {
      nav.innerHTML = "";
      return;
    }
    const fa = isFa();
    const newer = idx > 0 ? posts[idx - 1] : null;
    const older = idx < posts.length - 1 ? posts[idx + 1] : null;
    const makeLink = (post, label) =>
      post
        ? `<a class="post-nav-card" href="${window.SiteBlog.getPostUrl(post)}"><span class="post-nav-label">${label}</span><span class="post-nav-title">${window.SiteBlog.escapeHtml(fa ? post.title_fa : post.title_en)}</span></a>`
        : "<span></span>";
    nav.innerHTML = `
      ${makeLink(newer, fa ? "← نوشته جدیدتر" : "← Newer post")}
      ${makeLink(older, fa ? "نوشته قدیمی‌تر →" : "Older post →")}
    `;
  }

  async function syncRemoteMetrics(slug) {
    if (!window.SiteAnalytics || !slug) return;
    const sa = window.SiteAnalytics;
    const viewPromise = sa.isAnalyticsIgnored()
      ? sa.counterGet(`p_${slug}_views`)
      : sa.counterHit(`p_${slug}_views`);

    const [views, likes, shares, heart, fire, bulb, clap] = await Promise.all([
      viewPromise,
      sa.counterGet(`p_${slug}_likes`),
      sa.counterGet(`p_${slug}_shares`),
      sa.counterGet(`p_${slug}_r_heart`),
      sa.counterGet(`p_${slug}_r_fire`),
      sa.counterGet(`p_${slug}_r_bulb`),
      sa.counterGet(`p_${slug}_r_clap`),
    ]);

    metrics = {
      views: typeof views === "number" ? views : 0,
      likes: typeof likes === "number" ? likes : 0,
      shares: typeof shares === "number" ? shares : 0,
      heart: typeof heart === "number" ? heart : 0,
      fire: typeof fire === "number" ? fire : 0,
      bulb: typeof bulb === "number" ? bulb : 0,
      clap: typeof clap === "number" ? clap : 0,
    };

    renderMetaBar();
    renderEngageBox();
  }

  function mount(slug) {
    if (!slug) return;
    activeSlug = slug;
    readTracked = false;
    startTime = Date.now();
    ensureProgressBar();
    renderMetaBar();
    renderToc();
    renderEngageBox();
    renderPrevNext();
    syncRemoteMetrics(slug);
  }

  function autoInit() {
    const article = document.querySelector("article[data-post-slug]");
    if (article) {
      mount(article.dataset.postSlug);
    }
  }

  window.addEventListener("site:languagechange", function () {
    if (!activeSlug) return;
    renderMetaBar();
    renderToc();
    renderEngageBox();
    renderPrevNext();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoInit);
  } else {
    autoInit();
  }

  window.BlogEngage = { mount };
})();
