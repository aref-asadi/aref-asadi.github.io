(function () {
  let activeSlug = null;
  let readTracked = false;
  let startTime = Date.now();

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

  function storageRemove(k) {
    try {
      localStorage.removeItem(k);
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

        // Silently track full read (80%+ scroll & >=12s reading time) for admin analytics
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

  function renderMetaBar() {
    const bar = document.getElementById("post-meta-bar");
    if (!bar) return;
    const fa = isFa();
    const { words, mins } = computeReadingStats();
    const readText = fa
      ? `${fmtNum(mins)} دقیقه مطالعه · ${fmtNum(words)} کلمه`
      : `${fmtNum(mins)} min read · ${fmtNum(words)} words`;

    bar.innerHTML = `<span class="post-meta-info">${readText}</span>`;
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
    toast._timer = setTimeout(() => toast.classList.remove("show"), 2000);
  }

  function recordShare(channel) {
    if (window.SiteAnalytics && activeSlug) {
      window.SiteAnalytics.counterHit(`p_${activeSlug}_shares`);
      window.SiteAnalytics.counterHit(`share_${channel}`);
    }
  }

  function heartSvg(filled) {
    return filled
      ? '<svg class="heart-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
      : '<svg class="heart-svg" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M12 20.5l-1.35-1.23C5.6 14.7 2.5 11.9 2.5 8.5 2.5 5.8 4.6 3.7 7.3 3.7c1.6 0 3.1.78 4.7 2.3 1.6-1.52 3.1-2.3 4.7-2.3 2.7 0 4.8 2.1 4.8 4.8 0 3.4-3.1 6.2-8.15 10.77L12 20.5z"/></svg>';
  }

  function renderEngageBox() {
    const root = document.getElementById("post-engage-root");
    if (!root || !activeSlug) return;

    const fa = isFa();
    const liked = storageGet(`post_liked_${activeSlug}`) === "1";
    const canNativeShare = typeof navigator.share === "function";

    root.innerHTML = `
      <div class="engage-row">
        <button
          type="button"
          id="post-like-btn"
          class="like-heart-btn${liked ? " is-liked" : ""}"
          aria-pressed="${liked}"
          aria-label="${fa ? (liked ? "حذف لایک" : "لایک کردن نوشته") : liked ? "Unlike post" : "Like post"}"
          title="${fa ? (liked ? "حذف لایک" : "لایک") : liked ? "Unlike" : "Like"}"
        >
          ${heartSvg(liked)}
        </button>
        <div class="share-group">
          <span class="share-heading">${fa ? "اشتراک‌گذاری:" : "Share:"}</span>
          <button type="button" class="share-btn" data-share="copy">${fa ? "کپی لینک" : "Copy"}</button>
          <button type="button" class="share-btn" data-share="telegram">${fa ? "تلگرام" : "Telegram"}</button>
          <button type="button" class="share-btn" data-share="twitter">X</button>
          <button type="button" class="share-btn" data-share="linkedin">LinkedIn</button>
          ${canNativeShare ? `<button type="button" class="share-btn" data-share="native">${fa ? "بیشتر" : "More"}</button>` : ""}
        </div>
      </div>
      <div id="engage-toast" class="engage-toast" aria-live="polite"></div>
    `;

    const likeBtn = document.getElementById("post-like-btn");
    if (likeBtn) {
      likeBtn.addEventListener("click", function () {
        const currentlyLiked = storageGet(`post_liked_${activeSlug}`) === "1";
        if (currentlyLiked) {
          storageRemove(`post_liked_${activeSlug}`);
          renderEngageBox();
          if (window.SiteAnalytics && typeof window.SiteAnalytics.counterDown === "function") {
            window.SiteAnalytics.counterDown(`p_${activeSlug}_likes`);
          }
        } else {
          storageSet(`post_liked_${activeSlug}`, "1");
          renderEngageBox();
          if (window.SiteAnalytics) {
            window.SiteAnalytics.counterHit(`p_${activeSlug}_likes`);
          }
        }
      });
    }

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

  function trackPostView(slug) {
    if (!window.SiteAnalytics || !slug) return;
    window.SiteAnalytics.counterHit(`p_${slug}_views`);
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
    trackPostView(slug);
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
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoInit);
  } else {
    autoInit();
  }

  window.BlogEngage = { mount };
})();
