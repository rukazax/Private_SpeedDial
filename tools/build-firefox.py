#!/usr/bin/env python3
"""Сборка варианта расширения для Firefox (десктоп и Android).

Chrome-расширение использует MV3 service worker и importScripts. Firefox не
поддерживает service worker в расширениях и не имеет importScripts в фоновой
странице, поэтому:
  * background.js собирается в один бандл — вызов importScripts заменяется
    содержимым перечисленных файлов в том же порядке;
  * манифест переводится в MV2: в Firefox MV2 host-permissions выдаются при
    установке, а в MV3 они опциональны и требуют отдельного разрешения;
  * action -> browser_action, options_page -> options_ui,
    web_accessible_resources приводится к формату MV2.

Результат:
  dist/Private-SpeedDial-Firefox-<version>.zip  — исходный пакет
  dist/Private-SpeedDial-Firefox-<version>.xpi  — то же для about:debugging

Постоянная установка требует подписи AMO: см. docs/FIREFOX.md.
"""

import json
import re
import shutil
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "extension"
BUILD = ROOT / "build" / "firefox"
DIST = ROOT / "dist"

GECKO_ID = "private-speeddial@rukazax.github.io"
SKIP = {"README.md", "struktura.txt"}


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def build_background(work: Path) -> str:
    """Склеивает background.js и файлы из importScripts в один скрипт."""
    text = read(work / "background.js")
    match = re.search(r"importScripts\(([^)]*)\);", text, re.S)
    if not match:
        return text

    files = re.findall(r"'([^']+)'", match.group(1))
    parts = ["/* Firefox: importScripts развёрнут сборщиком */"]
    for name in files:
        source = work / name
        if not source.is_file():
            sys.exit(f"нет файла из importScripts: {name}")
        parts.append(f"\n/* ---- {name} ---- */\n" + read(source))
    bundle = "\n".join(parts)
    return text[: match.start()] + bundle + "\n" + text[match.end():]



def resolve_messages(manifest: dict) -> dict:
    """Разворачивает __MSG_* из _locales/en: Firefox-манифест должен содержать текст."""
    locales = BUILD / "_locales" / "en" / "messages.json"
    if not locales.is_file():
        return manifest
    raw = json.loads(locales.read_text(encoding="utf-8"))
    messages = {key: value.get("message", "") for key, value in raw.items()}
    resolved = dict(manifest)
    for key, value in list(resolved.items()):
        match = re.fullmatch(r"__MSG_(\w+)__", str(value or ""))
        if match:
            resolved[key] = messages.get(match.group(1), str(value))
    return resolved


def firefox_manifest(chrome_manifest: dict) -> dict:
    permissions = list(chrome_manifest.get("permissions", []))
    host_permissions = list(chrome_manifest.get("host_permissions", []))

    manifest = {
        "manifest_version": 2,
        "name": chrome_manifest["name"],
        "version": chrome_manifest["version"],
        "description": chrome_manifest["description"],
        "icons": chrome_manifest["icons"],
        "permissions": permissions + host_permissions,
        "background": {"scripts": ["background.js"], "persistent": False},
        "browser_action": {
            "default_icon": chrome_manifest["action"]["default_icon"],
            "default_title": chrome_manifest["action"]["default_title"],
            "default_popup": chrome_manifest["action"]["default_popup"],
        },
        "options_ui": {
            "page": chrome_manifest.get("options_page", "options.html"),
            "open_in_tab": True,
        },
        "chrome_url_overrides": {"newtab": "newtab.html"},
        "commands": chrome_manifest.get("commands", {}),
        "content_security_policy": "script-src 'self'; object-src 'self'",
        "web_accessible_resources": list(
            chrome_manifest.get("web_accessible_resources", [{}])[0].get("resources", [])
        ),
        "browser_specific_settings": {
            "gecko": {"id": GECKO_ID, "strict_min_version": "115.0"},
            "gecko_android": {"strict_min_version": "120.0"},
        },
        "homepage_url": chrome_manifest.get("homepage_url", ""),
        "default_locale": chrome_manifest.get("default_locale", "en"),
    }
    return {key: value for key, value in manifest.items() if value not in ("", None, [], {})}


def main() -> None:
    if BUILD.exists():
        shutil.rmtree(BUILD)
    shutil.copytree(SRC, BUILD)

    for name in SKIP:
        target = BUILD / name
        if target.is_file():
            target.unlink()

    chrome_manifest = resolve_messages(json.loads(read(SRC / "manifest.json")))
    (BUILD / "background.js").write_text(build_background(BUILD), encoding="utf-8")

    manifest = firefox_manifest(chrome_manifest)
    (BUILD / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    DIST.mkdir(exist_ok=True)
    version = chrome_manifest["version"]
    zip_path = DIST / ("Private-SpeedDial-Firefox-" + version + ".zip")
    xpi_path = DIST / ("Private-SpeedDial-Firefox-" + version + ".xpi")

    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in sorted(BUILD.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(BUILD).as_posix())
    shutil.copyfile(zip_path, xpi_path)

    size_mb = zip_path.stat().st_size / 1024 / 1024
    print("Firefox-пакет:", zip_path)
    print("XPI:", xpi_path)
    print("версия:", version, "| manifest_version: 2 | gecko id:", GECKO_ID)
    print("фон: один бандл, importScripts развёрнут")
    print(f"размер: {size_mb:.1f} МБ")


if __name__ == "__main__":
    main()
