/* 6.12.24: снимок сайта как фон диала — ремонт и оптимизация.
   Провайдеры по скорости: microlink (быстро) → thum.io (медленно, но точнее).
   * снимок проверяется загрузкой до установки;
   * успех кэшируется на 7 дней, неудача — на 6 часов;
   * выбранный рабочий провайдер запоминается и используется первым;
   * если недоступно всё — плитка остаётся цветной, без пустого фона. */
(function () {
    'use strict';

    const PRO = window.PSPro;
    if (!PRO) return;

    const CACHE_KEY = 'shotCache';
    const PROVIDER_KEY = 'shotProvider';
    const OK_TTL = 7 * 24 * 3600 * 1000;
    const BAD_TTL = 6 * 3600 * 1000;
    const MAX_ENTRIES = 300;

    const slow = (url) => url.includes('image.thum.io');
    const timeoutFor = (url) => (slow(url) ? 30000 : 12000);

    const providers = (url, w) => {
        const width = w || 600;
        const enc = encodeURIComponent(url);
        const list = [
            ['microlink', `https://api.microlink.io/?url=${enc}&screenshot=true&meta=false&embed=screenshot.url`],
            ['thum', `https://image.thum.io/get/width/${width}/wait/2/noanimate/${url}`]
        ];
        return list;
    };

    const readCache = async () => {
        try { const got = await chrome.storage.local.get(CACHE_KEY); return got[CACHE_KEY] || {}; }
        catch (e) { return {}; }
    };
    const writeCache = async (cache) => {
        try {
            const keys = Object.keys(cache);
            if (keys.length > MAX_ENTRIES) {
                keys.sort((a, b) => (cache[a].at || 0) - (cache[b].at || 0))
                    .slice(0, keys.length - MAX_ENTRIES)
                    .forEach(k => delete cache[k]);
            }
            await chrome.storage.local.set({ [CACHE_KEY]: cache });
        } catch (e) {}
    };
    const preferred = async () => {
        try { const got = await chrome.storage.local.get(PROVIDER_KEY); return got[PROVIDER_KEY] || 'microlink'; }
        catch (e) { return 'microlink'; }
    };
    const rememberProvider = async (name) => {
        try { await chrome.storage.local.set({ [PROVIDER_KEY]: name }); } catch (e) {}
    };

    /* Адрес снимка у выбранного провайдера */
    PRO.screenshotUrl = function (url, w) {
        if (!url) return '';
        const safe = String(url).trim();
        if (!/^https?:\/\//i.test(safe)) return '';
        const width = w || 600;
        const list = providers(safe, width);
        return list[0][1]; /* по умолчанию быстрый провайдер, уточняется при проверке */
    };

    /* Проверка загрузки с кэшем */
    PRO.verifyShot = async function (url, force) {
        if (!url) return false;
        const cache = await readCache();
        const hit = cache[url];
        const now = Date.now();
        if (!force && hit) {
            const fresh = hit.ok ? now - hit.at < OK_TTL : now - hit.at < BAD_TTL;
            if (fresh) return !!hit.ok;
        }
        const ok = await new Promise((resolve) => {
            const img = new Image();
            const timer = setTimeout(() => { img.onload = img.onerror = null; resolve(false); }, timeoutFor(url));
            img.onload = () => { clearTimeout(timer); resolve(true); };
            img.onerror = () => { clearTimeout(timer); resolve(false); };
            try { img.referrerPolicy = 'no-referrer'; } catch (e) {}
            img.src = url;
        });
        cache[url] = { ok, at: now };
        await writeCache(cache);
        return ok;
    };

    /* Подбор рабочего снимка: перебор провайдеров с учётом прошлого успеха */
    PRO.pickShot = async function (url, w, force) {
        if (!url || !/^https?:\/\//i.test(String(url).trim())) return null;
        const list = providers(String(url).trim(), w || 600);
        const pref = await preferred();
        list.sort((a, b) => (a[0] === pref ? -1 : b[0] === pref ? 1 : 0));
        for (const [name, shot] of list) {
            const ok = await PRO.verifyShot(shot, force);
            if (ok) {
                await rememberProvider(name);
                return shot;
            }
        }
        return null;
    };

    /* Кнопки снимка в диалоге закладки: ставим только проверенный адрес */
    const IDS = ['tileBgShotBtn', 'tileBgShotBigBtn', 'tileBgShotRefreshBtn'];

    document.addEventListener('click', async (e) => {
        const id = e.target && e.target.id;
        if (!IDS.includes(id)) return;
        e.preventDefault();
        e.stopPropagation();

        const raw = ((document.getElementById('tileUrl') || {}).value || '').trim();
        if (!/^https?:\/\//i.test(raw)) {
            if (window.DialogService && DialogService.alert) DialogService.alert('Сначала укажите адрес сайта (http/https)');
            return;
        }

        let w = 600;
        let force = false;
        if (id === 'tileBgShotBigBtn') w = 1200;
        if (id === 'tileBgShotRefreshBtn') {
            const cur = PRO.parseShot ? PRO.parseShot((document.getElementById('tileBgImageUrl') || {}).value) : null;
            if (cur && cur.width) w = cur.width;
            force = true;
        }

        const shot = await PRO.pickShot(raw, w, force);
        if (!shot) {
            if (window.DialogService && DialogService.alert) {
                DialogService.alert('Снимок сайта сейчас недоступен — сервисы не ответили. Оставил цветной фон.');
            }
            const sel = document.getElementById('tileBgType');
            if (sel) sel.value = 'color';
            const a = window._speedDial;
            if (a && a.toggleTileBgType) a.toggleTileBgType('color');
            return;
        }

        const field = document.getElementById('tileBgImageUrl');
        if (field) field.value = shot;
        const sel = document.getElementById('tileBgType');
        if (sel) sel.value = 'image';
        const a = window._speedDial;
        if (a && a.toggleTileBgType) a.toggleTileBgType('image');
    }, true);
})();
