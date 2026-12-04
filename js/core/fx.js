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
    // Спрайти справжніх шестипроменевих сніжинок (різні візерунки) + м'які розфокусовані «далекі» пластівці
    let sprites = [], spriteDark = null;
    function crystal(seed, dk) {
        const S = 96, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
        let r = seed * 9301 + 49297; const rnd = () => (r = (r * 9301 + 49297) % 233280) / 233280;
        const main = dk ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.98)', edge = dk ? 'rgba(170,205,255,0.55)' : 'rgba(95,140,200,0.85)';
        const L = S / 2 - 5, nb = 2 + Math.floor(rnd() * 2), br = [], plate = rnd() > 0.55;
        for (let i = 0; i < nb; i++) br.push({ t: 0.3 + i * (0.55 / nb) + rnd() * 0.08, l: 0.22 + rnd() * 0.2 });
        const draw = (col, w) => {
            g.save(); g.translate(S / 2, S / 2); g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = w;
            for (let k = 0; k < 6; k++) {
                g.save(); g.rotate(k * Math.PI / 3);
                g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -L); g.stroke();
                br.forEach(b => { const y = -L * b.t, d = L * b.l; g.beginPath(); g.moveTo(0, y); g.lineTo(-d * 0.7, y - d * 0.7); g.moveTo(0, y); g.lineTo(d * 0.7, y - d * 0.7); g.stroke(); });
                g.beginPath(); g.moveTo(-L * 0.12, -L * 0.88); g.lineTo(0, -L); g.lineTo(L * 0.12, -L * 0.88); g.stroke();
                g.restore();
            }
            if (plate) { g.beginPath(); for (let k = 0; k < 6; k++) { const an = k * Math.PI / 3 - Math.PI / 2; g.lineTo(Math.cos(an) * L * 0.22, Math.sin(an) * L * 0.22); } g.closePath(); g.stroke(); }
            g.restore();
        };
        g.shadowColor = dk ? 'rgba(160,200,255,0.8)' : 'rgba(70,120,190,0.55)'; g.shadowBlur = 4;
        draw(edge, 4.2); g.shadowBlur = 0; draw(main, 2.4);
        return c;
    }
    function soft(dk) {
        const S = 48, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
        const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
        gr.addColorStop(0, dk ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,1)'); gr.addColorStop(0.45, dk ? 'rgba(255,255,255,0.45)' : 'rgba(205,225,250,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, S, S); return c;
    }
    function buildSprites() {
        spriteDark = dark; sprites = [];
        for (let i = 0; i < 6; i++) sprites.push(crystal(i + 3, dark));
        sprites.push(soft(dark));
    }
    function make(top) {
        const z = Math.random();                                   // глибина: 0 - далеко, 1 - близько
        const far = z < 0.45;
        return { x: Math.random() * W, y: top ? -30 : Math.random() * H, z: z, far: far,
                 size: far ? 5 + z * 14 : 12 + z * 16, v: 16 + z * 34, s: Math.random() * 6.28, sw: 6 + Math.random() * 14,
                 rot: Math.random() * 6.28, rv: (Math.random() - 0.5) * 0.9, a: far ? 0.45 + z * 0.4 : 0.6 + z * 0.3,
                 sp: far ? sprites.length - 1 : Math.floor(Math.random() * (sprites.length - 1)) };
    }
    function resize() {
        dpr = Math.min(2, window.devicePixelRatio || 1);
        W = window.innerWidth; H = window.innerHeight;
        cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const n = Math.round(Math.min(34, Math.max(18, W / 13)));
        while (flakes.length < n) flakes.push(make(false));
        flakes.length = n;
    }
    function frame(t) {
        raf = requestAnimationFrame(frame);
        if (t - last < 33) return;
        const dt = Math.min(0.1, (t - last) / 1000); last = t;
        if (spriteDark !== dark) { buildSprites(); flakes.forEach(f => { f.sp = f.far ? sprites.length - 1 : Math.min(f.sp, sprites.length - 2); }); }
        ctx.clearRect(0, 0, W, H);
        flakes.forEach(f => {
            f.y += f.v * dt; f.s += dt * (0.6 + f.z); f.x += Math.sin(f.s) * f.sw * dt; f.rot += f.rv * dt;
            if (f.y > H + 30) Object.assign(f, make(true));
            ctx.globalAlpha = f.a;
            const sz = f.size;
            if (f.far) { ctx.drawImage(sprites[f.sp], f.x - sz, f.y - sz, sz * 2, sz * 2); }
            else { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.drawImage(sprites[f.sp], -sz / 2, -sz / 2, sz, sz); ctx.restore(); }
        });
        ctx.globalAlpha = 1;
    }
    function start() {
        if (cv || !on) return;
        cv = document.createElement('canvas');
        cv.id = 'fxSnow';
        cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1000100;';
        cv.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cv); ctx = cv.getContext('2d');
        dark = isDark(); buildSprites(); resize(); last = performance.now(); raf = requestAnimationFrame(frame);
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
