"""Изолированная проверка в Chromium. Не отправляет посещения в рабочий счётчик."""
import mimetypes
import pathlib
import shutil
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

SITE = "https://bezdomnyibox.github.io"
ROOT = pathlib.Path(__file__).resolve().parents[1]
TAG = "https://mc.yandex.ru/metrika/tag.js?id=114154700"


def main():
    external = []
    errors = []

    def serve(route):
        url = route.request.url
        if url.startswith(SITE + "/"):
            path = ROOT / (urlsplit(url).path.lstrip("/") or "index.html")
            if path.is_file() and ROOT in path.resolve().parents:
                route.fulfill(path=path, content_type=mimetypes.guess_type(path.name)[0])
                return
            errors.append(url)
        else:
            external.append(url)
        if url == TAG:
            route.fulfill(content_type="application/javascript",
                          body="window.calls=[];window.ym=(...args)=>window.calls.push(args)")
        else:
            route.abort()

    def load(page, path=""):
        page.goto(SITE + "/" + path)
        page.wait_for_selector(".analytics-panel", state="attached")

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        context = browser.new_context(service_workers="block")
        context.route("**/*", serve)
        context.on("weberror", lambda e: errors.append(str(e.error)))
        page = context.new_page()
        load(page)
        assert page.is_visible("[data-allow]") and not external
        page.click("[data-deny]")
        for path in sorted(ROOT.rglob("*.html")):
            if "tools" in path.parts:
                continue
            load(page, path.relative_to(ROOT).as_posix())
            assert not page.is_visible(".analytics-panel")
            assert not external and not errors, (external, errors)

        load(page, "?query=private#projects")
        page.click(".analytics-settings")
        page.click("[data-allow]")
        page.wait_for_function("window.calls?.length === 1")
        assert external == [TAG]
        counter, method, params = page.evaluate("window.calls[0]")
        assert (counter, method, params["url"]) == (114154700, "init", SITE + "/")
        assert not any(params[k] for k in ("webvisor", "clickmap", "trackLinks"))
        load(page, "guides/sql.html")
        page.wait_for_function("window.calls?.length === 1")
        assert external == [TAG, TAG]
        external.clear()
        other = context.new_page()
        for path in ["403.html", "404.html", "500.html", "502.html", "503.html", "504.html", "consent.html", "privacy.html"]:
            load(other, path)
        other.click("main .analytics-settings")
        with page.expect_navigation():
            other.click("[data-deny]")
        assert page.evaluate("typeof window.ym") == "undefined"
        page.evaluate("localStorage.setItem('portfolio.analytics', JSON.stringify({version:1,at:1,allowed:true}))")
        load(page)
        assert page.is_visible("[data-allow]")
        page.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}})")
        load(page)
        page.click("[data-allow]")
        assert page.is_visible(".analytics-status")
        page.click("[data-deny]")
        assert not page.is_visible(".analytics-panel")
        assert not external and not errors, (external, errors)
        browser.close()
        print("OK")


if __name__ == "__main__":
    main()
