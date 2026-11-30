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
    const G = k => ({ k, g: 1 });
    const COLS_STAT = [
        { k: 'n', t: '№', w: 40, a: 'c' }, { k: 'name', t: 'Співробітник', w: 230, a: 'l' }, { k: 'store', t: 'Магазин', w: 220, a: 'l' },
        { k: 'pcs', t: 'Кількість', w: 130, a: 'c', g: 1, m: 'gf' }, { k: 'uah', t: 'Обіг', w: 160, a: 'c', g: 1, m: 'gf' },
        { k: 'plan', t: 'Виконання', w: 120, a: 'c', g: 1, m: 'gf' }, { k: 'eff', t: 'Ефект-ть', w: 110, a: 'c', g: 1, m: 'gf' },
        { k: 'share', t: 'Доля', w: 100, a: 'c', g: 1, m: 'gf' }, { k: 'smart', t: 'Smart', w: 100, a: 'c', g: 1, m: 'gf' }, { k: 'cards', t: 'Картки', w: 104, a: 'c', g: 1, m: 'gf' }
    ];
    const COLS_EDU = [
        { k: 'n', t: '№', w: 40, a: 'c' }, { k: 'name', t: 'Співробітник', w: 220, a: 'l' }, { k: 'store', t: 'Магазин', w: 190, a: 'l' },
        { k: 'courses', t: 'Курси', w: 84, a: 'c' }, { k: 'avg', t: 'Сер. бал', w: 80, a: 'c' }, { k: 'attempts', t: 'Спроб', w: 74, a: 'c' }, { k: 'time', t: 'Час', w: 96, a: 'c' },
        { k: 'pcs', t: 'Кількість', w: 118, a: 'c', g: 1, m: 'gd' }, { k: 'uah', t: 'Обіг', w: 164, a: 'c', g: 1, m: 'gd' },
        { k: 'plan', t: 'Виконання', w: 108, a: 'c', g: 1, m: 'gd' }, { k: 'eff', t: 'Ефект-ть', w: 100, a: 'c', g: 1, m: 'gd' },
        { k: 'share', t: 'Доля', w: 88, a: 'c', g: 1, m: 'gd' }, { k: 'smart', t: 'Smart', w: 90, a: 'c', g: 1, m: 'gd' }, { k: 'cards', t: 'Картки', w: 94, a: 'c', g: 1, m: 'gd' }
    ];
    const GK = ['pcs', 'uah', 'plan', 'eff', 'share', 'smart', 'cards'], PCT = { plan: 1, eff: 1, share: 1 };
    let _canvas = null, _url = null;

    const num = v => { if (v === null || v === undefined || v === '') return null; const n = Number(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
    const fmt = n => n === null || n === undefined ? '—' : n.toLocaleString('uk-UA', { maximumFractionDigits: 1 });
    const fmtU = (k, n) => n === null || n === undefined ? '—' : fmt(n) + (SUF[k] || '');
    const goalOf = (u, k) => { const o = (u.goalsFact && u.goalsFact[k]) || (u.goals && u.goals[k]) || {}; const g = (u.goals && u.goals[k]) || {}; return { fact: num(o.fact), goal: num(g.goal), done: num(g.done) }; };
    const low = v => String(v || '').toLowerCase().trim();
    const avgOf = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    const sumOf = a => a.length ? a.reduce((x, y) => x + y, 0) : null;
    const dur = sec => (typeof formatTimeSeconds === 'function') ? formatTimeSeconds(sec) : Math.round(sec / 60) + ' хв';

    // команда керівника; у Білокуренка рахуємо лише Продавців та Інфо з видачею
    function teamOf(mgr) {
        const nm = low(mgr.name), parts = nm.split(/\s+/).filter(Boolean), sh = parts.length >= 2 ? parts[0] + ' ' + parts[1] : nm;
        const onlySellers = /білокуренко/.test(nm);
        return eduDb.users.filter(u => {
            if (!u.name || !String(u.name).trim() || low(u.login) === low(mgr.login)) return false;
            const g = detectRoleGroup(u.role); if (g === 'guest' || g === 'owner' || g === 'manager') return false;
            if (onlySellers && !/продав|інфо|инфо|info/i.test(String(u.role || ''))) return false;
            const um = low(u.manager || u.director); if (!um) return false;
            return um === nm || um.includes(sh) || nm.includes(um);
        }).sort((a, b) => String(a.name).localeCompare(String(b.name), 'uk'));
    }
    function managers() { return eduDb.users.filter(u => u.name && detectRoleGroup(u.role) === 'manager').sort((a, b) => String(a.name).localeCompare(String(b.name), 'uk')); }

    function userRow(u, i) {
        const m = computeUserMetrics(u);
        const r = { n: String(i + 1), name: String(u.name || ''), store: (u.store && u.store !== '-') ? String(u.store) : '—', courses: m.totalAssigned ? m.completed + '/' + m.totalAssigned : '—', avg: m.avgScoreFormatted && m.avgScoreFormatted !== '0%' ? m.avgScoreFormatted : '—', attempts: m.attempts ? String(m.attempts) : '—', time: m.timeSpent ? dur(m.timeSpent) : '—', _m: { totalAssigned: m.totalAssigned, completed: m.completed, attempts: m.attempts || 0, time: m.timeSpent || 0 }, _g: {} };
        GK.forEach(k => { r._g[k] = goalOf(u, k); });
        return r;
    }
    // зведений рядок керівника: його власні «Факт…» (якщо внесені) або сума/середнє по команді
    function teamRow(mgr, members, i) {
        const rows = members.map(userRow), own = {}; GK.forEach(k => { own[k] = goalOf(mgr, k); });
        const ta = sumOf(rows.map(r => r._m.totalAssigned)) || 0, tc = sumOf(rows.map(r => r._m.completed)) || 0, at = sumOf(rows.map(r => r._m.attempts)) || 0, tm = sumOf(rows.map(r => r._m.time)) || 0;
        const av = avgOf(rows.map(x => num(String(x.avg).replace('%', ''))).filter(v => v !== null));
        const r = { n: String(i + 1), name: String(mgr.name), store: 'Команда: ' + members.length + ' осіб', courses: ta ? tc + '/' + ta : '—', avg: av !== null ? Math.round(av) + '%' : '—', attempts: at ? String(at) : '—', time: tm ? dur(tm) : '—', _m: { totalAssigned: ta, completed: tc, attempts: at, time: tm }, _g: {} };
        GK.forEach(k => {
            const facts = rows.map(x => x._g[k].fact).filter(v => v !== null);
            let fact = own[k].fact !== null ? own[k].fact : (PCT[k] ? avgOf(facts) : sumOf(facts));
            if (PCT[k]) { r._g[k] = { fact: own[k].fact, goal: own[k].goal, done: own[k].done }; return; }
            const withGoal = rows.filter(x => x._g[k].goal !== null);
            let goal = own[k].goal !== null ? own[k].goal : (sumOf(withGoal.map(x => x._g[k].goal)) || null);
            const ft = sumOf(facts) || 0;   // весь факт команди / сума цілей
            let done = own[k].done !== null ? own[k].done : (goal ? Math.round(((own[k].fact !== null ? own[k].fact : ft) / goal) * 1000) / 10 : null);
            r._g[k] = { fact, goal, done };
        });
        if (r._g.plan.fact === null) { const u = r._g.uah, p = r._g.pcs; r._g.plan.fact = u.done !== null ? u.done : (p.done !== null ? p.done : null); }   // виконання від плану, не середнє
        return r;
    }
    // mode: 'all' (лише Власник) або login керівника; type: 'stat' | 'edu'
    function collect(mode, type) {
        const me = eduDb.users.find(u => low(u.login) === low(currentUser)) || {};
        const edu = type === 'edu', cols = edu ? COLS_EDU : COLS_STAT, ttl = edu ? 'ЗВІТ НАВЧАННЯ' : 'ЗВІТ СТАТИСТИКА';
        if (windowUserRole === 'owner' && mode === 'all') {
            const rows = managers().map(m => ({ m, t: teamOf(m) })).filter(x => x.t.length).map((x, i) => teamRow(x.m, x.t, i));
            return { me, rows, cols, edu, title: ttl + ' · УСІ КЕРІВНИКИ', sub: 'Власник: ' + (me.name || '—'), first: 'Керівник', unit: 'Керівників', kids: true };
        }
        let mgr = me; if (windowUserRole === 'owner') mgr = eduDb.users.find(u => low(u.login) === low(mode)) || me;
        return { me: mgr, rows: teamOf(mgr).map(userRow), cols, edu, title: ttl, sub: 'Керівник: ' + (mgr.name || '—'), first: 'Співробітник', unit: 'Співробітників' };
    }

    function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function fit(ctx, text, maxW) { if (ctx.measureText(text).width <= maxW) return text; let s = text; while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…'; }
    const tint = pct => pct >= 100 ? ['#dcfce7', '#15803d'] : pct >= 50 ? ['#fef3c7', '#b45309'] : ['#fee2e2', '#b91c1c'];

    function draw(data) {
        const rows = data.rows, COLS = data.cols, edu = data.edu, PAD = 28, RH = 50, HH = 40, TOP = 150, KPIH = 78;
        const tw = COLS.reduce((a, c) => a + c.w, 0), W = tw + PAD * 2;
        const H = TOP + KPIH - 34 + HH + rows.length * RH + RH + 6 + 44 + PAD;
        let sc = Math.min(4, Math.sqrt(16.2e6 / (W * H))); if (sc < 0.8) sc = 0.8;   // максимальна чіткість (ліміт полотна iOS ≈16.7 Мп)
        const cv = document.createElement('canvas'); cv.width = Math.round(W * sc); cv.height = Math.round(H * sc);
        const ctx = cv.getContext('2d'); ctx.scale(sc, sc); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.textBaseline = 'middle';
        const T = (txt, x, y, font, color, al) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = al || 'left'; ctx.fillText(txt, x, y); };

        ctx.fillStyle = '#f2f4f8'; ctx.fillRect(0, 0, W, H);
        const g = ctx.createLinearGradient(0, 0, W, TOP); g.addColorStop(0, '#0b1f3a'); g.addColorStop(1, edu ? '#3b3a8f' : '#0f6b4a');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, TOP - 30);
        T(data.title, PAD, 44, '800 30px ' + FONT, '#ffffff');
        const now = new Date(), ds = now.toLocaleDateString('uk-UA', { day: '2-digit', month: 'long', year: 'numeric' }) + ', ' + now.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
        T(data.sub, PAD, 82, '600 17px ' + FONT, 'rgba(255,255,255,.85)');
        T(ds, W - PAD, 44, '600 16px ' + FONT, 'rgba(255,255,255,.8)', 'right');
        T(data.unit + ': ' + rows.length, W - PAD, 82, '700 17px ' + FONT, '#ffffff', 'right');

        // підсумки
        const col = k => rows.map(r => r._g[k]);
        const tot = {}; GK.forEach(k => {
            const f = col(k).map(o => o.fact).filter(v => v !== null);
            const gl = col(k).filter(o => o.goal !== null);
            const goal = PCT[k] ? null : sumOf(gl.map(o => o.goal)), gf = sumOf(gl.map(o => o.fact || 0)) || 0;
            tot[k] = { fact: PCT[k] ? null : sumOf(f), goal: goal || null, done: goal ? Math.round(((sumOf(f) || 0) / goal) * 1000) / 10 : null };   // весь факт / сума цілей
        });
        // «Виконання» в підсумку - від плану/цілі (обіг факт / обіг ціль), а не середнє; Ефект-ть і Доля у підсумку не усереднюємо
        tot.plan.fact = tot.uah.done !== null ? tot.uah.done : (tot.pcs.done !== null ? tot.pcs.done : null);
        const ta = sumOf(rows.map(r => r._m.totalAssigned)) || 0, tc = sumOf(rows.map(r => r._m.completed)) || 0, at = sumOf(rows.map(r => r._m.attempts)) || 0, tm = sumOf(rows.map(r => r._m.time)) || 0;
        let withG = 0, gDone = 0; rows.forEach(r => { const ks = GK.filter(k => r._g[k].goal !== null); if (ks.length) { withG++; if (ks.every(k => (r._g[k].done || 0) >= 100)) gDone++; } });
        const kpis = edu ? [
            ['Курси пройдено', ta ? tc + ' / ' + ta : '—', ta ? Math.round(tc / ta * 100) + '%' : ''],
            ['Цілі виконано', withG ? gDone + ' / ' + withG : '—', withG ? Math.round(gDone / withG * 100) + '%' : ''],
            ['Спроб тестів', at ? String(at) : '—', ''], ['Час навчання', tm ? dur(tm) : '—', '']
        ] : [
            ['Кількість, шт.', fmt(tot.pcs.fact), tot.pcs.done !== null ? fmt(tot.pcs.done) + '%' : ''],
            ['Обіг, грн.', fmt(tot.uah.fact), tot.uah.done !== null ? fmt(tot.uah.done) + '%' : ''],
            ['Виконання плану', fmtU('plan', tot.plan.fact), ''], ['Smart, шт.', fmtU('smart', tot.smart.fact), '']
        ];
        const kw = (tw - 3 * 14) / 4;
        kpis.forEach((k, i) => {
            const x = PAD + i * (kw + 14), y = TOP - 46;
            ctx.save(); ctx.shadowColor = 'rgba(15,30,60,.12)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4; ctx.fillStyle = '#fff'; rr(ctx, x, y, kw, KPIH, 14); ctx.fill(); ctx.restore();
            T(k[0].toUpperCase(), x + 16, y + 22, '700 12px ' + FONT, '#7b8497');
            T(k[1], x + 16, y + 52, '800 27px ' + FONT, '#0b1f3a');
            if (k[2]) T(k[2], x + kw - 16, y + 52, '800 18px ' + FONT, '#16a34a', 'right');
        });

        let y = TOP + KPIH - 18;
        ctx.fillStyle = '#0b1f3a'; rr(ctx, PAD, y, tw, HH, 10); ctx.fill();
        let x = PAD;
        COLS.forEach(c => { T(c.k === 'name' ? data.first : c.t, c.a === 'l' ? x + 12 : x + c.w / 2, y + HH / 2, '700 13px ' + FONT, '#fff', c.a === 'l' ? 'left' : 'center'); x += c.w; });
        y += HH;

        // колір за виконанням: зелений - виконано, червоний - нуль, бурштиновий - у процесі
        const stat = (pct, dark) => pct >= 100 ? (dark ? '#4ade80' : '#15803d') : (!pct || pct <= 0) ? (dark ? '#f87171' : '#dc2626') : (dark ? '#fbbf24' : '#b45309');
        const ink = dark => dark ? '#ffffff' : '#111827', mute = dark => dark ? '#cbd5e1' : '#7b8497';
        // клітинка показника: стат. - великий ФАКТ + дрібно «ціль»; навчання - великий % виконання + дрібно «факт / ціль»
        const goalCell = (c, o, cx0, y0, dark) => {
            const cx = cx0 + c.w / 2, mid = y0 + RH / 2, hasGoal = o.goal !== null;
            const d = hasGoal ? (o.done !== null ? o.done : (o.goal ? (o.fact || 0) / o.goal * 100 : 0)) : null;
            if (c.m === 'gd') {
                if (!hasGoal) { T('—', cx, mid, '600 14px ' + FONT, mute(dark), 'center'); return; }
                T(fmt(d) + '%', cx, mid - 8, '800 15px ' + FONT, stat(d, dark), 'center');
                T(fmtU(c.k, o.fact) + ' з ' + fmtU(c.k, o.goal), cx, mid + 11, '500 10.5px ' + FONT, mute(dark), 'center');
                return;
            }
            if (o.fact === null) { T('—', cx, mid, '600 14px ' + FONT, mute(dark), 'center'); return; }
            if (!hasGoal) { T(fmtU(c.k, o.fact), cx, mid, '700 14px ' + FONT, ink(dark), 'center'); return; }
            T(fmtU(c.k, o.fact), cx, mid - 8, '800 15px ' + FONT, stat(d, dark), 'center');
            T('ціль ' + fmtU(c.k, o.goal), cx, mid + 11, '500 10.5px ' + FONT, mute(dark), 'center');
        };
        const rowDraw = (r, y0, dark) => {
            let cx0 = PAD;
            COLS.forEach(c => {
                const mid = y0 + RH / 2;
                if (c.g) goalCell(c, r._g[c.k], cx0, y0, dark);
                else if (c.k === 'courses') {
                    const ta = r._m.totalAssigned, tc = r._m.completed, pc = ta ? Math.round(tc / ta * 100) : null;
                    if (!ta) T('—', cx0 + c.w / 2, mid, '600 14px ' + FONT, mute(dark), 'center');
                    else { T(tc + ' / ' + ta, cx0 + c.w / 2, mid - 8, '800 15px ' + FONT, stat(pc, dark), 'center'); T(pc + '%', cx0 + c.w / 2, mid + 11, '500 10.5px ' + FONT, mute(dark), 'center'); }
                }
                else if (c.a === 'l') { const f = (c.k === 'name' ? '700 14px ' : '600 13px ') + FONT; ctx.font = f; T(fit(ctx, r[c.k], c.w - 20), cx0 + 12, mid, f, dark ? '#fff' : (c.k === 'name' ? '#0b1f3a' : '#5b6579')); }
                else T(r[c.k], cx0 + c.w / 2, mid, '600 14px ' + FONT, dark ? '#fff' : (c.k === 'n' ? '#9aa3b5' : '#1f2a44'), 'center');
                cx0 += c.w;
            });
        };
        rows.forEach((r, i) => { ctx.fillStyle = i % 2 ? '#e9edf5' : '#ffffff'; ctx.fillRect(PAD, y, tw, RH); ctx.fillStyle = '#c9d1e0'; ctx.fillRect(PAD, y + RH - 1, tw, 1); rowDraw(r, y, false); y += RH; });
        ctx.strokeStyle = '#c9d1e0'; ctx.lineWidth = 1; rr(ctx, PAD + .5, TOP + KPIH - 18 + HH, tw - 1, rows.length * RH, 0); ctx.stroke();
        // підсумок
        ctx.fillStyle = '#0b1f3a'; rr(ctx, PAD, y + 6, tw, RH, 10); ctx.fill();
        rowDraw({ n: '', name: data.kids ? 'Разом по всіх' : 'Разом', store: '', courses: ta ? tc + '/' + ta : '—', avg: '', attempts: at ? String(at) : '—', time: tm ? dur(tm) : '—', _m: { totalAssigned: ta, completed: tc }, _g: tot }, y + 6, true);
        y += RH + 6;
        let lx = PAD; y += 24;
        [['#15803d', 'виконано (100%)'], ['#b45309', 'у процесі'], ['#dc2626', 'немає результату (0)']].forEach(l => { ctx.fillStyle = l[0]; ctx.beginPath(); ctx.arc(lx + 6, y, 6, 0, 7); ctx.fill(); T(l[1], lx + 20, y, '600 12px ' + FONT, '#5b6579'); lx += 190; });
        T(edu ? 'Великий % - виконання цілі, дрібно: факт з цілі' : 'Великі цифри - факт, дрібно: ціль', lx + 20, y, '500 12px ' + FONT, '#7b8497');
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

    let _mode = 'all', _type = 'stat';
    function render() {
        let data; try { data = collect(_mode, _type); } catch (e) { alert('Не вдалося зібрати дані: ' + e.message); return false; }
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
        _mode = owner ? 'all' : currentUser; _type = 'stat';
        if (!render()) return;
        const sel = owner ? `<select id="mgrRepSel" class="mr-sel"><option value="all">Усі керівники (зведений)</option>${managers().filter(m => teamOf(m).length).map(m => `<option value="${esc(m.login)}">${esc(m.name)}</option>`).join('')}</select>` : '';
        const o = document.createElement('div'); o.id = 'mgrReportOverlay'; o.className = 'mr-overlay';
        o.innerHTML = `<div class="mr-box"><div class="mr-head"><b>Звіт</b><button class="mr-x" aria-label="Закрити">✕</button></div>
            <div class="mr-seg"><button data-t="stat" class="on">Статистика</button><button data-t="edu">Навчання</button></div>
            ${sel}<div class="mr-scroll"><img alt="Звіт"></div>
            <div class="mr-foot"><button class="btn btn-primary" id="mgrRepCopy">Копіювати звіт</button></div></div>`;
        o.addEventListener('click', e => { if (e.target === o || e.target.closest('.mr-x')) cleanup(); });
        document.body.appendChild(o);
        const img = o.querySelector('img'), redraw = () => { if (render()) showImage(_canvas, img); };
        showImage(_canvas, img);
        $('mgrRepCopy').addEventListener('click', copyImage);
        o.querySelectorAll('.mr-seg button').forEach(b => b.addEventListener('click', () => { _type = b.dataset.t; o.querySelectorAll('.mr-seg button').forEach(x => x.classList.toggle('on', x === b)); redraw(); }));
        const sl = $('mgrRepSel'); if (sl) sl.addEventListener('change', () => { _mode = sl.value; redraw(); });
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
