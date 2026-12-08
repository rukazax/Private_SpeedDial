/* 6.12.21: при добавлении закладки фон по умолчанию — снимок сайта.
   Если в диалоге пользователь явно выбрал другое (цвет, изображение,
   авто-цвет, свой URL фона) — настройка уважается и снимок не ставится. */
(function () {
    'use strict';

    const SHOT_WIDTH = 600;
    const state = { untouched: true, wasOpen: false };

    const markTouched = (e) => {
        const id = (e.target && e.target.id) || '';
        if (id === 'tileBgType' || id === 'tileBgColor' || id === 'tileBgImageUrl' || id === 'tileAutoColor') {
            state.untouched = false;
        }
    };
    document.addEventListener('change', markTouched, true);
    document.addEventListener('input', markTouched, true);

    const watchModal = () => {
        const modal = document.getElementById('tileModal');
        if (!modal) return;
        const visible = !modal.hidden && modal.style.display !== 'none' && !modal.classList.contains('hidden');
        if (visible && !state.wasOpen) {
            const editing = !!document.getElementById('tileId')?.value;
            state.untouched = !editing;
            state.wasOpen = true;
        } else if (!visible) {
            state.wasOpen = false;
        }
    };
    try {
        new MutationObserver(watchModal).observe(document.body, {
            childList: true, subtree: true, attributes: true,
            attributeFilter: ['style', 'class', 'hidden']
        });
    } catch (e) {}

    const applyShot = async (app, url) => {
        if (!url || typeof PSPro === 'undefined' || !PSPro.screenshotUrl) return false;
        /* 6.12.24: подбираем рабочий снимок через цепочку провайдеров */
        const shot = PSPro.pickShot ? await PSPro.pickShot(url, SHOT_WIDTH) : PSPro.screenshotUrl(url, SHOT_WIDTH);
        if (!shot) return false;
        let target = null;
        for (const t of app.tiles) {
            if (!t || t.bgImage) continue;
            if (t.url !== url) continue;
            if (!target || (t.updatedAt || 0) > (target.updatedAt || 0)) target = t;
        }
        if (!target) return false;
        target.bgImage = shot;
        target.updatedAt = Date.now();
        await app.saveData();
        if (app.renderTiles) app.renderTiles();
        return true;
    };

    const wrap = () => {
        const app = window._speedDial;
        if (!app || app.__autoBgWrapped || typeof app.saveTileFromForm !== 'function') return;
        app.__autoBgWrapped = true;
        const original = app.saveTileFromForm.bind(app);
        app.saveTileFromForm = async function (e) {
            const isNew = !document.getElementById('tileId')?.value;
            const urlInput = document.getElementById('tileUrl');
            const rawUrl = urlInput ? urlInput.value.trim() : '';
            const result = await original(e);
            if (!isNew || !state.untouched || !rawUrl) return result;
            try {
                await applyShot(app, rawUrl);
            } catch (err) {
                console.warn('auto-bg-shot', err && err.message);
            }
            return result;
        };
    };

    setTimeout(wrap, 700);
    setTimeout(wrap, 2000);
})();
