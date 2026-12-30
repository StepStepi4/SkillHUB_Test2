// SkillHUB Assistant - Service Worker (offline-first)
// ВАЖЛИВО: при кожному релізі міняйте VERSION - тоді всі пристрої підтягнуть нові файли.
const VERSION = 'v-39abd7b130';
// Кеші прив'язані до шляху (репозиторію) застосунку: кілька застосунків на одному github.io не стирають кеші одне одного
const SCOPE_URL = new URL(self.registration ? self.registration.scope : self.location.href);
const REPO_KEY = (SCOPE_URL.pathname.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toLowerCase()) || 'root';
const SHELL_PREFIX = 'skillhub-shell-' + REPO_KEY + '-';
const RUNTIME_PREFIX = 'skillhub-runtime-' + REPO_KEY + '-';
const SHELL_CACHE = SHELL_PREFIX + VERSION;        // "оболонка": сторінки, іконки, бібліотеки
const RUNTIME_CACHE = RUNTIME_PREFIX + 'v1';       // шрифти, картинки досягнень та інше, що завантажується під час роботи

const SHELL = [
  "./",
  "./Education.html",
  "./Format.html",
  "./Objections.html",
  "./Start.html",
  "./assets/achievements/1.webp",
  "./assets/achievements/10.webp",
  "./assets/achievements/11.webp",
  "./assets/achievements/12.webp",
  "./assets/achievements/13.webp",
  "./assets/achievements/14.webp",
  "./assets/achievements/15.webp",
  "./assets/achievements/16.webp",
  "./assets/achievements/17.webp",
  "./assets/achievements/18.webp",
  "./assets/achievements/19.webp",
  "./assets/achievements/2.webp",
  "./assets/achievements/20.webp",
  "./assets/achievements/21.webp",
  "./assets/achievements/22.webp",
  "./assets/achievements/23.webp",
  "./assets/achievements/24.webp",
  "./assets/achievements/25.webp",
  "./assets/achievements/26.webp",
  "./assets/achievements/27.webp",
  "./assets/achievements/28.webp",
  "./assets/achievements/29.webp",
  "./assets/achievements/3.webp",
  "./assets/achievements/30.webp",
  "./assets/achievements/31.webp",
  "./assets/achievements/32.webp",
  "./assets/achievements/33.webp",
  "./assets/achievements/34.webp",
  "./assets/achievements/35.webp",
  "./assets/achievements/36.webp",
  "./assets/achievements/37.webp",
  "./assets/achievements/38.webp",
  "./assets/achievements/39.webp",
  "./assets/achievements/4.webp",
  "./assets/achievements/40.webp",
  "./assets/achievements/41.webp",
  "./assets/achievements/42.webp",
  "./assets/achievements/43.webp",
  "./assets/achievements/44.webp",
  "./assets/achievements/45.webp",
  "./assets/achievements/46.webp",
  "./assets/achievements/47.webp",
  "./assets/achievements/48.webp",
  "./assets/achievements/49.webp",
  "./assets/achievements/5.webp",
  "./assets/achievements/50.webp",
  "./assets/achievements/51.webp",
  "./assets/achievements/6.webp",
  "./assets/achievements/7.webp",
  "./assets/achievements/8.webp",
  "./assets/achievements/9.webp",
  "./assets/brand/icon-192.png",
  "./assets/brand/icon-512.png",
  "./assets/brand/logo.png",
  "./assets/fonts/Inter-Black.woff",
  "./assets/fonts/Inter-Bold.woff",
  "./assets/fonts/Inter-ExtraBold.woff",
  "./assets/fonts/Inter-Medium.woff",
  "./assets/fonts/Inter-Regular.woff",
  "./assets/fonts/Inter-SemiBold.woff",
  "./assets/group/antyvirusy.webp",
  "./assets/group/ekta-montazh-vpt.webp",
  "./assets/group/montazh-pidkliuchennia.webp",
  "./assets/group/nalashtuvannia-noutbukiv-pk.webp",
  "./assets/group/nalashtuvannia-smartfoniv-i-planshetiv.webp",
  "./assets/group/nalashtuvannia-tekhniky.webp",
  "./assets/group/nalashtuvannia-tv.webp",
  "./assets/group/nash-servis-montazh-vpt.webp",
  "./assets/group/ofisni-prohramy.webp",
  "./assets/group/onlain-kinoteatry.webp",
  "./assets/group/operatsiini-systemy.webp",
  "./assets/group/os-macos.webp",
  "./assets/group/os-windows.webp",
  "./assets/group/perevirka-na-byti-pikseli.webp",
  "./assets/group/prohramne-zabezpechennia.webp",
  "./assets/group/servisy-podovzhennia-harantii.webp",
  "./assets/group/servisy-zakhystu.webp",
  "./assets/group/skladannia-transportu.webp",
  "./assets/icons/academy/Target.svg",
  "./assets/icons/academy/achievement.svg",
  "./assets/icons/academy/course.svg",
  "./assets/icons/academy/education.svg",
  "./assets/icons/academy/enroll-in-a-course.svg",
  "./assets/icons/academy/exit.svg",
  "./assets/icons/academy/filters.svg",
  "./assets/icons/academy/info.svg",
  "./assets/icons/academy/meet.svg",
  "./assets/icons/academy/my-statistic.svg",
  "./assets/icons/academy/save.svg",
  "./assets/icons/academy/statistic.svg",
  "./assets/icons/academy/test.svg",
  "./assets/icons/academy/time.svg",
  "./assets/icons/academy/update.svg",
  "./assets/icons/service/Cash.svg",
  "./assets/icons/service/Damage.svg",
  "./assets/icons/service/Photo.svg",
  "./assets/icons/service/Waranty.svg",
  "./assets/icons/service/Zapchasti.svg",
  "./assets/icons/settings/Factory%20reset.svg",
  "./assets/icons/settings/Feedback.svg",
  "./assets/icons/settings/diagnostics.svg",
  "./assets/icons/settings/font-size.svg",
  "./assets/icons/settings/journal.svg",
  "./assets/icons/settings/security.svg",
  "./assets/icons/settings/shop.svg",
  "./assets/icons/settings/system-update.svg",
  "./assets/icons/settings/themes.svg",
  "./assets/icons/settings/vote.svg",
  "./assets/icons/skillhub/Check.svg",
  "./assets/icons/skillhub/Discount.svg",
  "./assets/icons/skillhub/EKTA.svg",
  "./assets/icons/skillhub/Favorite.svg",
  "./assets/icons/skillhub/Klochkivska.svg",
  "./assets/icons/skillhub/News.svg",
  "./assets/icons/skillhub/O4.svg",
  "./assets/icons/skillhub/SkillHUB.svg",
  "./assets/icons/skillhub/Smart.svg",
  "./assets/icons/skillhub/add.svg",
  "./assets/icons/skillhub/aim.svg",
  "./assets/icons/skillhub/analytics.svg",
  "./assets/icons/skillhub/calculator.svg",
  "./assets/icons/skillhub/change.svg",
  "./assets/icons/skillhub/chat.svg",
  "./assets/icons/skillhub/check-mark.svg",
  "./assets/icons/skillhub/conditioning.svg",
  "./assets/icons/skillhub/dialogue.svg",
  "./assets/icons/skillhub/discounting.svg",
  "./assets/icons/skillhub/education.svg",
  "./assets/icons/skillhub/education1.svg",
  "./assets/icons/skillhub/exchange.svg",
  "./assets/icons/skillhub/information.svg",
  "./assets/icons/skillhub/install.svg",
  "./assets/icons/skillhub/no.svg",
  "./assets/icons/skillhub/password-protection.svg",
  "./assets/icons/skillhub/presa.svg",
  "./assets/icons/skillhub/puzzle.svg",
  "./assets/icons/skillhub/rating.svg",
  "./assets/icons/skillhub/refresh-time.svg",
  "./assets/icons/skillhub/rozetka-image.svg",
  "./assets/icons/skillhub/settings.svg",
  "./assets/icons/skillhub/shuffle.svg",
  "./assets/icons/skillhub/statistics.svg",
  "./assets/icons/skillhub/test.svg",
  "./assets/icons/skillhub/website.svg",
  "./assets/icons/ui/Academy-Main.svg",
  "./assets/icons/ui/Start_logo.webp",
  "./assets/icons/ui/add.svg",
  "./assets/icons/ui/bulb.svg",
  "./assets/icons/ui/check-mark.svg",
  "./assets/icons/ui/discount.svg",
  "./assets/icons/ui/effects.svg",
  "./assets/icons/ui/favorite.svg",
  "./assets/icons/ui/guide.svg",
  "./assets/icons/ui/medal.svg",
  "./assets/icons/ui/news-megaphone.svg",
  "./assets/icons/ui/news.svg",
  "./assets/icons/ui/oplacheno.svg",
  "./assets/icons/ui/oplata%20pri%20poluchenii.svg",
  "./assets/icons/ui/password-protection.svg",
  "./assets/icons/ui/refresh-time.svg",
  "./assets/icons/ui/rezerv.svg",
  "./assets/icons/ui/rz-shop.png",
  "./assets/icons/ui/rz-truck-body.png",
  "./assets/icons/ui/rz-truck.png",
  "./assets/icons/ui/rz-warehouse.png",
  "./assets/icons/ui/rz-wheel.png",
  "./assets/icons/ui/search.svg",
  "./assets/icons/ui/settings.svg",
  "./assets/icons/ui/shuffle.svg",
  "./assets/icons/ui/ukraine.svg",
  "./assets/icons/ui/whats-new.svg",
  "./assets/service/Card_Rozetka.webp",
  "./assets/service/Montazh_VPT.webp",
  "./assets/service/Nalashtuvannja.webp",
  "./assets/service/Office_2024_Home%20i%20Busines.webp",
  "./assets/service/Office_365_Busines.webp",
  "./assets/service/Parallel_Desktop.webp",
  "./assets/service/Parallel_Desktop_26.webp",
  "./assets/service/Perevirka_na_bp.webp",
  "./assets/service/Smart.webp",
  "./assets/service/ekta_gar_povn_zakhystu.webp",
  "./assets/service/ekta_kataisya_ta_ne_pereimaisya.webp",
  "./assets/service/ekta_prostuy_obmin_bez_remontu.webp",
  "./assets/service/ekta_spravzhnii_zakhyst.webp",
  "./assets/service/ekta_zakhyst_ekrana_android.webp",
  "./assets/service/ekta_zakhyst_ekrana_apple.webp",
  "./assets/service/ekta_zakhyst_vid_poshkodzhen_apple.webp",
  "./assets/service/eset_busines.webp",
  "./assets/service/eset_mobile.webp",
  "./assets/service/eset_nod32.webp",
  "./assets/service/eset_sec_essent.webp",
  "./assets/service/logo_ekta.webp",
  "./assets/service/logo_eset.webp",
  "./assets/service/logo_microsoft.webp",
  "./assets/service/logo_support.webp",
  "./assets/service/obmin_180_dniv.webp",
  "./assets/service/office_2024.webp",
  "./assets/service/office_365_family.webp",
  "./assets/service/office_365_personal.webp",
  "./assets/service/onbording_rozetka.webp",
  "./assets/service/parallel_desktop.webp",
  "./assets/service/parallel_desktop_Pro.webp",
  "./assets/service/riznitsia_mizh_win.webp",
  "./assets/service/supp_bez%20mezh.webp",
  "./assets/service/supp_bumerang.webp",
  "./assets/service/supp_podovzh_gar.webp",
  "./assets/service/supp_povniy_zah.webp",
  "./assets/service/supp_zakh_vid_poshkodzh.webp",
  "./assets/service/sweet_tv.webp",
  "./assets/service/win_home.webp",
  "./assets/service/win_professional.webp",
  "./css/academy.css",
  "./css/assistant.css",
  "./css/fonts.css",
  "./css/richtext.css",
  "./index.html",
  "./js/academy/academy.js",
  "./js/academy/blitz.js",
  "./js/academy/extras.js",
  "./js/academy/gate.js",
  "./js/academy/report.js",
  "./js/academy/welcome.js",
  "./js/assistant/assistant.js",
  "./js/assistant/diag.js",
  "./js/assistant/guide.js",
  "./js/assistant/search-all.js",
  "./js/assistant/ux.js",
  "./js/core/brand.js",
  "./js/core/changelog.js",
  "./js/core/config.js",
  "./js/core/emoji-icons.js",
  "./js/core/errlog.js",
  "./js/core/fx.js",
  "./js/core/group-images.js",
  "./js/core/newyear.js",
  "./js/core/richtext.js",
  "./js/core/search.js",
  "./js/core/service-images.js",
  "./js/core/storage.js",
  "./js/trainer/objections-data.js",
  "./js/vendor/README.md",
  "./js/vendor/chart.LICENSE.md",
  "./js/vendor/chart.umd.js",
  "./manifest.json"
];

// Ядро: без цих файлів застосунок не працює офлайн. Якщо хоч один не закешувався - нова версія НЕ встановлюється,
// а працює попередня (повторна спроба при наступній перевірці оновлень). Решта файлів - "по можливості" + перевірка цілісності.
const CORE = (url) => /\.(?:js|css|json|html)$/i.test(url) || url === './' || /\/fonts\//.test(url);

async function putOne(cache, url) {
  const res = await fetch(new Request(url, { cache: 'reload' }));
  if (!res || !res.ok) throw new Error(url + ' -> ' + (res && res.status));
  await cache.put(url, res);
}
async function putWithRetry(cache, url, tries) {
  let err;
  for (let i = 0; i < tries; i++) {
    try { await putOne(cache, url); return null; } catch (e) { err = e; await new Promise(r => setTimeout(r, 400 * (i + 1))); }
  }
  return err;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const failed = [];
    // невеликими групами, щоб не перевантажувати мережу
    const coreList = SHELL.filter(CORE);          // блокуємо лише js/css/html/json/шрифти; картинки докачуються у фоні
    for (let i = 0; i < coreList.length; i += 8) {
      await Promise.all(coreList.slice(i, i + 8).map(async (url) => {
        const err = await putWithRetry(cache, url, 3);
        if (err) failed.push(url);
      }));
    }
    const coreFailed = failed.filter(CORE);
    if (coreFailed.length) {
      await caches.delete(SHELL_CACHE);                      // неповний кеш не залишаємо
      throw new Error('SW: не вдалося закешувати ядро: ' + coreFailed.slice(0, 5).join(', '));
    }
    if (failed.length) console.warn('SW: не закешовано (буде докачано):', failed);
    await self.skipWaiting();
  })());
});

// Перевірка цілісності кешу: чого бракує - докачуємо. Викликається зі сторінки (message {type:'verify'}).
async function verifyShell() {
  const cache = await caches.open(SHELL_CACHE);
  const missing = [];
  for (const url of SHELL) { if (!(await cache.match(url))) missing.push(url); }
  let fixed = 0;
  if (missing.length && self.navigator.onLine !== false) {
    for (let i = 0; i < missing.length; i += 6) await Promise.all(missing.slice(i, i + 6).map(async (url) => { if (!(await putWithRetry(cache, url, 2))) fixed++; }));
  }
  return { version: VERSION, total: SHELL.length, missing: missing.length, fixed: fixed, left: missing.length - fixed };
}
self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type === 'verify') event.waitUntil(verifyShell().then((r) => { if (event.source) event.source.postMessage(Object.assign({ type: 'verify-result' }, r)); }).catch(() => {}));
  if (d.type === 'version' && event.source) event.source.postMessage({ type: 'version-result', version: VERSION });
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const stale = [];
    for (const k of keys) {
      if (k === SHELL_CACHE || k === RUNTIME_CACHE) continue;
      if (k.indexOf(SHELL_PREFIX) === 0 || k.indexOf(RUNTIME_PREFIX) === 0) { stale.push(k); continue; }
      // старі назви без ключа репозиторію: видаляємо лише ті, що містять файли ЦЬОГО застосунку (чужі не чіпаємо)
      if (/^skillhub-shell-v-|^skillhub-runtime-v1$/.test(k)) {
        try { const first = (await (await caches.open(k)).keys())[0]; if (first && first.url.indexOf(SCOPE_URL.href) === 0) stale.push(k); } catch (e) {}
      }
    }
    const upgrading = stale.length > 0;
    await Promise.all(stale.map((k) => caches.delete(k)));
    await self.clients.claim();
    // Сторінка сама перезавантажується при поверненні в застосунок (controllerchange у assistant.js) - SW вікна не чіпає.
    setTimeout(() => { verifyShell().catch(() => {}); }, 3000);   // картинки докачуються у фоні, не блокуючи запуск
  })());
});

function isCacheable(res) {
  return res && (res.status === 200 || res.type === 'opaque');
}

// сторінки: миттєво з кешу поточної версії (усі файли однієї версії, без "суміші" старого й нового).
// Нова версія приходить через оновлення самого sw.js (перевіряється при кожному запуску).
async function pageFromShell(request) {
  const cache = await caches.open(SHELL_CACHE);
  const hit = (await cache.match(request, { ignoreSearch: true })) ||
              (await cache.match(new URL('./index.html', self.registration.scope).href));
  if (hit) return hit;
  try {
    const res = await fetch(request);
    return res;
  } catch (e) { return Response.error(); }
}

// решта: миттєво з кешу, а в фоні оновлюємо
async function staleWhileRevalidate(request) {
  const cache = await caches.open(SHELL_CACHE);
  const runtime = await caches.open(RUNTIME_CACHE);
  const cached = (await cache.match(request)) || (await runtime.match(request));
  const network = fetch(request).then((res) => {
    if (isCacheable(res)) runtime.put(request, res.clone());
    return res;
  }).catch(() => null);
  if (cached) { network.catch(() => {}); return cached; }
  return (await network) || Response.error();
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;                              // POST (збереження результатів) - напряму
  if (req.headers.has('range')) return;                          // відео/аудіо
  const url = new URL(req.url);
  if (url.hostname === 'script.google.com' || url.hostname === 'script.googleusercontent.com') return; // API: кешує сам застосунок (IndexedDB)

  if (req.mode === 'navigate') {
    event.respondWith(pageFromShell(req));
    return;
  }
  event.respondWith(staleWhileRevalidate(req));
});
