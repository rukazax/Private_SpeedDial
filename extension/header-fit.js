/* 6.12.21: верхняя панель прозрачная и накладная.
   Контент прокручивается под её элементами; строки папок прилипают
   ровно под панелью. Высота панели публикуется в CSS-переменную. */
(function () {
    'use strict';

    const GAP = 5;
    let scheduled = null;

    const fit = () => {
        scheduled = null;
        const header = document.querySelector('.header');
        const area = document.querySelector('.content-area');
        if (!header || !area) return;

        const headerBottom = Math.round(header.getBoundingClientRect().bottom);
        document.documentElement.style.setProperty('--sd-header-bottom', headerBottom + 'px');
        document.documentElement.style.setProperty('--sd-rows-offset', (headerBottom + GAP) + 'px');

        /* контейнер начинается от верха страницы — плитки уходят под панель */
        area.style.paddingTop = '0px';
        area.style.marginTop = '0px';
    };

    const schedule = () => {
        if (scheduled) return;
        scheduled = setTimeout(fit, 80);
    };

    setTimeout(fit, 300);
    setTimeout(fit, 1000);
    setTimeout(fit, 2200);
    window.addEventListener('resize', schedule);
    try {
        new MutationObserver(schedule).observe(document.body, {
            childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style']
        });
    } catch (e) {}
})();
