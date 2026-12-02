'use strict';
// Android navigation uses the original models/forms, with no desktop header.
if (typeof SpeedDial !== 'undefined') {
    document.body.classList.add('android-home');
    const button=document.createElement('button');
    button.id='androidMenuButton';button.className='android-menu-button';button.type='button';
    button.dataset.i18nAria='openMenu';button.setAttribute('aria-label','Open menu');button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-controls','androidDrawer');
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
    const shade=document.createElement('div');shade.id='androidDrawerShade';shade.className='android-drawer-shade';shade.hidden=true;
    const drawer=document.createElement('nav');drawer.id='androidDrawer';drawer.className='android-drawer';drawer.hidden=true;
    drawer.dataset.i18nAria='appMenu';
    const heading=document.createElement('div');heading.className='android-drawer-heading';heading.textContent='Private Speed Dial';
    const close=document.createElement('button');close.type='button';close.className='android-drawer-close';close.textContent='✕';close.dataset.i18nAria='closeMenu';heading.append(close);drawer.append(heading);
    const search=document.querySelector('.search-container');
    const searchLabel=document.createElement('label');searchLabel.htmlFor='searchInput';searchLabel.dataset.i18n='localSearchLabel';searchLabel.className='android-search-label';drawer.append(searchLabel,search);
    const notes=document.createElement('details');notes.id='androidNotes';notes.className='android-menu-section';
    const notesSummary=document.createElement('summary');notesSummary.dataset.i18n='notes';notes.append(notesSummary,document.getElementById('notesSidebar'));drawer.append(notes);
    const top=document.createElement('div');top.id='androidTopRow';top.className='android-top-row';top.append(button,document.getElementById('foldersBarWrap'));
    const actions=document.createElement('div');actions.className='android-menu-actions';drawer.append(actions);
    const open=()=>{drawer.hidden=false;shade.hidden=false;button.setAttribute('aria-expanded','true');document.body.classList.add('android-drawer-open');close.focus();};
    const shut=()=>{drawer.hidden=true;shade.hidden=true;button.setAttribute('aria-expanded','false');document.body.classList.remove('android-drawer-open');button.focus();};
    window.androidCloseDrawer=()=>{if(drawer.hidden)return false;shut();return true;};
    button.onclick=open;shade.onclick=shut;close.onclick=shut;
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!drawer.hidden){e.preventDefault();shut();}});
    drawer.addEventListener('keydown',e=>{
        if(e.key!=='Tab')return;
        const all=[...drawer.querySelectorAll('button,input,summary,select,textarea,a[href]')].filter(el=>!el.disabled&&el.getClientRects().length);
        const first=all[0],last=all[all.length-1];
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    });
    const item=(id,label,action)=>{
        const b=document.createElement('button');b.type='button';b.id=id;b.className='android-menu-item';b.dataset.i18n=label;
        b.onclick=()=>{shut();const sd=window._speedDial;if(sd)action(sd);};actions.append(b);
    };
    item('androidAddTile','addTile',sd=>sd.showAddTileModal());
    item('androidSync','sync',sd=>sd.syncWithServer());
    item('androidSettings','settings',()=>chrome.runtime.sendMessage({action:'openOptionsAsPopup'}));
        item('androidTheme','switchTheme',sd=>sd.toggleTheme());
    item('androidBackground','appearanceMenu',sd=>sd.openBackgroundGallery());
    item('androidBrowserExtension','projectInstallExtension',()=>AndroidHost.openUrl(SpeedDialProject.browserExtension));
    document.body.append(shade,drawer,top);
    document.getElementById('androidStaging')?.remove();
    document.querySelector('.web-search-container')?.remove();
    document.getElementById('collapseSidebar')?.remove();
    document.getElementById('sidebarResizer')?.remove();
    document.getElementById('addNote').dataset.i18n='noteAddShort';
    document.getElementById('addNote').dataset.i18nAria='addNote';
    /* v6.12.10: число колонок настраивается.
       По умолчанию авто: 4 на сложенном телефоне, 8 на развёрнутом складном.
       Значение из настроек (3..8) фиксирует число колонок на любом экране. */
    let columnsPref='auto';
    const updateWidth=()=>{
        const gap=12, pad=32;
        const width=innerWidth||document.documentElement.clientWidth||360;
        const usable=Math.max(200, width-pad);
        let columns;
        if(/^[3-8]$/.test(String(columnsPref))) columns=Number(columnsPref);
        else if(width>=600) columns=8;
        else columns=4;
        const tile=Math.max(64, Math.floor((usable-gap*(columns-1))/columns));
        const style=document.documentElement.style;
        style.setProperty('--android-tile-width',tile+'px');
        style.setProperty('--android-columns',String(columns));
        document.body.classList.toggle('android-wide', width>=600);
        document.body.classList.toggle('android-compact', width<600);
        document.body.dataset.androidColumns=String(columns);
        document.body.dataset.androidWidth=String(width);
    };
    const loadColumnsPref=()=>{
        try{
            api.storage.sync.get('androidColumns',function(r){
                columnsPref=(r&&r.androidColumns)||'auto';
                updateWidth();
            });
        }catch(e){updateWidth();}
    };
    try{
        api.storage.onChanged.addListener(function(changes){
            if(changes&&changes.androidColumns){
                columnsPref=changes.androidColumns.newValue||'auto';
                updateWidth();
            }
        });
    }catch(e){}
    /* v6.12.10: плотность плиток задаётся напрямую, без войны специфичностей CSS.
       При 7-8 колонках остаются иконка и одна строка подписи, домен скрывается. */
    const applyDensity=()=>{
        const dense=Number(document.body.dataset.androidColumns||0)>=7;
        const tiles=document.querySelectorAll('.tile');
        for(let i=0;i<tiles.length;i++){
            const t=tiles[i];
            const title=t.querySelector('.tile-title');
            const url=t.querySelector('.tile-url,.tile-domain');
            const icon=t.querySelector('.tile-icon');
            if(dense){
                if(title){title.style.fontSize='7px';title.style.lineHeight='1.15';title.style.webkitLineClamp='1';}
                if(url) url.style.display='none';
                if(icon){icon.style.width='30px';icon.style.height='30px';icon.style.marginBottom='3px';}
            }else{
                if(title){title.style.fontSize='';title.style.lineHeight='';title.style.webkitLineClamp='';}
                if(url) url.style.display='';
                if(icon){icon.style.width='';icon.style.height='';icon.style.marginBottom='';}
            }
        }
    };
    let densityTimer=null;
    const scheduleDensity=()=>{
        if(densityTimer) clearTimeout(densityTimer);
        densityTimer=setTimeout(applyDensity,60);
    };
    try{
        new MutationObserver(scheduleDensity).observe(document.body,{childList:true,subtree:true});
    }catch(e){}
    window.addEventListener('resize',updateWidth);
    window.addEventListener('orientationchange',()=>setTimeout(updateWidth,150));
    if (window.visualViewport) window.visualViewport.addEventListener('resize',updateWidth);
    try { new ResizeObserver(updateWidth).observe(document.documentElement); } catch (e) {}
    loadColumnsPref();
    updateWidth();
    scheduleDensity();
    document.getElementById('searchInput').addEventListener('keydown',e=>{if(e.key==='Enter')shut();});
    const originalSwitchFolder=SpeedDial.prototype.switchFolder;
    SpeedDial.prototype.switchFolder=function(...args){const result=originalSwitchFolder.apply(this,args);shut();return result;};
    const originalDesign=SpeedDial.prototype.applyDesignSettings;
    SpeedDial.prototype.applyDesignSettings=function(...args){originalDesign.apply(this,args);updateWidth();};
}

if (typeof SettingsPage !== 'undefined') {
    document.body.classList.add('android-settings');
    document.querySelector('h1')?.setAttribute('tabindex','-1');
    const back=document.createElement('button');back.type='button';back.className='android-settings-back';back.dataset.i18n='back';back.onclick=()=>AndroidHost.home();
    document.querySelector('.container')?.prepend(back);
    const hash=location.hash;
    if(hash){const target=document.querySelector(hash);const section=target?.closest('details');if(section)section.open=true;}
}

/* ================= v6.12.10: вторая строка подпапок =================
   Верхняя строка показывает только корневые папки, вторая — подпапки
   открытой ветки. Высота фиксированной шапки синхронизируется с отступом. */
(function androidSubfolders(){
    if (typeof SpeedDial === 'undefined') return;
    const origInit = SpeedDial.prototype.init;
    SpeedDial.prototype.init = function(){
        globalThis.__sd = this;
        return origInit.apply(this, arguments);
    };

    const syncHeaderPadding = () => {
        const top = document.getElementById('androidTopRow');
        const sub = document.getElementById('androidSubfolders');
        if (!top) return;
        const topH = top.offsetHeight || 56;
        const subVisible = sub && sub.classList.contains('visible');
        if (sub) sub.style.top = topH + 'px';
        const total = topH + (subVisible ? (sub.offsetHeight || 38) : 0);
        document.documentElement.style.setProperty('--android-top-offset', (total + 4) + 'px');
    };

    const layout = () => {
        const sd = globalThis.__sd;
        const top = document.getElementById('androidTopRow');
        const bar = document.getElementById('foldersBar');
        if (!sd || !top || !bar) return;

        let sub = document.getElementById('androidSubfolders');
        if (!sub) {
            sub = document.createElement('div');
            sub.id = 'androidSubfolders';
            sub.className = 'android-subfolders';
            top.parentNode.insertBefore(sub, top.nextSibling);
        }

        const folders = sd.folders || [];
        const byId = new Map(folders.map(f => [f.id, f]));

        const chips = Array.from(bar.querySelectorAll('.folder-tab'));
        chips.forEach(chip => {
            const f = byId.get(chip.dataset.folderId);
            chip.dataset.isChild = (f && f.parentId) ? '1' : '0';
        });

        const active = sd.currentFolder;
        const act = active && active !== 'all' ? byId.get(active) : null;
        const rootId = act ? (act.parentId || act.id) : null;
        const kids = rootId ? folders.filter(f => f.parentId === rootId) : [];

        sub.innerHTML = '';
        if (!kids.length) {
            sub.classList.remove('visible');
            syncHeaderPadding();
            return;
        }

        kids.forEach(f => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'folder-tab' + (f.id === active ? ' active' : '');
            b.textContent = f.name;
            b.dataset.folderId = f.id;
            b.onclick = () => {
                try { sd.switchFolder(f.id); } catch (e) {}
                setTimeout(layout, 80);
            };
            sub.appendChild(b);
        });

        sub.classList.add('visible');
        syncHeaderPadding();
    };

    let timer = null;
    const schedule = () => { clearTimeout(timer); timer = setTimeout(layout, 70); };

    window.addEventListener('resize', schedule);
    document.addEventListener('click', () => setTimeout(schedule, 140), true);
    try { new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    document.addEventListener('DOMContentLoaded', () => { schedule(); setTimeout(schedule, 500); });
    setTimeout(layout, 900);
    setTimeout(syncHeaderPadding, 1200);
})();
/* ================= v6.12.13: «+» в сетке, стрелки заметок ================= */
(function androidExtras(){
    const sdRef = () => window._speedDial;

    /* Плитка «+» в конце сетки — открывает добавление закладки */
    const ensureAddTile = () => {
        const grid = document.getElementById('speedDialGrid');
        if (!grid || grid.querySelector('.add-tile')) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tile add-tile';
        b.setAttribute('aria-label', 'Добавить закладку');
        b.innerHTML = '<div class="tile-icon">+</div>';
        b.addEventListener('click', (e) => {
            e.preventDefault(); e.stopPropagation();
            const sd = sdRef();
            if (sd && typeof sd.showAddTileModal === 'function') sd.showAddTileModal();
        });
        grid.appendChild(b);
    };

    try { new MutationObserver(() => ensureAddTile()).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    setTimeout(ensureAddTile, 500);
    setTimeout(ensureAddTile, 1500);

    /* Стрелки прокрутки для колонки папок заметок и списка заметок */
    const mkArrows = (el) => {
        if (!el || el.dataset.androidArrows === '1') return;
        const wrap = el.parentElement;
        if (!wrap) return;
        el.dataset.androidArrows = '1';
        wrap.classList.add('android-scroll-wrap');

        const make = (dir) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'android-notes-arrow ' + (dir < 0 ? 'up' : 'down');
            b.textContent = dir < 0 ? '▲' : '▼';
            b.addEventListener('click', () => {
                /* 6.12.22: шаг — ровно один элемент (папка заметок или заметка) */
        var stepItem = el.querySelector('.note-folder-tab') || el.querySelector('.note-item') || el.firstElementChild;
        var stepGap = parseFloat(getComputedStyle(el).gap) || 8;
        var stepPx = stepItem ? Math.round(stepItem.getBoundingClientRect().height + stepGap) : Math.round(el.clientHeight * 0.8);
        el.scrollTop = Math.max(0, Math.min(el.scrollHeight, el.scrollTop + dir * Math.max(32, stepPx)));
                update();
            });
            wrap.appendChild(b);
            return b;
        };

        const up = make(-1);
        const down = make(1);

        const update = () => {
            const overflow = el.scrollHeight > el.clientHeight + 4;
            up.style.display = down.style.display = overflow ? 'flex' : 'none';
            up.disabled = !overflow || el.scrollTop <= 1;
            down.disabled = !overflow || el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
        };

        el.addEventListener('scroll', update);
        window.addEventListener('resize', update);
        try { new ResizeObserver(update).observe(el); } catch (e) {}
        document.addEventListener('toggle', update, true);
        document.addEventListener('click', () => setTimeout(update, 120), true);
        setTimeout(update, 250);
        setTimeout(update, 900);
    };

    const initNotes = () => {
        /* v6.12.15: стрелки только у списка заметок — полоса папок не скроллится вертикально */
        mkArrows(document.getElementById('notesList'));
    };

    setTimeout(initNotes, 800);
    try { new MutationObserver(() => setTimeout(initNotes, 100)).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
/* Пункт меню «Инструменты» — панель массовых операций (PSPro) */
(function androidToolsItem(){
    const add = () => {
        if (document.getElementById('androidTools')) return;
        const actions = document.querySelector('.android-menu-item')?.parentElement;
        if (!actions) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.id = 'androidTools';
        b.className = 'android-menu-item';
        b.textContent = 'Инструменты';
        b.onclick = () => {
            const close = document.querySelector('.android-drawer-close');
            if (close) close.click();
            try {
                if (window.PSPro && typeof PSPro.openPanel === 'function') PSPro.openPanel();
            } catch (e) { console.error('PSPro', e); }
        };
        actions.appendChild(b);
    };
    setTimeout(add, 700);
    setTimeout(add, 1800);
    try { new MutationObserver(() => setTimeout(add, 120)).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
/* v6.12.17: массовые действия — пунктами в меню под тремя линиями */
(function androidBulkItems(){
    const add = () => {
        if (document.getElementById('androidBulkSelect')) return;
        const actions = document.querySelector('.android-menu-item')?.parentElement;
        if (!actions) return;

        const mk = (id, text, handler) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.id = id;
            b.className = 'android-menu-item';
            b.textContent = text;
            b.onclick = () => {
                const close = document.querySelector('.android-drawer-close');
                if (close) close.click();
                try { handler(); } catch (e) { console.error('bulk', e); }
            };
            actions.appendChild(b);
        };

        mk('androidBulkSelect', 'Режим выделения', () => {
            if (window.PSPro && PSPro.setBulkMode) PSPro.setBulkMode(true);
        });
        mk('androidBulkFolder', 'Отметить плитки папки', () => {
            if (window.PSPro && PSPro.markCurrentFolder) PSPro.markCurrentFolder();
        });
    };
    setTimeout(add, 900);
    setTimeout(add, 2000);
    try { new MutationObserver(() => setTimeout(add, 150)).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();/* v6.12.20: на плитке только название (редактируемое), домен — если названия нет */
(function androidTileTitles() {
    const domainOf = (url) => {
        try {
            return new URL(url).hostname.replace(/^www\./, '');
        } catch (e) {
            return '';
        }
    };

    const apply = () => {
        const sd = window._speedDial;
        if (!sd || !Array.isArray(sd.tiles)) return;
        const byId = new Map(sd.tiles.map(t => [t.id, t]));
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

    setTimeout(apply, 600);
    setTimeout(apply, 1500);
    try {
        new MutationObserver(() => setTimeout(apply, 80)).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
})();
