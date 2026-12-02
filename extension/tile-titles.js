/* 6.12.21: на плитке только название; если сайт его не дал — домен.
   Перенос строк делает CSS (ui-unified.css), здесь только подстановка текста. */
(function () {
    'use strict';

    const domainOf = (url) => {
        try {
            return new URL(url).hostname.replace(/^www\./, '');
        } catch (e) {
            return '';
        }
    };

    const apply = () => {
        const app = window._speedDial;
        if (!app || !Array.isArray(app.tiles)) return;
        const byId = new Map(app.tiles.map(t => [t.id, t]));
        const tiles = document.querySelectorAll('.tile[data-tile-id]');
        for (let i = 0; i < tiles.length; i++) {
            const el = tiles[i];
            const titleEl = el.querySelector('.tile-title');
            if (!titleEl) continue;
            const tile = byId.get(el.dataset.tileId);
            if (!tile) continue;
            const domain = domainOf(tile.url || '');
            const title = String(tile.title || '').trim();
            const looksLikeUrl = !title ||
                /^https?:\/\//i.test(title) ||
                title === domain ||
                title === 'www.' + domain;
            const text = looksLikeUrl ? (domain || title) : title;
            if (titleEl.textContent !== text) titleEl.textContent = text;
        }
    };

    const schedule = () => setTimeout(apply, 60);
    setTimeout(apply, 400);
    setTimeout(apply, 1200);
    try {
        new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
})();
