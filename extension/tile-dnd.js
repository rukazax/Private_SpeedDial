/* 6.12.23: перетаскивание плиток закладок с сохранением порядка.
   Порядок хранится в this.tiles, режим сортировки переключается в «вручную»,
   после сохранения сразу запускается синхронизация. */
(function () {
    'use strict';

    const app = () => window._speedDial;
    let dragId = null;
    let blocked = false;

    const tilesBar = () => document.querySelector('.speed-dial-grid');

    const markDraggable = () => {
        const grid = tilesBar();
        if (!grid) return;
        grid.querySelectorAll('.tile[data-tile-id]').forEach((t) => {
            if (t.getAttribute('draggable') !== 'true') t.setAttribute('draggable', 'true');
        });
    };

    const clearMarks = () => {
        document.querySelectorAll('.tile.dragging, .tile.drag-before, .tile.drag-after').forEach((t) => {
            t.classList.remove('dragging', 'drag-before', 'drag-after');
        });
    };

    const tileFromEvent = (e) => (e.target && e.target.closest ? e.target.closest('.tile[data-tile-id]') : null);

    const moveTile = (fromId, toId, before) => {
        const a = app();
        if (!a || !Array.isArray(a.tiles) || !fromId || !toId || fromId === toId) return false;
        const from = a.tiles.findIndex((t) => t.id === fromId);
        if (from < 0) return false;
        const [item] = a.tiles.splice(from, 1);
        let to = a.tiles.findIndex((t) => t.id === toId);
        if (to < 0) {
            a.tiles.splice(from, 0, item);
            return false;
        }
        if (!before) to += 1;
        a.tiles.splice(to, 0, item);
        return true;
    };

    const forceManual = async (a) => {
        if (!a.settings) return;
        if (a.settings.tileSortMode === 'manual') return;
        a.settings.tileSortMode = 'manual';
        try {
            await chrome.storage.sync.set({ tileSortMode: 'manual' });
            const select = document.getElementById('tileSortMode');
            if (select) select.value = 'manual';
        } catch (e) {}
    };

    const persistAndSync = async () => {
        const a = app();
        if (!a) return;
        try {
            await forceManual(a);
            await a.saveData();
            if (a.renderTiles) a.renderTiles();
            chrome.runtime.sendMessage({ action: 'syncNow', syncType: 'merge' }, () => void chrome.runtime.lastError);
        } catch (e) {
            console.warn('tile-dnd', e && e.message);
        }
    };

    document.addEventListener('dragstart', (e) => {
        const tile = tileFromEvent(e);
        if (!tile) return;
        dragId = tile.dataset.tileId;
        tile.classList.add('dragging');
        if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = 'move';
            try { e.dataTransfer.setData('text/plain', dragId); } catch (err) {}
        }
    });

    document.addEventListener('dragover', (e) => {
        const tile = tileFromEvent(e);
        if (!tile || !dragId || tile.dataset.tileId === dragId) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        const rect = tile.getBoundingClientRect();
        const before = e.clientY < rect.top + rect.height / 2;
        clearMarks();
        tile.classList.add('dragging');
        document.querySelector(`.tile[data-tile-id="${dragId}"]`)?.classList.add('dragging');
        tile.classList.add(before ? 'drag-before' : 'drag-after');
    });

    document.addEventListener('drop', (e) => {
        const tile = tileFromEvent(e);
        if (!tile || !dragId) return;
        e.preventDefault();
        const rect = tile.getBoundingClientRect();
        const before = e.clientY < rect.top + rect.height / 2;
        const ok = moveTile(dragId, tile.dataset.tileId, before);
        dragId = null;
        clearMarks();
        if (ok) persistAndSync();
    });

    document.addEventListener('dragend', () => {
        dragId = null;
        clearMarks();
    });

    /* плитки перерисовываются — возвращаем атрибут draggable */
    try {
        new MutationObserver(() => {
            if (blocked) return;
            blocked = true;
            requestAnimationFrame(() => { blocked = false; markDraggable(); });
        }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    setTimeout(markDraggable, 600);
    setTimeout(markDraggable, 1600);

    /* отладочная точка: ручной перенос без мыши */
    window.__sdMoveTile = (fromId, toId, before) => {
        const ok = moveTile(fromId, toId, before !== false);
        if (ok) persistAndSync();
        return ok;
    };
})();
