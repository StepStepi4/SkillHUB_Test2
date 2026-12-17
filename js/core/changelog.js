/* «Що нового»: перелік змін застосунку. Нову версію додавайте ЗВЕРХУ масиву. */
(function () {
    const LOG_STATIC = [
        { ver: '2.5', date: '18.12.2026', items: [
            '🔥 Цілі: якщо Обіг (грн) відстає від темпу місяця, у вітальному вікні з’явиться блок «Варто поквапитись» з розрахунком, скільки ще потрібно',
            '🐞 У «Зворотному зв’язку» зʼявилось поле «Помітив баг?» (угорі вікна)',
            '⏱️ Зворотний зв’язок: відповіді можна надсилати не частіше разу на годину'
        ] },
        { ver: '2.4', date: '17.12.2026', items: [
            '🏆 Рейтинг регіону: натисніть на рядок — побачите, скільки ще потрібно, щоб побити результат (у числах або у %)',
            '🔎 Результат у рейтингу став більшим і читабельнішим',
            '🎖️ Мініатюри відзнак у рядках рейтингу, по натисканню — опис',
            '📤 Звіт можна зберегти файлом (PDF) або скопіювати як зображення',
            '🧪 Автотести таблиці: щоденний звіт власнику в Telegram'
        ] },
        { ver: '2.3', date: '08.12.2026', items: [
            '👥 Бот: «Звірка заявок» зі зміною продавця та кнопкою «Виконано»',
            '📲 Кнопка «Відкрити в браузері» для встановлення застосунку з Telegram',
            '⚡ Швидший запуск: кеші сервера прогріваються автоматично'
        ] }
    ];
    // Основне джерело - лист «⚙️Управління таблицею»: H дата, I версія, J текст (кожен рядок = пункт). Статичний список - резерв.
    function sheetLog() {
        try {
            const w = window.__whatsNew || [];
            return w.filter(r => r && (r.items || []).length);
        } catch (e) { return []; }
    }
    let LOG = LOG_STATIC;
    function refresh() { const w = sheetLog(); LOG = w.length ? w : LOG_STATIC; }
    window.__setWhatsNew = function (arr) { if (Array.isArray(arr) && arr.length) { LOG = arr; } };
    const KEY = 'skillhub_whatsnew_seen';
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
    const set = v => { try { localStorage.setItem(KEY, v); } catch (e) {} };

    function html() {
        return LOG.map((r, i) => '<div class="wn-rel' + (i === 0 ? ' wn-cur' : '') + '"><div class="wn-head"><b>Версія ' + esc(r.ver) + '</b>'
            + (i === 0 ? '<span class="wn-new">НОВЕ</span>' : '') + '<span class="wn-date">' + esc(r.date) + '</span></div><ul>'
            + r.items.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>').join('');
    }
    window.openWhatsNew = function () {
        refresh();
        const m = document.getElementById('whatsNewModal'); if (!m) return;
        document.getElementById('whatsNewBody').innerHTML = html();
        set(LOG[0].ver);
        const b = document.getElementById('whatsNewDot'); if (b) b.style.display = 'none';
        window.openModalBase('whatsNewModal');
    };
    // Автопоказ один раз після оновлення (не при першому запуску): чекаємо, поки користувач увійшов і інших вікон немає
    window.addEventListener('load', function () {
        refresh();
        const seen0 = get();
        if (seen0 === null) { set(LOG[0].ver); return; }
        if (seen0 === LOG[0].ver) return;
        let n = 0;
        const t = setInterval(function () {
            refresh();
            if (++n > 120 || get() === LOG[0].ver) { clearInterval(t); return; }
            const dot = document.getElementById('whatsNewDot'); if (dot) dot.style.display = '';
            const login = document.getElementById('loginView');
            const loginOn = login && login.offsetParent !== null && login.classList.contains('active');
            const busy = document.querySelector('.modal.show, .modal.active, .modal.open, .ach-pop');
            if (loginOn || busy || document.hidden) return;
            clearInterval(t); window.openWhatsNew();
        }, 1500);
    });
})();
