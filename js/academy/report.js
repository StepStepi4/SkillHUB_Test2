/* ============================================================
   Звіти Керівника / Власника: таблиця -> PNG у буфер обміну.
   Два види: «Статистика» (план/факт показників) і «Навчання» (курси + цілі).
   Власник: «Розгорнутий» (керівники + їхні співробітники) або «Стислий» (лише керівники).
   Керівник: лише «Розгорнутий» (його співробітники).
   Нічого не зберігається: картинка живе лише в пам'яті, після копіювання/закриття стирається.
   Малюємо Canvas напряму (без сторонніх бібліотек, працює офлайн).
   ============================================================ */
(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const FONT = 'Inter, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    const SUF = { pcs: ' шт.', uah: ' грн.', plan: '%', eff: '%', share: '%', smart: ' шт.', cards: ' шт.' };
    const GK = ['pcs', 'uah', 'plan', 'eff', 'share', 'smart', 'cards'];

    // ---- колонки ----
    const C_N = { k: 'n', t: '№', w: 40, a: 'c' }, C_NAME = { k: 'name', t: 'Співробітник', w: 235, a: 'l' }, C_STORE = { k: 'store', t: 'Магазин', w: 170, a: 'l' };
    const C_GOALS = [
        { k: 'pcs', t: 'Послуги [шт]', w: 150, a: 'c', m: 'gf' },
        { k: 'uah', t: 'Послуги [грн]', w: 150, a: 'c', m: 'fact' },
        { k: 'planv', t: 'План', w: 140, a: 'c', m: 'planv' },
        { k: 'exec', t: 'Виконання плану', w: 170, a: 'c', m: 'exec' },
        { k: 'eff', t: 'Ефект-ть', w: 140, a: 'c', m: 'gf' },
        { k: 'share', t: 'Доля', w: 140, a: 'c', m: 'gf' },
        { k: 'smart', t: 'Smart', w: 130, a: 'c', m: 'gf' },
        { k: 'cards', t: 'Картки', w: 130, a: 'c', m: 'gf' }
    ];
    const COLS_STAT = [C_N, C_NAME, C_STORE].concat(C_GOALS);
    const COLS_EDU = [C_N, C_NAME, C_STORE,
        { k: 'courses', t: 'Призначені / Виконані курси', w: 190, a: 'c', m: 'courses' },
        { k: 'avg', t: 'Сер. бал', w: 80, a: 'c' }, { k: 'attempts', t: 'Спроб', w: 74, a: 'c' }, { k: 'time', t: 'Час', w: 96, a: 'c' }
    ].concat(C_GOALS);
    let _canvas = null, _url = null;

    // ---- допоміжні ----
    const num = v => { if (v === null || v === undefined || v === '') return null; const n = Number(String(v).replace(/[\s ]/g, '').replace('%', '').replace(',', '.')); return isNaN(n) ? null : n; };
    const fmt = n => n === null || n === undefined ? '—' : n.toLocaleString('uk-UA', { maximumFractionDigits: 1 });
    const fmtU = (k, n) => n === null || n === undefined ? '—' : fmt(n) + (SUF[k] || '');
    const low = v => String(v || '').toLowerCase().trim();
    const sumOf = a => { const x = a.filter(v => v !== null && v !== undefined); return x.length ? x.reduce((p, q) => p + q, 0) : null; };
    const avgOf = a => { const x = a.filter(v => v !== null && v !== undefined); return x.length ? x.reduce((p, q) => p + q, 0) / x.length : null; };
    const dur = sec => (typeof formatTimeSeconds === 'function') ? formatTimeSeconds(sec) : Math.round(sec / 60) + ' хв';
    const goalOf = (u, k) => { const f = (u.goalsFact && u.goalsFact[k]) || (u.goals && u.goals[k]) || {}, g = (u.goals && u.goals[k]) || (u.goalsFact && u.goalsFact[k]) || {}; return { fact: num(f.fact), goal: num(g.goal) }; };
    const planPct = r => (r.g.uah.goal > 0 && r.g.uah.fact !== null) ? Math.round(r.g.uah.fact / r.g.uah.goal * 1000) / 10 : null;   // Факт / План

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

    // ---- модель рядка ----
    function userRow(u) {
        const m = computeUserMetrics(u), r = { name: String(u.name || ''), store: (u.store && u.store !== '-') ? String(u.store) : '—', asg: m.totalAssigned || 0, done: m.completed || 0, att: m.attempts || 0, secs: m.timeSpent || 0, avg: num(m.avgScoreFormatted), g: {} };
        if (r.avg === 0) r.avg = null;
        GK.forEach(k => { r.g[k] = goalOf(u, k); });
        r.started = m.started || 0;
        // деталізація по курсах: ключ -> { name, score, att, st: 'done' | 'part' | 'none' }
        r.cr = {};
        (u.assigned || []).forEach(cn => {
            const key = getCleanName(cn); if (!key) return;
            const raw = (u.results || {})[cn] || (u.results || {})[key], pr = raw ? parseTestResultString(raw) : { attempts: 0, score: 0 };
            const started = pr.attempts > 0 || pr.score > 0;
            r.cr[key] = { name: cleanCourseTitle(cn), score: pr.score || 0, att: pr.attempts || 0, st: started ? (pr.score >= 80 ? 'done' : 'part') : 'none' };
        });
        return r;
    }
    // зведений рядок: власні «Факт…»/цілі особи (якщо внесені), інакше сума по підлеглих
    function aggRow(person, kids, label) {
        const r = { name: String(person.name || ''), store: label, head: true, asg: sumOf(kids.map(x => x.asg)) || 0, done: sumOf(kids.map(x => x.done)) || 0, att: sumOf(kids.map(x => x.att)) || 0, secs: sumOf(kids.map(x => x.secs)) || 0, avg: avgOf(kids.map(x => x.avg)), g: {} };
        r.crAgg = aggCourses(kids);
        GK.forEach(k => {
            const own = goalOf(person, k), pct = (k === 'plan' || k === 'eff' || k === 'share');
            // дані самого керівника (верхній рядок у таблиці) мають пріоритет: і факт, і ціль беруться з його рядка;
            // лише якщо їх там немає - сума по підлеглих (тільки тих, у кого є ціль)
            const paired = kids.filter(x => x.g[k].goal !== null && x.g[k].goal !== undefined && x.g[k].fact !== null && x.g[k].fact !== undefined);
            r.g[k] = {
                fact: own.fact !== null ? own.fact : (pct ? null : sumOf(paired.map(x => x.g[k].fact))),
                goal: own.goal !== null ? own.goal : (pct ? null : sumOf(paired.map(x => x.g[k].goal)))
            };
        });
        return r;
    }

    // mode: 'all' (лише Власник) або login керівника; type: 'stat' | 'edu'; view: 'full' | 'short'
    function collect(mode, type, view) {
        const me = eduDb.users.find(u => low(u.login) === low(currentUser)) || {};
        const edu = type === 'edu', cols = edu ? COLS_EDU : COLS_STAT, ttl = edu ? 'ЗВІТ: НАВЧАННЯ' : 'ЗВІТ: СТАТИСТИКА';
        const out = { me, edu, cols, rows: [], total: null, top: null, title: ttl };
        const row = (r, i, indent) => Object.assign(r, { n: String(i), indent: !!indent });
        if (windowUserRole === 'owner' && mode === 'all') {
            let n = 0; const heads = [], kidsAll = [];
            managers().forEach(m => {
                const t = teamOf(m); if (!t.length) return;
                const kids = t.map(userRow), h = aggRow(m, kids, '👥 ' + t.length);
                heads.push(h); out.rows.push(row(h, ++n, false));
                if (view !== 'short') kids.forEach(k => out.rows.push(row(k, '', true)));
                kidsAll.push(...kids);
            });
            out.top = aggRow(me, heads, '👥 ' + kidsAll.length); out.topName = me.name; out.leaves = kidsAll;
            out.total = totalOf(heads, out.top);
            out.sub = 'Керівник: ' + (me.name || '—'); out.first = 'Керівник / співробітник'; out.count = (view === 'short' ? 'Керівників: ' + heads.length : 'Керівників: ' + heads.length + ' · 👥 ' + kidsAll.length);
            if (edu) eduCols(out);
            return out;
        }
        let mgr = me; if (windowUserRole === 'owner') mgr = eduDb.users.find(u => low(u.login) === low(mode)) || me;
        const kids = teamOf(mgr).map(userRow);
        kids.forEach((k, i) => out.rows.push(row(k, i + 1, false)));
        out.top = aggRow(mgr, kids, '👥 ' + kids.length); out.topName = mgr.name; out.leaves = kids;
        out.total = totalOf(kids, out.top);
        out.sub = 'Керівник: ' + (mgr.name || '—'); out.first = 'Співробітник'; out.count = 'Співробітників: ' + kids.length;
        if (edu) eduCols(out);
        return out;
    }
    // «Разом»: суми (проценти виконання не сумуються - рахуються від плану)
    // колонки звіту «Навчання»: без цілей/плану, зате по одній колонці на кожен курс
    function eduCols(out) {
        const names = {}, order = [];
        (out.leaves || []).forEach(x => Object.keys(x.cr || {}).forEach(k => { if (!names[k]) { names[k] = x.cr[k].name; order.push(k); } }));
        out.courseKeys = order;
        out.cols = [C_N, C_NAME, C_STORE,
            { k: 'courses', t: 'Призначені / Виконані курси', w: 150, a: 'c', m: 'courses' },
            { k: 'avg', t: 'Сер. бал', w: 76, a: 'c' }, { k: 'attempts', t: 'Спроб', w: 66, a: 'c' }, { k: 'time', t: 'Час', w: 90, a: 'c' }
        ].concat(order.map(k => ({ k: 'c:' + k, ck: k, t: names[k], w: 118, a: 'c', m: 'crs' })));
        const L = out.leaves || [];
        out.eduStat = { n: L.length, all: L.filter(x => x.asg > 0 && x.done >= x.asg).length, prog: L.filter(x => x.done < x.asg && x.started > 0).length, none: L.filter(x => x.asg > 0 && x.started === 0).length };
    }
    // по курсах: скільком призначено / скільки склали (для зведених рядків)
    function aggCourses(list) {
        const o = {};
        list.forEach(x => {
            if (x.cr) Object.keys(x.cr).forEach(k => { const e = o[k] || (o[k] = { n: 0, d: 0 }); e.n++; if (x.cr[k].st === 'done') e.d++; });
            else if (x.crAgg) Object.keys(x.crAgg).forEach(k => { const e = o[k] || (o[k] = { n: 0, d: 0 }); e.n += x.crAgg[k].n; e.d += x.crAgg[k].d; });
        });
        return o;
    }
    // «Разом» = дані з верхнього рядка керівника (його власні цілі/план/факт), якщо вони внесені; інакше сума по рядках
    function totalOf(list, top) {
        const r = { name: 'Разом', store: '', total: true, asg: sumOf(list.map(x => x.asg)) || 0, done: sumOf(list.map(x => x.done)) || 0, att: sumOf(list.map(x => x.att)) || 0, secs: sumOf(list.map(x => x.secs)) || 0, avg: null, g: {} };
        GK.forEach(k => { r.g[k] = (k === 'plan' || k === 'eff' || k === 'share') ? { fact: null, goal: null } : { fact: sumOf(list.map(x => x.g[k].fact)), goal: sumOf(list.map(x => x.g[k].goal)) }; });
        r.crAgg = aggCourses(list);
        if (top && top.g) GK.forEach(k => { const o = top.g[k]; if (o && (o.fact !== null && o.fact !== undefined || o.goal !== null && o.goal !== undefined)) r.g[k] = { fact: o.fact, goal: o.goal }; });
        return r;
    }

    // ---- малювання ----
    function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function fit(ctx, text, maxW) { if (ctx.measureText(text).width <= maxW) return text; let s = text; while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…'; }
    const GREEN = '#d1fae5', GREEN_T = '#047857', RED = '#fee2e2', RED_T = '#b91c1c';
    // колір комірки: зелений - ціль/план закрито, червоний - нуль
    const tone = (fact, goal) => (fact === null || fact === undefined) ? null : (fact === 0 ? 'r' : (goal !== null && goal !== undefined && goal > 0 && fact >= goal ? 'g' : null));
    const gfText = (k, o) => o.fact === null && o.goal === null ? '—' : (o.goal === null ? '—' : fmt(o.goal) + (PCTK(k) ? '%' : '')) + ' / ' + (o.fact === null ? '—' : fmt(o.fact) + (SUF[k] || ''));
    const PCTK = k => k === 'eff' || k === 'share' || k === 'plan';

    function draw(data) {
        const rows = data.rows, COLS = data.cols, edu = data.edu, PAD = 28, RH = 46, HH = edu ? 74 : 48, HB = 132, TH = 68, TG = 12;
        const tw = COLS.reduce((a, c) => a + c.w, 0), W = tw + PAD * 2;
        const tilesH = TH * 2 + TG, tableY = HB - 22 + tilesH + 22;
        const H = tableY + HH + rows.length * RH + RH + 8 + 56 + PAD;
        // Масштаб: цільова ширина ≈2200 px (чітко на екрані й у месенджері, PNG невеликий); безпечні для iOS межі полотна:
        // площа ≤ 11 Мп, жодна сторона ≤ 12000 px (інакше Safari мовчки обрізає/псує знизу). Нижче 1× не опускаємось без потреби.
        let sc = Math.min(3, 2200 / W);
        sc = Math.min(sc, Math.sqrt(11e6 / (W * H)), 12000 / H, 12000 / W); if (sc < 0.5) sc = 0.5;
        const cv = document.createElement('canvas'); cv.width = Math.round(W * sc); cv.height = Math.round(H * sc);
        const ctx = cv.getContext('2d'); ctx.scale(sc, sc); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.textBaseline = 'middle';
        const T = (txt, x, y, font, color, al) => { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = al || 'left'; ctx.fillText(txt, x, y); };

        ctx.fillStyle = '#f2f4f8'; ctx.fillRect(0, 0, W, H);
        const g = ctx.createLinearGradient(0, 0, W, HB); g.addColorStop(0, '#0b1f3a'); g.addColorStop(1, edu ? '#3b3a8f' : '#0f6b4a');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, HB);
        T(data.title, PAD, 40, '800 28px ' + FONT, '#ffffff');
        const now = new Date(), ds = now.toLocaleDateString('uk-UA', { day: '2-digit', month: 'long', year: 'numeric' }) + ', ' + now.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
        T(data.sub, PAD, 76, '600 17px ' + FONT, 'rgba(255,255,255,.88)');
        T(ds, W - PAD, 40, '600 16px ' + FONT, 'rgba(255,255,255,.8)', 'right');
        T(data.count, W - PAD, 76, '700 17px ' + FONT, '#ffffff', 'right');

        // ---- плитки шапки: дані зі «строки» керівника (Власника) ----
        const top = data.top, tp = planPct(top);
        const gfTile = (k, label) => [label, gfText(k, top.g[k]), tone(top.g[k].fact, top.g[k].goal)];
        const tiles = [];
        if (edu) {
            const es = data.eduStat || { n: 0, all: 0, prog: 0, none: 0 };
            tiles.push(['Призначені / Виконані курси', top.asg + ' / ' + top.done, tone(top.done, top.asg)], ['Сер. бал', top.avg !== null ? Math.round(top.avg) + '%' : '—', null], ['Спроб тестів', top.att ? String(top.att) : '—', null], ['Час навчання', top.secs ? dur(top.secs) : '—', null],
                ['Усі курси пройшли', es.all + ' з ' + es.n, es.n && es.all >= es.n ? 'g' : null], ['У процесі', String(es.prog), null], ['Не розпочали', String(es.none), es.none ? 'r' : null], ['Курси складено, %', top.asg ? Math.round(top.done / top.asg * 100) + '%' : '—', null, top.asg ? top.done / top.asg * 100 : null]);
        } else {
            tiles.push(gfTile('pcs', 'Послуги [шт]  ціль / факт'), gfTile('eff', 'Ефект-ть  ціль / факт'), gfTile('share', 'Доля  ціль / факт'), gfTile('smart', 'Смарт  ціль / факт'.replace('Смарт', 'Smart')));
            tiles.push(['План, грн.', fmtU('uah', top.g.uah.goal), null], ['Послуги [грн]  факт', fmtU('uah', top.g.uah.fact), tone(top.g.uah.fact, top.g.uah.goal)], ['Виконання плану', tp === null ? '—' : fmt(tp) + '%', tp === null ? null : (tp >= 100 ? 'g' : tp === 0 ? 'r' : null), tp], gfTile('cards', 'Картки  ціль / факт'));
        }
        const kw = (tw - 3 * 14) / 4;
        tiles.forEach((k, i) => {
            const x = PAD + (i % 4) * (kw + 14), y = HB - 22 + Math.floor(i / 4) * (TH + TG);
            const fg = k[2] === 'g' ? GREEN_T : k[2] === 'r' ? RED_T : '#0b1f3a';
            ctx.save(); ctx.shadowColor = 'rgba(15,30,60,.12)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3; ctx.fillStyle = '#ffffff'; rr(ctx, x, y, kw, TH, 12); ctx.fill(); ctx.restore();
            T(k[0].toUpperCase(), x + 14, y + 19, '700 11px ' + FONT, '#6b7488');
            T((k[2] === 'g' ? '✓ ' : '') + k[1], x + 14, y + 46, '800 23px ' + FONT, fg);
            if (k[3] !== undefined && k[3] !== null) bar(ctx, x + kw - 100, y + 40, 86, k[3]);   // шкала виконання плану
        });

        // ---- таблиця ----
        let y = tableY;
        ctx.fillStyle = '#0b1f3a'; rr(ctx, PAD, y, tw, HH, 10); ctx.fill();
        let x = PAD;
        COLS.forEach(c => {
            const t = c.k === 'name' ? data.first : c.t, cx = c.a === 'l' ? x + 12 : x + c.w / 2, al = c.a === 'l' ? 'left' : 'center';
            if (c.m === 'crs') {
                ctx.font = '700 11.5px ' + FONT; const words = String(c.t).split(/\s+/), lines = []; let cur = '';
                words.forEach(w => { const tryL = cur ? cur + ' ' + w : w; if (ctx.measureText(tryL).width > c.w - 12 && cur) { lines.push(cur); cur = w; } else cur = tryL; }); if (cur) lines.push(cur);
                const ls = lines.slice(0, 4); if (lines.length > 4) ls[3] = fit(ctx, ls[3] + '…', c.w - 12);
                ls.forEach((ln, li) => T(fit(ctx, ln, c.w - 10), cx, y + HH / 2 + (li - (ls.length - 1) / 2) * 14, '700 11.5px ' + FONT, '#fff', 'center'));
            } else if (c.w < 200 && t.length > 12 && t.indexOf(' ') > 0) { const parts = t.split(' / '); const two = parts.length > 1 ? parts : [t.slice(0, t.indexOf(' ')), t.slice(t.indexOf(' ') + 1)]; T(two[0], cx, y + 15, '700 12.5px ' + FONT, '#fff', al); T(two[1], cx, y + 31, '700 12.5px ' + FONT, '#fff', al); }
            else if (c.t.length > 22) { const parts = c.t.split(' / '); T(parts[0] + ' /', cx, y + 15, '700 12.5px ' + FONT, '#fff', al); T(parts[1], cx, y + 31, '700 12.5px ' + FONT, '#fff', al); }
            else T(t, cx, y + HH / 2, '700 13px ' + FONT, '#fff', al);
            x += c.w;
        });
        y += HH;

        const cell = (c, r, cx0, y0) => {
            const mid = y0 + RH / 2, cx = cx0 + c.w / 2;
            let tn = null, txt = '', pct = null;
            if (c.m === 'gf') { const o = r.g[c.k]; txt = gfText(c.k, o); tn = tone(o.fact, o.goal); if (o.fact === null && o.goal === null) tn = null; }
            else if (c.m === 'fact') { const o = r.g.uah; txt = o.fact === null ? '—' : fmtU('uah', o.fact); tn = tone(o.fact, o.goal); }
            else if (c.m === 'planv') { txt = r.g.uah.goal === null ? '—' : fmtU('uah', r.g.uah.goal); }
            else if (c.m === 'exec') { pct = planPct(r); txt = pct === null ? '—' : fmt(pct) + '%'; tn = pct === null ? null : (pct >= 100 ? 'g' : pct === 0 ? 'r' : null); }
            else if (c.m === 'courses') { txt = r.asg ? r.asg + ' / ' + r.done : '—'; tn = r.asg ? (r.done === 0 ? 'r' : (r.done >= r.asg ? 'g' : null)) : null; }
            else if (c.m === 'crs') {
                if (r.cr) { const e = r.cr[c.ck]; if (!e) txt = '·'; else if (e.st === 'done') { txt = e.score + '%'; tn = 'g'; } else if (e.st === 'part') { txt = e.score + '%'; tn = 'y'; } else { txt = '0'; tn = 'r'; } }
                else if (r.crAgg) { const e = r.crAgg[c.ck]; if (!e || !e.n) txt = '·'; else { txt = e.d + ' / ' + e.n; tn = e.d >= e.n ? 'g' : (e.d === 0 ? 'r' : null); } }
            }
            else if (c.k === 'avg') txt = r.avg !== null && r.avg !== undefined ? Math.round(r.avg) + '%' : '—';
            else if (c.k === 'attempts') txt = r.att ? String(r.att) : '—';
            else if (c.k === 'time') txt = r.secs ? dur(r.secs) : '—';
            const col = tn === 'g' ? GREEN_T : tn === 'r' ? RED_T : tn === 'y' ? '#92400e' : (txt === '—' || txt === '·' ? '#b0b7c6' : '#111827');
            // колір - лише «таблетка» навколо значення (не вся комірка): рядки не зливаються, зелений/червоний не змішуються
            const pill = (w, yy, h) => { ctx.fillStyle = tn === 'g' ? GREEN : tn === 'y' ? '#fef3c7' : RED; rr(ctx, cx - w / 2, yy - h / 2, w, h, h / 2); ctx.fill(); };
            if (c.m === 'exec' && pct !== null) {
                const lab = (tn === 'g' ? '✓ ' : '') + txt; ctx.font = '800 14px ' + FONT; const w = ctx.measureText(lab).width + 20;
                if (tn) pill(w, mid - 6, 24);
                T(lab, cx, mid - 6, '800 14px ' + FONT, col, 'center'); bar(ctx, cx0 + 22, mid + 11, c.w - 44, pct);
            } else if (c.m === 'gf' && txt !== '—') {
                const o = r.g[c.k], gs = o.goal === null ? '—' : fmt(o.goal) + (PCTK(c.k) ? '%' : ''), fs = o.fact === null ? '—' : fmt(o.fact) + (SUF[c.k] || '');
                const fG = '600 12.5px ' + FONT, fF = '800 14px ' + FONT, fS = '500 13px ' + FONT, pre = tn === 'g' ? '✓ ' : '';
                ctx.font = fG; const w1 = ctx.measureText(gs).width; ctx.font = fS; const w2 = ctx.measureText('  /  ').width; ctx.font = fF; const w3 = ctx.measureText(pre + fs).width;
                const tot = w1 + w2 + w3; if (tn) pill(tot + 22, mid, 28);
                let px = cx - tot / 2;
                T(gs, px, mid, fG, tn ? col : '#7b8497', 'left'); px += w1;                 // ціль - приглушена
                T('  /  ', px, mid, fS, '#c0c7d4', 'left'); px += w2;
                T(pre + fs, px, mid, fF, col, 'left');                                        // факт - жирний
            } else {
                if (tn) { ctx.font = '800 13.5px ' + FONT; pill(ctx.measureText((tn === 'g' ? '✓ ' : '') + txt).width + 22, mid, 28); }
                T((tn === 'g' ? '✓ ' : '') + txt, cx, mid, (tn ? '800 ' : '700 ') + '13.5px ' + FONT, col, 'center');
            }
        };
        const drawRow = (r, y0) => {
            let cx0 = PAD;
            COLS.forEach(c => {
                if (c.m || c.k === 'avg' || c.k === 'attempts' || c.k === 'time') cell(c, r, cx0, y0);
                else if (c.k === 'n') T(r.n || '', cx0 + c.w / 2, y0 + RH / 2, '600 13px ' + FONT, '#9aa3b5', 'center');
                else if (c.a === 'l') { const f = ((c.k === 'name' && !r.indent) ? '800 14px ' : (c.k === 'name' ? '600 13.5px ' : '600 13px ')) + FONT, off = (c.k === 'name' && r.indent) ? 24 : 0; ctx.font = f; T(fit(ctx, r[c.k] || '', c.w - 20 - off), cx0 + 12 + off, y0 + RH / 2, f, c.k === 'name' ? '#0b1f3a' : '#5b6579'); }
                cx0 += c.w;
            });
        };
        const tableTop = y; let zi = 0;
        rows.forEach(r => {
            ctx.fillStyle = r.head ? '#e3eaf7' : (zi++ % 2 ? '#f6f8fc' : '#ffffff'); if (r.head) zi = 0;
            ctx.fillRect(PAD, y, tw, RH); ctx.fillStyle = r.head ? '#8fa7cf' : '#e2e7f0'; ctx.fillRect(PAD, y + RH - 1, tw, r.head ? 2 : 1);
            let vx = PAD; ctx.fillStyle = 'rgba(15,30,60,.06)'; COLS.forEach((c, ci) => { vx += c.w; if (ci < COLS.length - 1) ctx.fillRect(vx - 1, y + 6, 1, RH - 12); });   // тонкі розділювачі колонок
            drawRow(r, y); y += RH;
        });
        ctx.strokeStyle = '#c3cbdc'; ctx.lineWidth = 1; ctx.strokeRect(PAD + .5, tableTop + .5, tw - 1, rows.length * RH - 1);
        // «Разом»
        y += 8; ctx.fillStyle = '#c7d3ea'; rr(ctx, PAD, y, tw, RH, 8); ctx.fill(); drawRow(data.total, y); y += RH + 22;
        ctx.strokeStyle = '#7f95bd'; ctx.lineWidth = 1.5; rr(ctx, PAD, y - 22 - RH, tw, RH, 8); ctx.stroke();
        let lx = PAD;
        (edu ? [[GREEN, GREEN_T, '✓ склав (≥80%)'], ['#fef3c7', '#92400e', 'є спроби, <80%'], [RED, RED_T, 'не розпочато']] : [[GREEN, GREEN_T, '✓ ціль / план закрито'], [RED, RED_T, 'нуль']]).forEach(l => { ctx.font = '700 12px ' + FONT; const w = ctx.measureText(l[2]).width + 20; ctx.fillStyle = l[0]; rr(ctx, lx, y - 11, w, 22, 11); ctx.fill(); T(l[2], lx + 10, y, '700 12px ' + FONT, l[1]); lx += w + 14; });
        T(edu ? 'У клітинках курсів: бал тесту; «·» — курс не призначено; у зведених рядках — склали / призначено' : 'Формат «ціль / факт»,  Виконання плану = факт ÷ план', lx + 10, y, '500 12px ' + FONT, '#7b8497');
        T('SkillHUB Academy', W - PAD, y, '700 12px ' + FONT, '#9aa3b5', 'right');
        return cv;
    }
    // шкала виконання: чорна, зелена від 100%
    function bar(ctx, x, y, w, pct) {
        const p = Math.max(0, Math.min(100, pct)), h = 4;
        ctx.fillStyle = 'rgba(0,0,0,.14)'; rr(ctx, x, y, w, h, 2); ctx.fill();
        if (p > 0) { ctx.fillStyle = pct >= 100 ? '#16a34a' : '#111111'; rr(ctx, x, y, Math.max(h, w * p / 100), h, 2); ctx.fill(); }
    }

    // ---- вікно, копіювання ----
    function cleanup() {
        if (_url) { try { URL.revokeObjectURL(_url); } catch (e) {} _url = null; }
        if (_canvas) { _canvas.width = _canvas.height = 1; _canvas = null; }
        const o = $('mgrReportOverlay'); if (o) o.remove();
    }
    function toast(msg) { const b = $('mgrRepCopy'); if (b) { b.textContent = msg; } }
    // ---- Віддача звіту ----
    // 1) «Файлом»: PDF із вбудованим РОДОВИМ зображенням (без втрат). Telegram надсилає PDF як документ - без стиснення.
    //    Системне меню «Поділитися» передає файл напряму (на диск нічого не зберігається); якщо його немає - завантаження.
    // 2) «Копіювати»: PNG у буфер обміну (як зображення; Telegram сам його стискає - обмеження месенджера).
    function fileBase() {
        const d = new Date(), f = x => String(x).padStart(2, '0');
        return `Звіт_${d.getFullYear()}-${f(d.getMonth() + 1)}-${f(d.getDate())}_${f(d.getHours())}${f(d.getMinutes())}`;
    }
    async function deflate(u8) {
        const cs = new CompressionStream('deflate'), w = cs.writable.getWriter();
        w.write(u8); w.close();
        return new Uint8Array(await new Response(cs.readable).arrayBuffer());
    }
    // PDF без залежностей: одна сторінка, зображення RGB 8 біт (Flate + PNG-предиктор), масштаб 150 dpi
    async function makePdf(cv) {
        const W = cv.width, H = cv.height, id = cv.getContext('2d').getImageData(0, 0, W, H).data;
        const raw = new Uint8Array(H * (W * 3 + 1));
        let o = 0;
        for (let y = 0; y < H; y++) {
            raw[o++] = 0;                                              // фільтр рядка: None
            for (let x = 0, i = y * W * 4; x < W; x++, i += 4) {
                const a = id[i + 3] / 255;                              // прозорість -> на білий
                raw[o++] = Math.round(id[i] * a + 255 * (1 - a)); raw[o++] = Math.round(id[i + 1] * a + 255 * (1 - a)); raw[o++] = Math.round(id[i + 2] * a + 255 * (1 - a));
            }
        }
        const z = await deflate(raw), k = 72 / 150, pw = (W * k).toFixed(2), ph = (H * k).toFixed(2), enc = new TextEncoder(), parts = [], offs = [];
        let pos = 0; const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); pos += b.length; };
        put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
        const obj = (n, body) => { offs[n] = pos; put(`${n} 0 obj\n${body}\nendobj\n`); };
        obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
        obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
        obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
        offs[4] = pos; put(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 3 /BitsPerComponent 8 /Columns ${W} >> /Length ${z.length} >>\nstream\n`); put(z); put('\nendstream\nendobj\n');
        const cs = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
        obj(5, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
        const xr = pos; let t = 'xref\n0 6\n0000000000 65535 f \n';
        for (let n = 1; n <= 5; n++) t += String(offs[n]).padStart(10, '0') + ' 00000 n \n';
        put(t + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF\n`);
        return new Blob(parts, { type: 'application/pdf' });
    }
    function pngBlob(cv) { return new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/png')); }
    function setBtns(dis) { ['mgrRepFile', 'mgrRepCopy'].forEach(i => { const b = $(i); if (b) b.disabled = dis; }); }
    function say(id, msg, keep) { const b = $(id); if (!b) return; if (!b.dataset.t) b.dataset.t = b.textContent; b.textContent = msg; if (!keep) setTimeout(() => { if (b.isConnected) b.textContent = b.dataset.t; }, 2200); }
    async function shareOrSave(blob, name, type, btnId) {
        try {
            const file = new File([blob], name, { type: type });
            if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Звіт SkillHUB' }); say(btnId, 'Готово ✓'); setBtns(false); return true; }
        } catch (e) { if (e && e.name === 'AbortError') { setBtns(false); return true; } }
        try {
            const u = URL.createObjectURL(blob), a = document.createElement('a');
            a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(u), 30000); say(btnId, 'Файл збережено ✓'); setBtns(false); return true;
        } catch (e) { return false; }
    }
    async function sendFile() {
        const cv = _canvas; if (!cv) return;
        setBtns(true); say('mgrRepFile', 'Готую файл…', true);
        try {
            let blob, name;
            if (window.CompressionStream) { blob = await makePdf(cv); name = fileBase() + '.pdf'; }
            else { blob = await pngBlob(cv); name = fileBase() + '.png'; }
            if (!(await shareOrSave(blob, name, blob.type, 'mgrRepFile'))) { say('mgrRepFile', 'Не вдалося'); setBtns(false); }
        } catch (e) { say('mgrRepFile', 'Помилка файлу'); setBtns(false); }
    }
    async function copyImage() {
        const cv = _canvas; if (!cv) return;
        setBtns(true);
        const blobP = pngBlob(cv);
        try {
            if (!(navigator.clipboard && window.ClipboardItem)) throw new Error('noclip');
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobP })]);
            say('mgrRepCopy', 'Скопійовано ✓'); setBtns(false);
        } catch (e) {
            try { if (await shareOrSave(await blobP, fileBase() + '.png', 'image/png', 'mgrRepCopy')) return; } catch (e2) {}
            say('mgrRepCopy', 'Утримуйте зображення → «Копіювати»'); setBtns(false);
        }
    }

    let _mode = 'all', _type = 'stat', _view = 'full';
    function render() {
        let data; try { data = collect(_mode, _type, _view); } catch (e) { alert('Не вдалося зібрати дані: ' + e.message); return false; }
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
        _mode = owner ? 'all' : currentUser; _type = 'stat'; _view = 'full';
        if (!render()) return;
        const sel = owner ? `<select id="mgrRepSel" class="mr-sel"><option value="all">Усі керівники</option>${managers().filter(m => teamOf(m).length).map(m => `<option value="${esc(m.login)}">${esc(m.name)}</option>`).join('')}</select>` : '';
        const view = owner ? `<div class="mr-seg" id="mgrRepView"><button data-v="full" class="on">Розгорнутий</button><button data-v="short">Стислий</button></div>` : '';
        const o = document.createElement('div'); o.id = 'mgrReportOverlay'; o.className = 'mr-overlay';
        o.innerHTML = `<div class="mr-box"><div class="mr-head"><b>Звіт</b><button class="mr-x" aria-label="Закрити">✕</button></div>
            <div class="mr-seg" id="mgrRepType"><button data-t="stat" class="on">Статистика</button><button data-t="edu">Навчання</button></div>
            ${sel}${view}<div class="mr-scroll"><img alt="Звіт"></div>
            <div class="mr-foot"><button class="btn btn-primary" id="mgrRepFile">📎 Отримати файлом</button><button class="btn btn-secondary" id="mgrRepCopy">Копіювати зображення</button></div></div>`;
        o.addEventListener('click', e => { if (e.target === o || e.target.closest('.mr-x')) cleanup(); });
        document.body.appendChild(o);
        const img = o.querySelector('img'), redraw = () => { if (render()) showImage(_canvas, img); };
        const syncView = () => { const v = $('mgrRepView'); if (v) v.style.display = _mode === 'all' ? '' : 'none'; };
        showImage(_canvas, img); syncView();
        $('mgrRepFile').addEventListener('click', sendFile);
        $('mgrRepCopy').addEventListener('click', copyImage);
        o.querySelectorAll('#mgrRepType button').forEach(b => b.addEventListener('click', () => { _type = b.dataset.t; o.querySelectorAll('#mgrRepType button').forEach(x => x.classList.toggle('on', x === b)); redraw(); }));
        o.querySelectorAll('#mgrRepView button').forEach(b => b.addEventListener('click', () => { _view = b.dataset.v; o.querySelectorAll('#mgrRepView button').forEach(x => x.classList.toggle('on', x === b)); redraw(); }));
        const sl = $('mgrRepSel'); if (sl) sl.addEventListener('change', () => { _mode = sl.value; syncView(); redraw(); });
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
