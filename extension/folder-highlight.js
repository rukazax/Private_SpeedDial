/* 6.12.21: родительская папка остаётся выделенной, когда активна её подпапка.
   Цвета чипов задаются папками (inline), этот модуль только состояние. */
(function () {
    'use strict';

    const mark = () => {
        const app = window._speedDial;
        if (!app || !Array.isArray(app.folders)) return;

        const topBar = document.querySelector('.folders-bar:not(.folders-subbar)');
        const subBar = document.querySelector('.folders-subbar');
        if (!topBar) return;

        const chips = topBar.querySelectorAll('.folder-tab');
        const activeSub = subBar ? subBar.querySelector('.folder-tab.active') : null;
        const activeTop = topBar.querySelector('.folder-tab.active');

        let parentId = null;
        if (activeSub && activeSub.dataset.folderId) {
            const sub = app.folders.find(f => f.id === activeSub.dataset.folderId);
            parentId = sub && sub.parentId ? sub.parentId : null;
        } else if (activeTop && activeTop.dataset.folderId && activeTop.dataset.folderId !== 'all') {
            const top = app.folders.find(f => f.id === activeTop.dataset.folderId);
            parentId = top && top.parentId ? top.parentId : top ? top.id : null;
        }

        for (let i = 0; i < chips.length; i++) {
            const chip = chips[i];
            const isBranch = parentId !== null && chip.dataset.folderId === parentId;
            if (isBranch && !chip.classList.contains('active-branch')) chip.classList.add('active-branch');
            if (!isBranch && chip.classList.contains('active-branch')) chip.classList.remove('active-branch');
        }
    };

    const schedule = () => setTimeout(mark, 60);
    setTimeout(mark, 500);
    setTimeout(mark, 1400);
    try {
        new MutationObserver(schedule).observe(document.body, {
            childList: true, subtree: true, attributes: true, attributeFilter: ['class']
        });
    } catch (e) {}
})();
