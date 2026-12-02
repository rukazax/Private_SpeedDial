/* 6.12.21: строки папок начинаются под шапкой с шагом 2 px (как между строками).
   Контейнер контента может быть смещён вниз разметкой, поэтому отступ
   выставляется от фактического положения: сначала padding, при нехватке — margin. */
(function () {
    'use strict';

    const GAP = 5;
    let scheduled = null;

    const fit = () => {
        scheduled = null;
        const header = document.querySelector('.header');
        const area = document.querySelector('.content-area');
        if (!header || !area) return;

        area.style.paddingTop = '0px';
        area.style.marginTop = '0px';
        const areaTop = area.getBoundingClientRect().top;
        const target = header.getBoundingClientRect().bottom + GAP;
        const delta = Math.round(target - areaTop);

        if (delta >= 0) area.style.paddingTop = delta + 'px';
        else area.style.marginTop = delta + 'px';
    };

    const schedule = () => {
        if (scheduled) return;
        scheduled = setTimeout(fit, 80);
    };

    setTimeout(fit, 400);
    setTimeout(fit, 1200);
    setTimeout(fit, 2500);
    window.addEventListener('resize', schedule);
    try {
        new MutationObserver(schedule).observe(document.body, {
            childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style']
        });
    } catch (e) {}
})();
