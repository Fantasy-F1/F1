// ข่าว Paddock: ดึง RSS, การ์ดข่าว, หน้าต่างอ่านข่าว/แปลไทย
// (แยกมาจาก app-ui.js เดิม — ทุกไฟล์ใช้ตัวแปร/ฟังก์ชัน global ร่วมกัน ต้องโหลดตามลำดับใน index.html)

// =========================================================
// 📰 LATEST PADDOCK NEWS (ระบบดึงข่าวอัตโนมัติจาก RSS)
// =========================================================
let paddockNewsItemsCache = [];
let currentNewsIndex = 0;
let newsReaderModalInstance = null;
let isNewsShowingThai = false;
const newsThaiTranslationCache = {};

function stripHtmlToCleanText(htmlStr) {
  if (!htmlStr) return '';
  const tmp = document.createElement('div');
  tmp.innerHTML = htmlStr;
  // แยกย่อหน้าให้อ่านง่ายและลบแท็ก HTML ที่ติดมาจาก RSS ออกทั้งหมด
  tmp.querySelectorAll('script, style, figure, img, iframe').forEach(function(el) { el.remove(); });
  return (tmp.textContent || tmp.innerText || '')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

  const F1_NEWS_FEEDS = [
  {
    name: 'Formula1.com',
    urls: [
      'https://www.formula1.com/content/fom-website/en/latest/all.xml',
      'https://www.formula1.com/en/latest/all.xml'
    ]
  },
  {
    name: 'Motorsport.com',
    urls: [
      'https://www.motorsport.com/rss/f1/news/'
    ]
  },
  {
    name: 'Crash.net',
    urls: [
      'https://www.crash.net/rssnewsfeeds/f1',
      'https://www.crash.net/id/rss/1',
      'https://rss.crash.net/crash_f1.xml'
    ]
  },
  {
    name: 'GPFans.com',
    urls: [
      'https://www.gpfans.com/en/rss.xml'
    ]
  },
  {
    name: 'F1i.com',
    urls: [
      'https://f1i.com/feed',
      'https://en.f1i.com/news/feed'
    ]
  }
];

const newsOgImageMapCache = (function() {
  try {
    return JSON.parse(localStorage.getItem('f1_news_og_img_v1') || '{}') || {};
  } catch (e) {
    return {};
  }
})();

function normalizeNewsImgUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let u = rawUrl.trim().replace(/&amp;/g, '&');
  if (u.startsWith('//')) u = 'https:' + u;
  if (!u.startsWith('http')) return '';
  if (/1x1|pixel|spacer|avatar|icon/i.test(u)) return '';
  return u;
}

function extractImgFromHtmlStr(htmlStr) {
  if (!htmlStr) return '';
  const str = String(htmlStr);
  const patterns = [
    /<img[^>]+(?:data-src|data-lazy-src|data-original)=["']([^"']+)["']/i,
    /<img[^>]+srcset=["']([^"'\s,]+)/i,
    /<img[^>]+src=["']([^"']+)["']/i
  ];
  for (let i = 0; i < patterns.length; i++) {
    const m = str.match(patterns[i]);
    if (m && m[1]) {
      const clean = normalizeNewsImgUrl(m[1]);
      if (clean) return clean;
    }
  }
  return '';
}

function handleNewsImgFallback(imgEl, defaultCover) {
  if (!imgEl) return;
  const rawUrl = imgEl.dataset.rawSrc || '';
  const stage = imgEl.dataset.fallbackStage || '0';
  if (stage === '0' && rawUrl && rawUrl !== defaultCover && !rawUrl.includes('wsrv.nl')) {
    imgEl.dataset.fallbackStage = '1';
    imgEl.src = 'https://wsrv.nl/?url=' + encodeURIComponent(rawUrl) + '&w=900&output=webp';
    return;
  }
  imgEl.onerror = null;
  imgEl.src = defaultCover;
}

async function resolveArticleOgImage(articleUrl) {
  if (!articleUrl || articleUrl === '#') return '';
  if (newsOgImageMapCache[articleUrl]) return newsOgImageMapCache[articleUrl];

  // ชั้นที่ 1: ดึงภาพปก og:image ผ่าน Microlink API
  try {
    const c1 = new AbortController();
    const t1 = setTimeout(function() { c1.abort(); }, 4500);
    const r1 = await fetch('https://api.microlink.io/?url=' + encodeURIComponent(articleUrl), { signal: c1.signal })
      .finally(function() { clearTimeout(t1); });
    if (r1.ok) {
      const j1 = await r1.json();
      const found1 = normalizeNewsImgUrl(j1?.data?.image?.url || '');
      if (found1) {
        newsOgImageMapCache[articleUrl] = found1;
        try { localStorage.setItem('f1_news_og_img_v1', JSON.stringify(newsOgImageMapCache)); } catch (e) {}
        return found1;
      }
    }
  } catch (e) {}

  // ชั้นที่ 2: อ่านเมตาแท็ก og:image / twitter:image จากหน้าบทความต้นทาง
  try {
    const c2 = new AbortController();
    const t2 = setTimeout(function() { c2.abort(); }, 5000);
    const r2 = await fetch('https://api.allorigins.win/raw?url=' + encodeURIComponent(articleUrl), { signal: c2.signal })
      .finally(function() { clearTimeout(t2); });
    if (r2.ok) {
      const html = (await r2.text()).substring(0, 35000);
      const ogMatch = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["']/i) ||
                      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/i);
      const found2 = ogMatch && ogMatch[1] ? normalizeNewsImgUrl(ogMatch[1]) : '';
      if (found2) {
        newsOgImageMapCache[articleUrl] = found2;
        try { localStorage.setItem('f1_news_og_img_v1', JSON.stringify(newsOgImageMapCache)); } catch (e) {}
        return found2;
      }
    }
  } catch (e) {}

  return '';
}

function hydrateMissingNewsImages(newsList, defaultCover) {
  newsList.forEach(function(item, idx) {
    if (!item || !item.link || (item.imgUrl && item.imgUrl !== defaultCover)) return;
    resolveArticleOgImage(item.link).then(function(realImg) {
      if (!realImg) return;
      item.imgUrl = realImg;

      const cardImgs = document.querySelectorAll('#newsScrollContainer .news-card-cinematic .news-bg-img');
      if (cardImgs[idx]) {
        cardImgs[idx].dataset.rawSrc = realImg;
        cardImgs[idx].dataset.fallbackStage = '0';
        cardImgs[idx].src = realImg;
      }

      const modalEl = document.getElementById('newsReaderModal');
      if (modalEl && modalEl.classList.contains('show') && currentNewsIndex === idx) {
        const heroImg = document.getElementById('nrHeroImg');
        if (heroImg) {
          heroImg.dataset.rawSrc = realImg;
          heroImg.dataset.fallbackStage = '0';
          heroImg.src = realImg;
        }
      }

      try {
        localStorage.setItem('f1_multi_paddock_news_v2', JSON.stringify({
          timestamp: Date.now(),
          items: paddockNewsItemsCache
        }));
      } catch (e) {}
    });
  });
}

function formatNewsRelativeTime(tsMs) {
  const diffMins = Math.max(1, Math.floor((Date.now() - tsMs) / 60000));
  const diffHrs = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays >= 1) return diffDays === 1 ? '1 day ago' : (diffDays + ' days ago');
  if (diffHrs >= 1) return diffHrs === 1 ? '1 hour ago' : (diffHrs + ' hours ago');
  return diffMins <= 2 ? 'Just now' : (diffMins + ' mins ago');
}

function parsePubDateToMs(rawDate) {
  if (!rawDate) return Date.now();
  const str = String(rawDate).trim();
  let dt = new Date(str);
  if (isNaN(dt.getTime())) {
    const isoTry = str.replace(' ', 'T') + (str.includes('Z') || /[+-]\d{2}:?\d{2}$/.test(str) ? '' : 'Z');
    dt = new Date(isoTry);
  }
  const ms = dt.getTime();
  if (isNaN(ms)) return Date.now() - 3600000;
  return Math.min(ms, Date.now());
}

let paddockNewsFetchInFlight = false;
let lastPaddockNewsSyncMs = 0;

function firstNonEmptyFeed(promises) {
  return new Promise(function(resolve) {
    let pending = promises.length;
    if (pending === 0) { resolve([]); return; }
    let done = false;
    promises.forEach(function(p) {
      Promise.resolve(p).then(function(arr) {
        if (!done && Array.isArray(arr) && arr.length > 0) {
          done = true;
          resolve(arr);
        } else {
          pending--;
          if (!done && pending <= 0) resolve([]);
        }
      }).catch(function() {
        pending--;
        if (!done && pending <= 0) resolve([]);
      });
    });
  });
}

async function fetchViaRss2JsonFast(rssUrl, sourceName, defaultCover) {
  const ctrl = new AbortController();
  const tid = setTimeout(function() { ctrl.abort(); }, 2500);
  try {
    const api = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(rssUrl);
    const resp = await fetch(api, { signal: ctrl.signal });
    if (!resp.ok) return [];
    const data = await resp.json();
    if (!data || data.status !== 'ok' || !Array.isArray(data.items) || data.items.length === 0) return [];

    return data.items.slice(0, 4).map(function(item) {
      const rawBody = item.content || item.description || '';
      const linkUrl = item.link || '#';
      const pickedImg = normalizeNewsImgUrl(
        (item.enclosure && (item.enclosure.link || item.enclosure.url || item.enclosure.thumbnail)) ||
        item.thumbnail ||
        extractImgFromHtmlStr(rawBody) ||
        newsOgImageMapCache[linkUrl] ||
        ''
      );
      const tsMs = parsePubDateToMs(item.pubDate);
      const cleanDesc = stripHtmlToCleanText(rawBody);
      return {
        title: stripHtmlToCleanText(item.title || 'F1 Breaking News'),
        summary: cleanDesc || 'Tap "Read more" below to read the full coverage from the paddock.',
        imgUrl: pickedImg || defaultCover,
        link: linkUrl,
        pubMs: tsMs,
        timeText: formatNewsRelativeTime(tsMs),
        source: sourceName
      };
    });
  } catch (e) {
    return [];
  } finally {
    clearTimeout(tid);
  }
}

async function fetchViaXmlProxyFast(proxyPrefix, rssUrl, sourceName, defaultCover) {
  const ctrl = new AbortController();
  const tid = setTimeout(function() { ctrl.abort(); }, 2800);
  try {
    const resp = await fetch(proxyPrefix + encodeURIComponent(rssUrl), { signal: ctrl.signal });
    if (!resp.ok) return [];
    const xmlText = await resp.text();
    if (!xmlText || (!xmlText.includes('<item') && !xmlText.includes('<entry'))) return [];

    const xmlDoc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const nodes = Array.from(xmlDoc.querySelectorAll('item, entry')).slice(0, 4);
    if (nodes.length === 0) return [];

    return nodes.map(function(node) {
      const titleRaw = node.querySelector('title')?.textContent || 'F1 Breaking News';
      const linkNode = node.querySelector('link');
      const linkHref = (linkNode?.getAttribute('href') || linkNode?.textContent || '#').trim();
      const descRaw = node.querySelector('encoded, description, summary, content')?.textContent || '';
      const pubRaw = node.querySelector('pubDate, published, updated')?.textContent || '';

      let mediaImg = '';
      const enc = node.querySelector('enclosure[url], content[url], thumbnail[url]');
      if (enc && enc.getAttribute('url')) mediaImg = normalizeNewsImgUrl(enc.getAttribute('url'));
      if (!mediaImg) {
        const mediaNodes = node.getElementsByTagNameNS('*', 'content');
        for (let k = 0; k < mediaNodes.length; k++) {
          const u = normalizeNewsImgUrl(mediaNodes[k].getAttribute('url') || '');
          if (u) { mediaImg = u; break; }
        }
      }
      if (!mediaImg) {
        const thumbNodes = node.getElementsByTagNameNS('*', 'thumbnail');
        for (let k = 0; k < thumbNodes.length; k++) {
          const u = normalizeNewsImgUrl(thumbNodes[k].getAttribute('url') || '');
          if (u) { mediaImg = u; break; }
        }
      }
      if (!mediaImg) mediaImg = extractImgFromHtmlStr(descRaw) || newsOgImageMapCache[linkHref] || '';

      const tsMs = parsePubDateToMs(pubRaw);
      const cleanDesc = stripHtmlToCleanText(descRaw);
      return {
        title: stripHtmlToCleanText(titleRaw),
        summary: cleanDesc || 'Tap "Read more" below to read the full coverage from the paddock.',
        imgUrl: mediaImg || defaultCover,
        link: linkHref,
        pubMs: tsMs,
        timeText: formatNewsRelativeTime(tsMs),
        source: sourceName
      };
    });
  } catch (e) {
    return [];
  } finally {
    clearTimeout(tid);
  }
}

function fetchSingleFeedUrl(rssUrl, sourceName, defaultCover) {
  return new Promise(function(resolve) {
    let settled = false;
    let fallbackStarted = false;

    const finish = function(items) {
      if (!settled && Array.isArray(items) && items.length > 0) {
        settled = true;
        resolve(items);
      }
    };

    const startXmlFallbacks = function() {
      if (settled || fallbackStarted) return;
      fallbackStarted = true;
      firstNonEmptyFeed([
        fetchViaXmlProxyFast('https://corsproxy.io/?url=', rssUrl, sourceName, defaultCover),
        fetchViaXmlProxyFast('https://api.codetabs.com/v1/proxy?quest=', rssUrl, sourceName, defaultCover)
      ]).then(function(backupItems) {
        if (!settled) {
          settled = true;
          resolve(backupItems || []);
        }
      });
    };

    const hedgeTimer = setTimeout(startXmlFallbacks, 450);

    fetchViaRss2JsonFast(rssUrl, sourceName, defaultCover).then(function(items) {
      clearTimeout(hedgeTimer);
      if (Array.isArray(items) && items.length > 0) {
        finish(items);
      } else {
        startXmlFallbacks();
      }
    });
  });
}

function fetchSourceWithFallbackUrls(feedCfg, defaultCover) {
  return firstNonEmptyFeed(
    feedCfg.urls.map(function(u) {
      return fetchSingleFeedUrl(u, feedCfg.name, defaultCover);
    })
  );
}

function cleanAndSortNewsList(rawItems) {
  const seenTitles = new Set();
  const skipPattern = /\b(bet builder|early bets|betting markets|gambling|casino)\b/i;
  return rawItems.filter(function(item) {
    if (!item || !item.title || skipPattern.test(item.title)) return false;
    const normTitle = item.title.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 45);
    if (!normTitle || seenTitles.has(normTitle)) return false;
    seenTitles.add(normTitle);
    return true;
  }).sort(function(a, b) {
    return (b.pubMs || 0) - (a.pubMs || 0);
  }).slice(0, 15);
}

function renderPaddockNewsCardsDOM(newsList, defaultCover, runOgHydrate) {
  const container = document.getElementById('newsScrollContainer');
  if (!container) return;
  paddockNewsItemsCache = newsList;

  if (container.scrollLeft > 40 && container.children.length > 0) {
    if (runOgHydrate) hydrateMissingNewsImages(newsList.slice(0, 6), defaultCover);
    return;
  }

  container.innerHTML = newsList.map(function(n, idx) {
    const freshTime = n.pubMs ? formatNewsRelativeTime(n.pubMs) : n.timeText;
    n.timeText = freshTime;
    const finalImg = (n.imgUrl && n.imgUrl !== defaultCover) ? n.imgUrl : (newsOgImageMapCache[n.link] || defaultCover);
    n.imgUrl = finalImg;
    return `
      <div class="news-card-cinematic" style="cursor:pointer;" onclick="openNewsReaderModal(${idx})">
        <img src="${finalImg}" data-raw-src="${escapeHtml(finalImg)}" data-fallback-stage="0" referrerpolicy="no-referrer" class="news-bg-img" alt="News Image" decoding="async" loading="${idx < 3 ? 'eager' : 'lazy'}" onerror="handleNewsImgFallback(this, '${defaultCover}')">
        <div class="news-gradient-overlay"></div>
        <div class="news-content-overlay">
          <div style="color: #0dcaf0; font-size: 0.75rem; font-family: 'Rajdhani', sans-serif; font-weight: 700; margin-bottom: 6px; letter-spacing: 0.5px; text-shadow: 0 1px 3px rgba(0,0,0,0.8);">
            ${escapeHtml(freshTime)} • ${escapeHtml(n.source)}
          </div>
          <div class="news-headline-overlay">${escapeHtml(n.title)}</div>
        </div>
      </div>
    `;
  }).join('');

  if (runOgHydrate) {
    hydrateMissingNewsImages(newsList.slice(0, 6), defaultCover);
  }
}

async function loadLatestNews() {
  const container = document.getElementById('newsScrollContainer');
  const defaultCover = 'https://lh3.googleusercontent.com/d/1UPM7PH4G6QD3W-9YFb_UTcLFsLWZ2fAj';
  const cacheKey = 'f1_multi_paddock_news_v2';

  // 1. แสดงจากหน่วยความจำทันทีใน 0ms
  if (paddockNewsItemsCache && paddockNewsItemsCache.length > 0) {
    renderPaddockNewsCardsDOM(paddockNewsItemsCache, defaultCover, false);
    if (Date.now() - lastPaddockNewsSyncMs < 600000) return;
  }

  // 2. แสดงจากแคชในเครื่องทันทีใน 0ms ก่อนซิงค์ใหม่เบื้องหลัง
  let hasRenderedCache = paddockNewsItemsCache && paddockNewsItemsCache.length > 0;
  try {
    const cachedRaw = localStorage.getItem(cacheKey);
    if (!hasRenderedCache && cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
        renderPaddockNewsCardsDOM(parsed.items, defaultCover, false);
        hasRenderedCache = true;
        if (parsed.timestamp && (Date.now() - parsed.timestamp < 600000)) {
          lastPaddockNewsSyncMs = parsed.timestamp;
          return;
        }
      }
    }
  } catch (e) {}

  if (paddockNewsFetchInFlight) return;
  paddockNewsFetchInFlight = true;

  // 3. วาดการ์ดชุดแรกทันทีที่สำนักข่าวแรกตอบกลับ ไม่ต้องรอครบทั้ง 5 เว็บ
  let streamedRaw = [];
  let finishedCount = 0;

  try {
    await Promise.allSettled(
      F1_NEWS_FEEDS.map(function(cfg) {
        return fetchSourceWithFallbackUrls(cfg, defaultCover).then(function(items) {
          finishedCount++;
          if (Array.isArray(items) && items.length > 0) {
            streamedRaw = streamedRaw.concat(items);
            const partialSorted = cleanAndSortNewsList(streamedRaw);
            if (partialSorted.length > 0 && (!hasRenderedCache || finishedCount === F1_NEWS_FEEDS.length)) {
              renderPaddockNewsCardsDOM(partialSorted, defaultCover, false);
            }
          }
        });
      })
    );

    const finalCleaned = cleanAndSortNewsList(streamedRaw);
    if (finalCleaned.length === 0) {
      if (!hasRenderedCache && container) {
        container.innerHTML = '<div class="text-secondary small py-5 text-center w-100">ไม่สามารถเชื่อมต่อศูนย์ข่าวได้</div>';
      }
      return;
    }

    lastPaddockNewsSyncMs = Date.now();
    renderPaddockNewsCardsDOM(finalCleaned, defaultCover, true);
    try {
      localStorage.setItem(cacheKey, JSON.stringify({
        timestamp: lastPaddockNewsSyncMs,
        items: finalCleaned
      }));
    } catch (e) {}
  } catch (error) {
    console.error("Fast Multi-News Error:", error);
    if (!hasRenderedCache && container) {
      container.innerHTML = '<div class="text-danger small py-5 text-center w-100">เกิดข้อผิดพลาดในการโหลดข่าวสาร</div>';
    }
  } finally {
    paddockNewsFetchInFlight = false;
  }
}

// พรีโหลดข่าวเตรียมไว้ตั้งแต่วินาทีแรกที่เปิดแอป
document.addEventListener('DOMContentLoaded', function() {
  setTimeout(function() {
    if (typeof loadLatestNews === 'function') loadLatestNews();
  }, 150);
});

function openNewsReaderModal(index, isSwiping) {
  if (!paddockNewsItemsCache || !paddockNewsItemsCache[index]) return;
  if (!isSwiping) triggerHaptic();

  currentNewsIndex = index;
  isNewsShowingThai = false;

  const item = paddockNewsItemsCache[index];
  const defaultCover = 'https://lh3.googleusercontent.com/d/1UPM7PH4G6QD3W-9YFb_UTcLFsLWZ2fAj';

  const imgEl = document.getElementById('nrHeroImg');
  if (imgEl) {
    const heroSrc = (item.imgUrl && item.imgUrl !== defaultCover) ? item.imgUrl : (newsOgImageMapCache[item.link] || defaultCover);
    imgEl.referrerPolicy = 'no-referrer';
    imgEl.dataset.rawSrc = heroSrc;
    imgEl.dataset.fallbackStage = '0';
    imgEl.onerror = function() { handleNewsImgFallback(imgEl, defaultCover); };
    imgEl.src = heroSrc;

    if (heroSrc === defaultCover && item.link) {
      resolveArticleOgImage(item.link).then(function(foundImg) {
        if (foundImg && currentNewsIndex === index) {
          item.imgUrl = foundImg;
          imgEl.dataset.rawSrc = foundImg;
          imgEl.dataset.fallbackStage = '0';
          imgEl.src = foundImg;
        }
      });
    }
  }

  document.getElementById('nrSourceName').textContent = item.source;
  document.getElementById('nrSourceDomainLink').href = item.link;
  document.getElementById('nrTitle').textContent = item.title;
  document.getElementById('nrSummary').textContent = item.summary;
  document.getElementById('nrTimeAgo').textContent = item.timeText;
  document.getElementById('nrReadMoreBtn').href = item.link;

  const trBtn = document.getElementById('nrTranslateBtn');
  if (trBtn) trBtn.classList.remove('translated-active');

  const scrollBody = document.getElementById('nrScrollBody');
  if (scrollBody) scrollBody.scrollTop = 0;

  const modalEl = document.getElementById('newsReaderModal');
  if (!newsReaderModalInstance) {
    newsReaderModalInstance = new bootstrap.Modal(modalEl);
    initNewsReaderSwipe(modalEl);
  }
  if (!modalEl.classList.contains('show')) {
    newsReaderModalInstance.show();
  }
}

// ปุ่ม 文A มุมขวาล่าง: แปลพาดหัวข่าวและเนื้อหาสรุปเป็นภาษาไทยในหน้าแอปทันที! (กดซ้ำสลับกลับ EN)
async function toggleNewsTranslation() {
  triggerHaptic();
  const item = paddockNewsItemsCache[currentNewsIndex];
  if (!item) return;

  const titleEl = document.getElementById('nrTitle');
  const sumEl = document.getElementById('nrSummary');
  const trBtn = document.getElementById('nrTranslateBtn');

  if (isNewsShowingThai) {
    isNewsShowingThai = false;
    titleEl.textContent = item.title;
    sumEl.textContent = item.summary;
    if (trBtn) trBtn.classList.remove('translated-active');
    return;
  }

  if (newsThaiTranslationCache[item.link]) {
    isNewsShowingThai = true;
    titleEl.textContent = newsThaiTranslationCache[item.link].title;
    sumEl.textContent = newsThaiTranslationCache[item.link].summary;
    if (trBtn) trBtn.classList.add('translated-active');
    return;
  }

  if (trBtn) trBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" style="font-size:1.1rem;"></i>';

  try {
    const translateText = async function(txt) {
      const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=th&dt=t&q=' + encodeURIComponent(txt);
      const r = await fetch(url);
      const j = await r.json();
      return (j && Array.isArray(j[0])) ? j[0].map(function(seg) { return seg[0]; }).join('') : txt;
    };

    const [thTitle, thSummary] = await Promise.all([
      translateText(item.title),
      translateText(item.summary)
    ]);

    newsThaiTranslationCache[item.link] = { title: thTitle, summary: thSummary };
    if (paddockNewsItemsCache[currentNewsIndex] === item) {
      isNewsShowingThai = true;
      titleEl.textContent = thTitle;
      sumEl.textContent = thSummary;
      if (trBtn) trBtn.classList.add('translated-active');
    }
  } catch (e) {
    showToast('ไม่สามารถแปลภาษาได้ในขณะนี้', 'error');
  } finally {
    if (trBtn) trBtn.innerHTML = '<i class="fa-solid fa-language" style="font-size: 1.25rem;"></i>';
  }
}

// ปุ่มแชร์ข่าวมุมขวาล่างสุด (รองรับ iOS/Android Native Share Sheet)
async function shareCurrentNewsArticle() {
  triggerHaptic();
  const item = paddockNewsItemsCache[currentNewsIndex];
  if (!item) return;

  if (navigator.share) {
    try {
      await navigator.share({ title: item.title, text: item.title, url: item.link });
      return;
    } catch (e) {}
  }

  if (navigator.clipboard) {
    navigator.clipboard.writeText(item.title + '\n' + item.link).then(function() {
      showToast('คัดลอกลิงก์ข่าวเรียบร้อยแล้ว!', 'success');
    });
  }
}

// รองรับการปัดนิ้วซ้าย-ขวาเพื่อเลื่อนอ่านข่าวถัดไปได้ทันที
function initNewsReaderSwipe(modalEl) {
  const body = modalEl.querySelector('.bb-news-scroll-body');
  if (!body || body.dataset.swipeBound === '1') return;
  body.dataset.swipeBound = '1';

  let sx = 0, sy = 0;
  body.addEventListener('touchstart', function(e) {
    if (e.changedTouches && e.changedTouches.length > 0) {
      sx = e.changedTouches[0].screenX;
      sy = e.changedTouches[0].screenY;
    }
  }, { passive: true });

  body.addEventListener('touchend', function(e) {
    if (!e.changedTouches || e.changedTouches.length === 0 || paddockNewsItemsCache.length <= 1) return;
    const dx = e.changedTouches[0].screenX - sx;
    const dy = e.changedTouches[0].screenY - sy;
    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const next = (currentNewsIndex + (dx < 0 ? 1 : -1) + paddockNewsItemsCache.length) % paddockNewsItemsCache.length;
      openNewsReaderModal(next, true);
    }
  }, { passive: true });
}
