# Подпись Android-приложения — ключ, сборка, обновления

Документ для всех, кто собирает APK Private Speed Dial. Релизный ключ подписи в публичном
репозитории **не хранится** — он лежит в отдельном приватном репозитории.

## Где ключ

| | |
|---|---|
| Репозиторий | `https://github.com/rukazax/key` (**private**) |
| Keystore | `speeddial-release.keystore` |
| Пароли | `speeddial-release.password.txt` в том же репозитории |
| Инструкция | `README.md` в том же репозитории |
| Алиас | `speeddial` |
| Пакет | `su.econa.speeddial` |
| Отпечаток SHA-256 | `FF:3B:91:09:C2:9B:15:71:90:E3:2F:FF:E7:29:E8:1B:F7:71:F0:71:F1:CD:8D:04:49:BE:0F:D8:60:48:E4:87` |

Локальная копия в среде сборки: `D:\DeepSeek\PC_Admin\_keys\speeddial-release.keystore`
(вне репозитория, в git не попадает).

## Как собрать APK

```bash
git clone https://github.com/rukazax/Private_SpeedDial.git
cd Private_SpeedDial
git clone https://github.com/rukazax/key.git ../key

export SPEEDDIAL_KEYSTORE="$PWD/../key/speeddial-release.keystore"
export SPEEDDIAL_KEYALIAS="speeddial"
export SPEEDDIAL_STOREPASS="$(grep '^storepass=' ../key/speeddial-release.password.txt | cut -d= -f2)"
export SPEEDDIAL_KEYPASS="$SPEEDDIAL_STOREPASS"

python tools/build-android.py
# результат: dist/Private-SpeedDial-Android.apk (подписан релизным ключом)
```

Проверка подписи:

```bash
apksigner verify --print-certs dist/Private-SpeedDial-Android.apk
```

Без ключа можно собрать только тестовую сборку с debug-подписью:

```bash
python tools/build-android.py --debug
```

Тестовая сборка ставится только после удаления установленного приложения и не годится для релиза.

## Скрипт сборки

`tools/build-android.py` обходится без Gradle: `aapt2 compile/link` → `javac` → `d8` →
`zipalign` → `apksigner`. Требуется Android SDK (build-tools 34+ и platform 35) и JDK 11+.
Скрипт собирает APK **полностью из исходников репозитория**: веб-слой из `android-app/web`,
Java из `android-app/src`, ресурсы из `android-app/res`, библиотеки из `android-app/libs`.

## Правила, которые нельзя нарушать

1. **Ключ не пересоздавать.** Android не ставит обновление с другой подписью
   (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`). Замена ключа = пользователи удаляют приложение и
   ставят заново.
2. **`applicationId` не менять**: `su.econa.speeddial`.
3. **Копии ключа**: приватный репозиторий `rukazax/key` + защищённый архив вне GitHub.
4. **Пароли** — только в приватном репозитории ключа; в задачи, чаты и коммиты не попадают.
5. **Резервная копия перед каждым релизом** не требуется, но проверьте, что доступ к
   `rukazax/key` у вас есть: без него выпуск обновления невозможен.

## История ключей

| Дата | Событие |
|---|---|
| до 2026-12-01 | APK собирались ключом, которого не было в репозитории и в среде сборки |
| 2026-12-01 | создан новый релизный ключ `speeddial` (RSA 4096, PKCS12), сохранён в `rukazax/key` |

**Важное следствие смены ключа.** Пользователи на версии 6.10.3 (подпись старым ключом) не смогут
обновиться поверх: Android отклонит установку. Им нужно один раз удалить приложение и поставить
6.12.8 заново (данные хранятся в приложении, поэтому перед удалением стоит сделать экспорт
закладок). Все последующие обновления проходят штатно — версия 6.12.8 и дальше уже подписаны
ключом `speeddial`.

## Обновления из приложения

Приложение само проверяет последний релиз на GitHub (`project-updates.js`) и сравнивает версию из
**метки** файла `Private-SpeedDial-Android.apk`. Если версия в метке новее установленной, при
нажатии «Обновить» APK скачивается через `DownloadManager` и открывается системный установщик.

Порядок выпуска:

1. поднять `versionCode`/`versionName` в `android-app/AndroidManifest.xml`;
2. собрать APK скриптом;
3. создать релиз и загрузить `Private-SpeedDial-Android.apk`;
4. выставить у файла **метку** с версией: `gh api --method PATCH .../releases/assets/<id> -f label=6.12.9`.

Без метки приложение сравнивает версию по тегу релиза — тоже работает, но метка позволяет
выпускать расширение и APK независимо.
