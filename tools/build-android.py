#!/usr/bin/env python3
"""Сборка APK Private Speed Dial без Gradle: aapt2 -> javac -> d8 -> zipalign -> apksigner.

Ключ подписи берётся из окружения:
    SPEEDDIAL_KEYSTORE  — путь к keystore (приватный репозиторий rukazax/key)
    SPEEDDIAL_KEYALIAS  — алиас, по умолчанию speeddial
    SPEEDDIAL_STOREPASS — пароль хранилища
    SPEEDDIAL_KEYPASS   — пароль ключа (по умолчанию совпадает с паролем хранилища)

Без ключа скрипт собирает APK с debug-подписью (только для проверки на устройстве):
    python tools/build-android.py            # релиз, требует ключ
    python tools/build-android.py --debug    # debug-подпись

Результат: dist/Private-SpeedDial-Android.apk
"""

import argparse
import os
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "android-app"
WEB = APP / "web"
RES = APP / "res"
MANIFEST = APP / "AndroidManifest.xml"
LIBS = APP / "libs"
DIST = ROOT / "dist"
BUILD = ROOT / "build" / "android"
OUT = DIST / "Private-SpeedDial-Android.apk"


def sdk_dir() -> Path:
    for key in ("ANDROID_HOME", "ANDROID_SDK_ROOT"):
        value = os.environ.get(key)
        if value and Path(value).is_dir():
            return Path(value)
    local = Path(os.path.expanduser("~")) / "AppData" / "Local" / "Android" / "Sdk"
    if local.is_dir():
        return local
    sys.exit("Не найден Android SDK: задайте ANDROID_HOME")


def newest(path: Path) -> Path:
    items = sorted([p for p in path.iterdir() if p.is_dir()], key=lambda p: p.name)
    if not items:
        sys.exit(f"Пусто: {path}")
    return items[-1]


def run(cmd):
    result = subprocess.run([str(c) for c in cmd], capture_output=True, text=True)
    if result.returncode != 0:
        print("ОШИБКА:", " ".join(str(c) for c in cmd))
        print(result.stdout[-4000:])
        print(result.stderr[-4000:])
        sys.exit(1)
    return result


def tool(build_tools: Path, name: str) -> Path:
    """На Windows часть инструментов поставляется как .bat."""
    for candidate in (build_tools / f"{name}.exe", build_tools / f"{name}.bat", build_tools / name):
        if candidate.is_file():
            return candidate
    sys.exit(f"Не найден инструмент {name} в {build_tools}")



def sync_web_version(www: Path, name: str) -> None:
    """Предсобранный android-background.js содержит вшитую версию проекта.

    Если её не обновить, фоновая страница сравнивает установленную версию со
    старой и бесконечно предлагает обновление. Держим версию равной манифесту.
    """
    for script in ("android-background.js", "project.js"):
        path = www / script
        if not path.is_file():
            continue
        text = path.read_text(encoding="utf-8")
        marker = text.find("SpeedDialProject")
        if marker < 0:
            continue
        head, tail = text[:marker], text[marker:]
        tail = re.sub(r"version:\s*'[0-9.]+'", f"version: '{name}'", tail, count=1)
        updated = head + tail
        if updated != text:
            path.write_text(updated, encoding="utf-8")
            print(f"версия синхронизирована: {script} -> {name}")

def manifest_version() -> tuple[str, str]:
    text = MANIFEST.read_text(encoding="utf-8")
    import re
    code = re.search(r'android:versionCode="(\d+)"', text)
    name = re.search(r'android:versionName="([^"]+)"', text)
    return (code.group(1) if code else "0", name.group(1) if name else "0")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--debug", action="store_true", help="собрать с debug-подписью")
    parser.add_argument("--webview-debug", action="store_true", help="включить отладку WebView (плагин chrome://inspect)")
    parser.add_argument("--package-suffix", default="",
                        help="суффикс applicationId для тестовой копии, например test -> su.econa.speeddial.test")
    parser.add_argument("--keystore", default=os.environ.get("SPEEDDIAL_KEYSTORE", ""))
    parser.add_argument("--alias", default=os.environ.get("SPEEDDIAL_KEYALIAS", "speeddial"))
    parser.add_argument("--storepass", default=os.environ.get("SPEEDDIAL_STOREPASS", ""))
    parser.add_argument("--keypass", default=os.environ.get("SPEEDDIAL_KEYPASS", ""))
    args = parser.parse_args()

    sdk = sdk_dir()
    build_tools = newest(sdk / "build-tools")
    android_jar = newest(sdk / "platforms") / "android.jar"
    if not android_jar.is_file():
        sys.exit(f"Нет android.jar: {android_jar}")

    if BUILD.exists():
        shutil.rmtree(BUILD)
    for part in ("assets/www", "compiled", "gen", "classes", "dex"):
        (BUILD / part).mkdir(parents=True, exist_ok=True)

    # assets: веб-слой как есть
    www = BUILD / "assets" / "www"
    for item in WEB.iterdir():
        if item.is_file():
            shutil.copy2(item, www / item.name)
        elif item.is_dir():
            shutil.copytree(item, www / item.name)

    sync_web_version(www, manifest_version()[1])

    for resource in sorted(RES.rglob("*")):
        if resource.is_file():
            run([tool(build_tools, "aapt2"), "compile", "-o", BUILD / "compiled", resource])

    base_apk = BUILD / "base.apk"
    flat = sorted((BUILD / "compiled").glob("*.flat"))
    manifest = MANIFEST
    if args.package_suffix:
        # тестовая копия рядом с основной: другой applicationId, свои данные
        manifest = BUILD / "AndroidManifest.xml"
        text = MANIFEST.read_text(encoding="utf-8")
        text = text.replace('package="su.econa.speeddial"',
                            f'package="su.econa.speeddial.{args.package_suffix}"')
        text = text.replace('android:name=".MainActivity"',
                            'android:name="su.econa.speeddial.MainActivity"')
        text = text.replace('android:label="Private Speed Dial"',
                            f'android:label="Private Speed Dial ({args.package_suffix})"')
        manifest.write_text(text, encoding="utf-8")
    run([tool(build_tools, "aapt2"), "link", "-o", base_apk,
         "-I", android_jar, "--manifest", manifest,
         "-A", BUILD / "assets", "--java", BUILD / "gen",
         "--min-sdk-version", "26", "--target-sdk-version", "35", *flat])

    src_root = APP / "src"
    if args.webview_debug:
        # отладочная копия исходников с включённой инспекцией WebView
        src_root = BUILD / "src"
        shutil.copytree(APP / "src", src_root)
        for java in src_root.rglob("MainActivity.java"):
            text = java.read_text(encoding="utf-8").replace("DEBUG_WEBVIEW = false", "DEBUG_WEBVIEW = true")
            java.write_text(text, encoding="utf-8")
    sources = list(src_root.rglob("*.java")) + list((BUILD / "gen").rglob("*.java"))
    jars = sorted(LIBS.glob("*.jar"))
    classpath = os.pathsep.join([str(android_jar)] + [str(j) for j in jars])
    run(["javac", "-nowarn", "-encoding", "UTF-8", "-source", "11", "-target", "11",
         "-classpath", classpath, "-d", BUILD / "classes", *sources])

    classes = sorted((BUILD / "classes").rglob("*.class"))
    run([tool(build_tools, "d8"), "--min-api", "26", "--lib", android_jar,
         "--output", BUILD / "dex", *classes, *jars])

    with zipfile.ZipFile(base_apk, "a") as archive:
        archive.write(BUILD / "dex" / "classes.dex", "classes.dex")

    aligned = BUILD / "aligned.apk"
    run([tool(build_tools, "zipalign"), "-f", "-p", "4", base_apk, aligned])

    DIST.mkdir(exist_ok=True)
    out_path = DIST / ('Private-SpeedDial-Android-test.apk' if args.package_suffix else 'Private-SpeedDial-Android.apk')
    if args.debug:
        keystore = Path(os.path.expanduser("~")) / ".android" / "debug.keystore"
        storepass = keypass = "android"
        alias = "androiddebugkey"
    else:
        if not args.keystore:
            sys.exit("Нет ключа: задайте SPEEDDIAL_KEYSTORE или запустите с --debug")
        keystore = Path(args.keystore)
        if not keystore.is_file():
            sys.exit(f"Keystore не найден: {keystore}")
        if not args.storepass:
            sys.exit("Нет пароля хранилища: задайте SPEEDDIAL_STOREPASS")
        storepass = args.storepass
        keypass = args.keypass or args.storepass
        alias = args.alias

    run([tool(build_tools, "apksigner"), "sign",
         "--ks", keystore, "--ks-pass", f"pass:{storepass}", "--key-pass", f"pass:{keypass}",
         "--ks-key-alias", alias, "--min-sdk-version", "26", "--out", out_path, aligned])

    code, name = manifest_version()
    print(f"APK: {out_path}")
    print(f"версия: {name} (versionCode {code})")
    print(f"подпись: {'debug' if args.debug else 'release'} ({alias})")
    print(f"размер: {out_path.stat().st_size / 1024 / 1024:.1f} МБ")
    verify = run([tool(build_tools, "apksigner"), "verify", "--print-certs", out_path])
    for line in verify.stdout.splitlines()[:3]:
        print(" ", line.strip())


if __name__ == "__main__":
    main()
