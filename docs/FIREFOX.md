# Расширение для Firefox (десктоп и Android)

Сборка того же продукта для Mozilla: `tools/build-firefox.py` создаёт
`dist/Private-SpeedDial-Firefox-<версия>.zip` и `.xpi`.

## Чем отличается от Chrome-сборки

| Что | Chrome (MV3) | Firefox (MV2) |
|---|---|---|
| Фон | Service Worker | фоновая страница (`background.scripts`, `persistent: false`) |
| Загрузка модулей | `importScripts()` в воркере | сборщик разворачивает `importScripts` в один бандл |
| Действие на панели | `action` | `browser_action` |
| Страница настроек | `options_page` | `options_ui` |
| Ресурсы страницы | `web_accessible_resources` объектом | массивом строк |
| Права на сайты | `host_permissions` | входят в `permissions` и выдаются при установке |
| Идентификатор | по ключу магазина | `browser_specific_settings.gecko.id = private-speeddial@rukazax.github.io` |

Почему MV2: в Firefox MV3 права на сайты выдаются только после отдельного действия
пользователя. Нашему спиддайлу нужны иконки, снимки сайтов и синхронизация, поэтому
MV2 с выдачей прав при установке — предсказуемее. Mozilla продолжает поддерживать MV2.

## Сборка

```bash
python tools/build-firefox.py
# dist/Private-SpeedDial-Firefox-6.12.18.zip
# dist/Private-SpeedDial-Firefox-6.12.18.xpi
```

## Установка на десктопе (временная)

1. Открыть `about:debugging#/runtime/this-firefox`.
2. «Загрузить временное дополнение» → выбрать `.xpi` (или `manifest.json` из распакованного пакета).
3. Новая вкладка показывает спиддайл: `chrome_url_overrides.newtab` в Firefox работает.

Временное дополнение живёт до перезапуска браузера.

## Постоянная установка

Без подписи Mozilla Firefox не устанавливает дополнения постоянно. Порядок:

```bash
npm i -g web-ext
web-ext sign --api-key=<JWT issuer> --api-secret=<JWT secret> \
  --source-dir build/firefox --artifacts-dir dist/signed
```

Ключи берутся в кабинете AMO: `addons.mozilla.org/developers/addon/api/key/`.
После проверки AMO выдаст подписанный `.xpi` — его можно ставить в обычный Firefox.
Публикация в каталоге: загрузить тот же ZIP в личный кабинет AMO, заполнить карточку
(язык, скриншоты, права) и отправить на ревью.

## Firefox для Android

Поддержка расширений в Firefox для Android — с версии 120; список доступных дополнений
ограничен, а неофициальные можно ставить только в Nightly или через подписанный XPI из AMO.

Ограничения на мобильном:

| Возможность | Состояние |
|---|---|
| Подмена новой вкладки (`chrome_url_overrides`) | **не поддерживается** — новая вкладка остаётся стандартной |
| Доступ к спиддайлу | через кнопку расширения на панели (popup) |
| Закладки, заметки, синхронизация | работают, данные те же |
| Настройки | `about:addons` → расширение → «Настройки» |

Практический сценарий на телефоне: открыть расширение кнопкой на панели → спиддайл в
popup, либо добавить `newtab.html` в закладки/на домашний экран для полноэкранного вида.

Если нужен именно спиддайл «на новой вкладке» в мобильном Firefox, это возможно только
через собственный браузер на GeckoView — отдельный проект, отложен.

## Проверка пакета

```bash
unzip -p dist/Private-SpeedDial-Firefox-6.12.18.zip manifest.json | head -40
node --check build/firefox/background.js   # фон-бандл должен быть синтаксически валиден
```

Сборщик проверяет: наличие всех файлов из `importScripts`, корректный JSON манифеста,
синтаксис собранного бандла.
