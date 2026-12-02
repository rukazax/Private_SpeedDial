/* 6.12.21: раскладка под фактические высоты
   1) строки папок и подпапок начинаются под шапкой;
   2) сетка плиток начинается под строками. */
(function () {
    'use strict';

    const ROWS = ['.folders-bar-wrap', '.folders-subbar-wrap', '.notes-folders-bar'];
    const GRID = ['#speedDialGrid', '.speed-dial-grid', '.tiles-grid'];
    let scheduled = null;

    const rowsBottom = (fallback) => {
        let bottom = fallback;
        for (const sel of ROWS) {
            const el = document.querySelector(sel);
            if (!el) continue;
            const r = el.getBoundingClientRect();
            if (r.height > 0 && r.bottom > bottom) bottom = r.bottom;
        }
        return bottom;
    };

    const fit = () => {
        scheduled = null;
        const area = document.querySelector('.content-area');
        const header = document.querySelector('.header');
        if (!area) return;

        /* 1. Отступ контейнера под шапку */
        area.style.paddingTop = '0px';
        const areaTop = area.getBoundingClientRect().top;
        const headerBottom = header ? header.getBoundingClientRect().bottom : areaTop;
        const padArea = Math.max(0, Math.round(headerBottom - areaTop) + 8);
        area.style.paddingTop = padArea + 'px';

        /* 2. Отступ сетки под строки */
        const grid = GRID.map(s => document.querySelector(s)).find(Boolean);
        if (!grid) return;
        grid.style.marginTop = '0px';
        const gridTop = grid.getBoundingClientRect().top;
        const need = Math.max(0, Math.round(rowsBottom(gridTop) - gridTop) + 8);
        grid.style.marginTop = need + 'px';
    };

    const schedule = () => {
        if (scheduled) return;
        scheduled = setTimeout(fit, 80);
    };

    setTimeout(fit, 400);
    setTimeout(fit, 1200);
    setTimeout(fit, 2500);
    window.addEventListener('resize', schedule);
    document.addEventListener('click', schedule, true);
    try {
        new MutationObserver(schedule).observe(document.body, {
            childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style']
        });
    } catch (e) {}
})();
