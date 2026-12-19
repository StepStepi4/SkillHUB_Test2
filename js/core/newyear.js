/* Новорічна шапка: тонка гірлянда з лампочками, що м'яко переливаються, + цукерка-льодяник та ялинкова кулька.
   Показується з 1 грудня по 14 січня і лише коли ввімкнено «Візуальні ефекти» (Опції). Не заважає: pointer-events:none. */
(function () {
    'use strict';
    const now = new Date(), m = now.getMonth(), d = now.getDate();
    const season = m === 11 || (m === 0 && d <= 14);
    const KEY = 'skillhub_fx';
    const fxOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch (e) { return true; } };
    const COLORS = ['#ff5d73', '#ffc247', '#35d0c0', '#59c3f5', '#a77bff'];
    let host = null, lastW = 0;

    function q(p0, p1, p2, t) { const u = 1 - t; return u * u * p0 + 2 * u * t * p1 + t * t * p2; }

    function build() {
        const cont = document.querySelector('.container'); if (!cont) return;
        if (!host) {
            host = document.createElement('div'); host.id = 'nyGarland'; host.setAttribute('aria-hidden', 'true');
            cont.insertBefore(host, cont.firstChild);
        }
        const W = Math.max(280, Math.round(cont.getBoundingClientRect().width)); if (W === lastW && host.firstChild) return; lastW = W;
        const H = 46, step = 84, n = Math.max(3, Math.round(W / step)), seg = W / n, sag = 13, y0 = 3;
        let wire = 'M0 ' + y0, bulbs = '', k = 0, orn = '';
        for (let i = 0; i < n; i++) {
            const x0 = i * seg, x1 = x0 + seg / 2, x2 = x0 + seg, cy = y0 + sag * 2;
            wire += ' Q' + x1.toFixed(1) + ' ' + cy.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y0;
            for (let j = 1; j <= 3; j++) {
                const t = j / 4, bx = q(x0, x1, x2, t), by = q(y0, cy, y0, t), c = COLORS[k % COLORS.length];
                bulbs += '<g class="ny-b" style="--c:' + c + ';animation-delay:' + (k * 0.37).toFixed(2) + 's" transform="translate(' + bx.toFixed(1) + ' ' + by.toFixed(1) + ')">' +
                    '<rect x="-1.6" y="-1" width="3.2" height="3" rx=".8" fill="#6b7385"/><ellipse class="ny-glow" cx="0" cy="6.4" rx="8" ry="8" fill="url(#nyg' + (k % COLORS.length) + ')"/>' +
                    '<path d="M0 1.6c3 0 4.6 2.4 4.6 4.8S2.6 10.6 0 10.6-4.6 8.8-4.6 6.4 -3 1.6 0 1.6z" fill="var(--c)"/><ellipse cx="-1.5" cy="5" rx="1" ry="1.7" fill="#fff" opacity=".55" transform="rotate(18 -1.5 5)"/></g>';
                k++;
            }
        }
        // підвіски: льодяник і кулька на тонких ниточках (на 2-й і передостанній петлі)
        const pa = Math.min(1, n - 1), pb = Math.max(pa + 1, n - 2);
        const ax = q(pa * seg, pa * seg + seg / 2, pa * seg + seg, 0.375), ay = q(y0, y0 + sag * 2, y0, 0.375);
        const bx = q(pb * seg, pb * seg + seg / 2, pb * seg + seg, 0.625), by = q(y0, y0 + sag * 2, y0, 0.625);
        orn += '<g transform="translate(' + ax.toFixed(1) + ' ' + ay.toFixed(1) + ')"><g class="ny-sway"><line x1="0" y1="0" x2="0" y2="9" stroke="#8d96a8" stroke-width=".8"/>' +
            '<g transform="translate(0 9)"><path d="M0 0v13a4.6 4.6 0 0 0 9.2 0" fill="none" stroke="#9aa3b5" stroke-opacity=".45" stroke-width="4.6" stroke-linecap="round"/><path d="M0 0v13a4.6 4.6 0 0 0 9.2 0" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><path d="M0 0v13a4.6 4.6 0 0 0 9.2 0" fill="none" stroke="#ef476f" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="3 3.1"/></g></g></g>';
        orn += '<g transform="translate(' + bx.toFixed(1) + ' ' + by.toFixed(1) + ')"><g class="ny-sway ny-sway2"><line x1="0" y1="0" x2="0" y2="8" stroke="#8d96a8" stroke-width=".8"/>' +
            '<rect x="-2.6" y="7" width="5.2" height="3" rx="1" fill="#d9b25c"/><circle cx="0" cy="16.5" r="6.8" fill="url(#nyBall)"/><path d="M-5.2 15.6c3 1.2 7.4 1.2 10.4 0" fill="none" stroke="#fff" stroke-width="1.2" opacity=".5" stroke-linecap="round"/><ellipse cx="-2.4" cy="13.6" rx="1.6" ry="2.2" fill="#fff" opacity=".5" transform="rotate(25 -2.4 13.6)"/></g></g>';
        let defs = '<defs><radialGradient id="nyBall" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#8fd3ff"/><stop offset=".6" stop-color="#3b82f6"/><stop offset="1" stop-color="#2748b8"/></radialGradient>';
        COLORS.forEach((c, i) => { defs += '<radialGradient id="nyg' + i + '"><stop offset="0" stop-color="' + c + '" stop-opacity=".55"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></radialGradient>'; });
        defs += '</defs>';
        host.innerHTML = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg">' + defs +
            '<path d="' + wire + '" fill="none" stroke="#7d8699" stroke-opacity=".55" stroke-width="1.3" stroke-linecap="round"/>' + orn + bulbs + '</svg>';
    }

    function sync() {
        const on = season && fxOn();
        document.body.classList.toggle('ny-on', on);
        if (on) build();
    }
    if (!season) return;
    function init() {
        sync();
        const w = window.setFx;       // fx.js: перемикач «Візуальні ефекти» вмикає/вимикає й гірлянду
        if (typeof w === 'function' && !w.__ny) { const f = function (v) { const r = w.apply(this, arguments); sync(); return r; }; f.__ny = 1; window.setFx = f; }
        window.addEventListener('resize', () => { lastW = 0; if (document.body.classList.contains('ny-on')) build(); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0)); else setTimeout(init, 0);
})();
