/* ============================================================
   Звіт керівника: таблиця по закріплених співробітниках -> PNG у буфер обміну.
   Нічого не зберігається: картинка живе лише в пам'яті, після копіювання/закриття стирається.
   Малюємо Canvas напряму (без сторонніх бібліотек, працює офлайн).
   ============================================================ */
(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const FONT = 'Inter, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    const SUF = { pcs: ' шт.', uah: ' грн.', plan: '%', eff: '%', share: '%', smart: ' шт.', cards: ' шт.' };
    const COLS = [
        { k: 'n', t: '№', w: 40, a: 'c' },
        { k: 'name', t: 'Співробітник', w: 230, a: 'l' },
        { k: 'store', t: 'Магазин', w: 230, a: 'l' },
        { k: 'courses', t: 'Курси', w: 90, a: 'c' },
        { k: 'avg', t: 'Сер. бал', w: 84, a: 'c' },
        { k: 'pcs', t: 'Кількість', w: 108, a: 'c', g: 1 },
        { k: 'uah', t: 'Обіг', w: 138, a: 'c', g: 1 },
        { k: 'plan', t: 'Виконання', w: 104, a: 'c', g: 1 },
        { k: 'eff', t: 'Ефект-ть', w: 96, a: 'c', g: 1 },
        { k: 'share', t: 'Доля', w: 84, a: 'c', g: 1 },
        { k: 'smart', t: 'Smart', w: 84, a: 'c', g: 1 },
        { k: 'cards', t: 'Картки', w: 92, a: 'c', g: 1 }
    ];
    let _canvas = null, _url = null;

    const num = v => { if (v === null || v === undefined || v === '') return null; const n = Number(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
    const fmt = n => n === null ? '—' : n.toLocaleString('uk-UA', { maximumFractionDigits: 1 });
    const fmtU = (k, n) => n === null ? '—' : fmt(n) + (SUF[k] || '');
    const goalOf = (u, k) => { const o = (u.goalsFact && u.goalsFact[k]) || (u.goals && u.goals[k]) || {}; const g = (u.goals && u.goals[k]) || {}; return { fact: num(o.fact), goal: num(g.goal), done: num(g.done) }; };

    const low = v => String(v || '').toLowerCase().trim();
    function teamOf(mgr) {
        const nm = low(mgr.name), parts = nm.split(/\s+/).filter(Boolean), sh = parts.length >= 2 ? parts[0] + ' ' + parts[1] : nm;
        return eduDb.users.filter(u => {
            if (!u.name || !String(u.name).trim() || low(u.login) === low(mgr.login)) return false;
            const g = detectRoleGroup(u.role); if (g === 'guest' || g === 'owner' || g === 'manager') return false;
            const um = low(u.manager || u.director); if (!um) return false;
            return um === nm || um.includes(sh) || nm.includes(um);
        }).sort((a, b) => String(a.name).localeCompare(String(b.name), 'uk'));
    }
    function managers() { return eduDb.users.filter(u => u.name && detectRoleGroup(u.role) === 'manager').sort((a, b) => String(a.name).localeCompare(String(b.name), 'uk')); }
    const avgOf = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    function userRow(u, i) {
        const m = computeUserMetrics(u);
        const r = { n: String(i + 1), name: String(u.name || ''), store: (u.store && u.store !== '-') ? String(u.store) : '—', courses: m.totalAssigned ? m.completed + '/' + m.totalAssigned : '—', avg: m.avgScoreFormatted && m.avgScoreFormatted !== '0%' ? m.avgScoreFormatted : '—', _m: { totalAssigned: m.totalAssigned, completed: m.completed }, _g: {} };
        COLS.filter(c => c.g).forEach(c => { r._g[c.k] = goalOf(u, c.k); });
        return r;
    }
    // зведений рядок по команді керівника
    function teamRow(mgr, members, i) {
        const rows = members.map(userRow), ta = rows.reduce((a, r) => a + r._m.totalAssigned, 0), tc = rows.reduce((a, r) => a + r._m.completed, 0);
        const r = { n: String(i + 1), name: String(mgr.name), store: 'Команда: ' + members.length + ' осіб', courses: ta ? tc + '/' + ta : '—', avg: '—', _m: { totalAssigned: ta, completed: tc }, _g: {} };
        const av = avgOf(rows.map(x => num(String(x.avg).replace('%', ''))).filter(v => v !== null)); if (av !== null) r.avg = Math.round(av) + '%';
        COLS.filter(c => c.g).forEach(c => {
            const k = c.k, facts = rows.map(x => x._g[k].fact).filter(v => v !== null);
            if (k === 'plan' || k === 'eff' || k === 'share') { r._g[k] = { fact: avgOf(facts), goal: null, done: null }; return; }
            const withGoal = rows.filter(x => x._g[k].goal !== null);
            const gl = withGoal.reduce((a, x) => a + x._g[k].goal, 0), ft = withGoal.reduce((a, x) => a + (x._g[k].fact || 0), 0);
            r._g[k] = { fact: facts.length ? facts.reduce((a, b) => a + b, 0) : null, goal: gl || null, done: gl ? Math.round(ft / gl * 1000) / 10 : null };
        });
        return r;
    }
    // mode: 'all' (лише Власник) або login керівника
    function collect(mode) {
        const me = eduDb.users.find(u => low(u.login) === low(currentUser)) || {};
        if (windowUserRole === 'owner' && mode === 'all') {
            const rows = managers().map((m, i) => ({ m, t: teamOf(m) })).filter(x => x.t.length).map((x, i) => teamRow(x.m, x.t, i));
            return { me, rows, title: 'ЗВІТ ПО ВСІХ КЕРІВНИКАХ', sub: 'Власник: ' + (me.name || '—'), first: 'Керівник', unit: 'керівників', kids: true };
        }
        let mgr = me;
        if (windowUserRole === 'owner') { mgr = eduDb.users.find(u => low(u.login) === low(mode)) || me; }
        const rows = teamOf(mgr).map(userRow);
        return { me: mgr, rows, title: 'ЗВІТ ПО КОМАНДІ', sub: 'Керівник: ' + (mgr.name || '—'), first: 'Співробітник', unit: 'співробітників' };
    }

    function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function fit(ctx, text, maxW) { if (ctx.measureText(text).width <= maxW) return text; let s = text; while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…'; }

    const fitCount = (d, n) => (d.unit === 'керівників' ? 'Керівників: ' : 'Співробітників: ') + n;
    function draw(data) {
        const rows = data.rows, PAD = 28, RH = 46, HH = 40, TOP = 150, KPIH = 78;
        const tw = COLS.reduce((a, c) => a + c.w, 0), W = tw + PAD * 2;
        const H = TOP + KPIH - 34 + HH + rows.length * RH + RH + 44 + PAD;
        let sc = Math.min(4, Math.sqrt(16.2e6 / (W * H))); if (sc < 0.8) sc = 0.8;   // максимально можлива чіткість (ліміт полотна iOS ≈16.7 Мп)
        const cv = document.createElement('canvas'); cv.width = Math.round(W * sc); cv.height = Math.round(H * sc);
        const ctx = cv.getContext('2d'); ctx.scale(sc, sc); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.textBaseline = 'middle';
        const T = (txt, x, y, font, color, al) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = al || 'left'; ctx.fillText(txt, x, y); };

        ctx.fillStyle = '#f2f4f8'; ctx.fillRect(0, 0, W, H);
        // шапка
        const g = ctx.createLinearGradient(0, 0, W, TOP); g.addColorStop(0, '#0b1f3a'); g.addColorStop(1, '#0f6b4a');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, TOP - 30);
        T(data.title, PAD, 44, '800 30px ' + FONT, '#ffffff');
        const now = new Date(), ds = now.toLocaleDateString('uk-UA', { day: '2-digit', month: 'long', year: 'numeric' }) + ', ' + now.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
        T(data.sub, PAD, 82, '600 17px ' + FONT, 'rgba(255,255,255,.85)');
        T(ds, W - PAD, 44, '600 16px ' + FONT, 'rgba(255,255,255,.8)', 'right');
        T(fitCount(data, rows.length), W - PAD, 82, '700 17px ' + FONT, '#ffffff', 'right');

        // KPI-плитки
        let asg = 0, cmp = 0, withG = 0, gDone = 0, sumPcs = 0, sumUah = 0; const avgs = { plan: [], eff: [], share: [] }, sums = { smart: 0, cards: 0 };
        rows.forEach(r => {
            asg += r._m.totalAssigned; cmp += r._m.completed;
            const ks = Object.keys(r._g).filter(k => r._g[k].goal); if (ks.length) { withG++; if (ks.every(k => (r._g[k].done || 0) >= 100)) gDone++; }
            if (r._g.pcs.fact !== null) sumPcs += r._g.pcs.fact; if (r._g.uah.fact !== null) sumUah += r._g.uah.fact;
            ['plan', 'eff', 'share'].forEach(k => { if (r._g[k].fact !== null) avgs[k].push(r._g[k].fact); });
            ['smart', 'cards'].forEach(k => { if (r._g[k].fact !== null) sums[k] += r._g[k].fact; });
        });
        const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
        const kpis = [
            ['Курси пройдено', asg ? cmp + ' / ' + asg : '—', asg ? Math.round(cmp / asg * 100) + '%' : ''],
            ['Цілі виконано', withG ? gDone + ' / ' + withG : '—', withG ? Math.round(gDone / withG * 100) + '%' : ''],
            ['Кількість, шт.', fmt(sumPcs), ''],
            ['Обіг, грн.', fmt(sumUah), '']
        ];
        const kw = (tw - 3 * 14) / 4;
        kpis.forEach((k, i) => {
            const x = PAD + i * (kw + 14), y = TOP - 30 - 24 + 8;
            ctx.save(); ctx.shadowColor = 'rgba(15,30,60,.12)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4; ctx.fillStyle = '#fff'; rr(ctx, x, y, kw, KPIH, 14); ctx.fill(); ctx.restore();
            T(k[0].toUpperCase(), x + 16, y + 22, '700 12px ' + FONT, '#7b8497');
            T(k[1], x + 16, y + 52, '800 27px ' + FONT, '#0b1f3a');
            if (k[2]) T(k[2], x + kw - 16, y + 52, '800 18px ' + FONT, '#16a34a', 'right');
        });

        // таблиця
        let y = TOP + KPIH - 18;
        ctx.fillStyle = '#0b1f3a'; rr(ctx, PAD, y, tw, HH, 10); ctx.fill();
        let x = PAD;
        COLS.forEach(c => { const cx = c.a === 'l' ? x + 12 : x + c.w / 2; T(c.k === 'name' ? data.first : c.t, cx, y + HH / 2, '700 13px ' + FONT, '#fff', c.a === 'l' ? 'left' : 'center'); x += c.w; });
        y += HH;
        const tint = pct => pct >= 100 ? ['#dcfce7', '#15803d'] : pct >= 50 ? ['#fef3c7', '#b45309'] : ['#fee2e2', '#b91c1c'];
        rows.forEach((r, i) => {
            ctx.fillStyle = i % 2 ? '#f7f9fc' : '#ffffff'; ctx.fillRect(PAD, y, tw, RH);
            ctx.fillStyle = '#e6eaf2'; ctx.fillRect(PAD, y + RH - 1, tw, 1);
            let cx0 = PAD;
            COLS.forEach(c => {
                const mid = y + RH / 2;
                if (c.g) {
                    const o = r._g[c.k];
                    if (o.goal !== null && o.done !== null) { const t = tint(o.done); ctx.fillStyle = t[0]; rr(ctx, cx0 + 5, y + 5, c.w - 10, RH - 10, 8); ctx.fill(); T(fmtU(c.k, o.fact), cx0 + c.w / 2, y + RH / 2 - 7, '800 14px ' + FONT, t[1], 'center'); T('ціль ' + fmtU(c.k, o.goal), cx0 + c.w / 2, y + RH / 2 + 10, '600 10.5px ' + FONT, t[1], 'center'); }
                    else T(fmtU(c.k, o.fact), cx0 + c.w / 2, mid, o.fact === null ? '600 14px ' + FONT : '700 14px ' + FONT, o.fact === null ? '#b0b7c6' : '#1f2a44', 'center');
                } else if (c.k === 'courses') {
                    const full = r._m.totalAssigned > 0 && r._m.completed === r._m.totalAssigned;
                    T(r.courses, cx0 + c.w / 2, mid, '800 14px ' + FONT, full ? '#16a34a' : '#1f2a44', 'center');
                } else if (c.a === 'l') {
                    ctx.font = (c.k === 'name' ? '700 14px ' : '600 13px ') + FONT; T(fit(ctx, r[c.k], c.w - 20), cx0 + 12, mid, (c.k === 'name' ? '700 14px ' : '600 13px ') + FONT, c.k === 'name' ? '#0b1f3a' : '#5b6579');
                } else T(r[c.k], cx0 + c.w / 2, mid, '600 14px ' + FONT, c.k === 'n' ? '#9aa3b5' : '#1f2a44', 'center');
                cx0 += c.w;
            });
            y += RH;
        });
        // підсумок
        ctx.fillStyle = '#0b1f3a'; rr(ctx, PAD, y + 6, tw, RH, 10); ctx.fill();
        const tot = { name: data.kids ? 'Разом по всіх / середнє' : 'Разом / середнє', courses: asg ? cmp + '/' + asg : '—', pcs: fmtU('pcs', sumPcs), uah: fmtU('uah', sumUah), plan: fmtU('plan', avg(avgs.plan)), eff: fmtU('eff', avg(avgs.eff)), share: fmtU('share', avg(avgs.share)), smart: sums.smart ? fmtU('smart', sums.smart) : '—', cards: sums.cards ? fmtU('cards', sums.cards) : '—' };
        x = PAD; COLS.forEach(c => { const v = tot[c.k]; if (v) T(v, c.a === 'l' ? x + 12 : x + c.w / 2, y + 6 + RH / 2, '800 14px ' + FONT, '#fff', c.a === 'l' ? 'left' : 'center'); x += c.w; });
        y += RH + 6;
        // легенда
        let lx = PAD; y += 24;
        [['#dcfce7', 'ціль виконана'], ['#fef3c7', 'від 50% цілі'], ['#fee2e2', 'менше 50% цілі']].forEach(l => { ctx.fillStyle = l[0]; rr(ctx, lx, y - 8, 16, 16, 4); ctx.fill(); T(l[1], lx + 24, y, '600 12px ' + FONT, '#5b6579'); lx += 150; });
        T('SkillHUB Academy', W - PAD, y, '700 12px ' + FONT, '#9aa3b5', 'right');
        return cv;
    }

    function cleanup() {
        if (_url) { try { URL.revokeObjectURL(_url); } catch (e) {} _url = null; }
        if (_canvas) { _canvas.width = _canvas.height = 1; _canvas = null; }
        const o = $('mgrReportOverlay'); if (o) o.remove();
    }

    function toast(msg) { const b = $('mgrRepCopy'); if (b) { b.textContent = msg; } }

    async function copyImage() {
        const cv = _canvas; if (!cv) return;
        const btn = $('mgrRepCopy'); btn.disabled = true;
        const blobP = new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/png'));
        try {
            if (!(navigator.clipboard && window.ClipboardItem)) throw new Error('noclip');
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobP })]);
            toast('Скопійовано ✓');
            setTimeout(cleanup, 900);                       // після копіювання нічого не залишається
        } catch (e) {
            try {                                            // запасний шлях: системне меню «Поділитися» (без збереження)
                const blob = await blobP, file = new File([blob], 'report.png', { type: 'image/png' });
                if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); cleanup(); return; }
            } catch (e2) { if (e2 && e2.name === 'AbortError') { btn.disabled = false; return; } }
            toast('Утримуйте зображення → «Скопіювати»'); btn.disabled = false;
        }
    }

    let _mode = 'all';
    function render() {
        let data; try { data = collect(_mode); } catch (e) { alert('Не вдалося зібрати дані: ' + e.message); return false; }
        if (!data.rows.length) { alert(windowUserRole === 'owner' && _mode === 'all' ? 'Немає керівників із закріпленими співробітниками.' : 'Немає закріплених співробітників.'); return false; }
        if (_url) { try { URL.revokeObjectURL(_url); } catch (e) {} _url = null; }
        if (_canvas) { _canvas.width = _canvas.height = 1; }
        _canvas = draw(data);
        return true;
    }
    function showImage(cv, img) {
        cv.toBlob(b => { if (!b || cv !== _canvas) return; if (_url) URL.revokeObjectURL(_url); _url = URL.createObjectURL(b); img.src = _url; }, 'image/png');
    }
    function open() {
        cleanup();
        const owner = windowUserRole === 'owner';
        if (owner) _mode = 'all';
        else _mode = currentUser;
        if (!render()) return;
        const sel = owner ? `<select id="mgrRepSel" class="mr-sel"><option value="all">Усі керівники (зведений)</option>${managers().filter(m => teamOf(m).length).map(m => `<option value="${esc(m.login)}">${esc(m.name)}</option>`).join('')}</select>` : '';
        const o = document.createElement('div'); o.id = 'mgrReportOverlay'; o.className = 'mr-overlay';
        o.innerHTML = `<div class="mr-box"><div class="mr-head"><b>Звіт</b><button class="mr-x" aria-label="Закрити">✕</button></div>
            ${sel}<div class="mr-scroll"><img alt="Звіт"></div>
            <div class="mr-foot"><button class="btn btn-primary" id="mgrRepCopy">Копіювати звіт</button></div></div>`;
        o.addEventListener('click', e => { if (e.target === o || e.target.closest('.mr-x')) cleanup(); });
        document.body.appendChild(o);
        showImage(_canvas, o.querySelector('img'));
        $('mgrRepCopy').addEventListener('click', copyImage);
        const sl = $('mgrRepSel');
        if (sl) sl.addEventListener('change', () => { _mode = sl.value; if (render()) showImage(_canvas, o.querySelector('img')); });
    }
    window.openManagerReport = open;

    function ensureBtn() {
        const bar = $('managerActionBar'); if (!bar) return;
        let b = $('btnMgrReport');
        if (windowUserRole !== 'manager' && windowUserRole !== 'owner') { if (b) b.style.display = 'none'; return; }
        if (!b) {
            b = document.createElement('button'); b.id = 'btnMgrReport'; b.className = 'mr-btn'; b.textContent = '📊 Отримати звіт';
            b.onclick = open; bar.parentNode.insertBefore(b, bar.nextSibling);
        }
        b.style.display = 'block';
    }
    const _stmc = switchToMyCabinet;
    switchToMyCabinet = function () { const r = _stmc.apply(this, arguments); try { ensureBtn(); } catch (e) {} return r; };
})();
