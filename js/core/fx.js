/* Візуальні ефекти: тихі сніжинки. Не заважають роботі: pointer-events:none, мало дрібних напівпрозорих частинок,
   ~30 fps, пауза у фоні; вимикається в Опціях («Візуальні ефекти») і при prefers-reduced-motion. */
(function () {
    'use strict';
    const KEY = 'skillhub_fx';
    const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let on = ls.get(KEY) !== 'off' && !reduce;
    let cv = null, ctx, W = 0, H = 0, flakes = [], raf = 0, last = 0, dpr = 1, dark = false;

    function isDark() {
        const r = document.documentElement;
        if (r.getAttribute('data-theme') === 'dark' || r.classList.contains('dark')) return true;
        const m = (getComputedStyle(document.body).backgroundColor || '').match(/\d+/g);
        return m ? (+m[0] + +m[1] + +m[2]) / 3 < 110 : false;
    }
    function make(top) {
        return { x: Math.random() * W, y: top ? -10 : Math.random() * H, r: 1 + Math.random() * 2.2, v: 14 + Math.random() * 22, s: Math.random() * 6.28, a: 0.25 + Math.random() * 0.35 };
    }
    function resize() {
        dpr = Math.min(2, window.devicePixelRatio || 1);
        W = window.innerWidth; H = window.innerHeight;
        cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const n = Math.round(Math.min(34, Math.max(18, W / 14)));
        while (flakes.length < n) flakes.push(make(false));
        flakes.length = n;
    }
    function frame(t) {
        raf = requestAnimationFrame(frame);
        if (t - last < 33) return;
        const dt = Math.min(0.1, (t - last) / 1000); last = t;
        ctx.clearRect(0, 0, W, H);
        ctx.fillStyle = dark ? '#fff' : '#7aa2d6';
        flakes.forEach(f => {
            f.y += f.v * dt; f.s += dt; f.x += Math.sin(f.s) * 8 * dt;
            if (f.y > H + 6) Object.assign(f, make(true));
            ctx.globalAlpha = f.a; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill();
        });
    }
    function start() {
        if (cv || !on) return;
        cv = document.createElement('canvas');
        cv.id = 'fxSnow';
        cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;';
        cv.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cv); ctx = cv.getContext('2d');
        dark = isDark(); resize(); last = performance.now(); raf = requestAnimationFrame(frame);
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; if (cv) { cv.remove(); cv = null; } flakes = []; }
    function sync() {
        const tg = document.getElementById('fxToggle'); if (tg) tg.classList.toggle('active', on);
    }
    window.setFx = function (v) { on = !!v; ls.set(KEY, on ? 'on' : 'off'); on ? start() : stop(); sync(); };
    window.addEventListener('resize', () => { if (cv) resize(); });
    document.addEventListener('visibilitychange', () => {
        if (!cv) return;
        if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    });
    document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#themeToggle')) setTimeout(() => { dark = isDark(); }, 200); });
    function init() {
        const tg = document.getElementById('fxToggle');
        if (tg) tg.onclick = () => window.setFx(!on);
        sync(); if (on) setTimeout(start, 800);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
