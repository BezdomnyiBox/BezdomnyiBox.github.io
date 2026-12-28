"""Проверка каталога, разметки гайдов и ответов в Chromium. Сеть не нужна."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import shutil
import threading
from urllib.parse import urlparse
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_catalog(page, base):
    page.goto(base + "guides.html")
    links = page.locator('#guides [data-kind=own]').evaluate_all("els => els.map(el => el.href)")
    assert len(links) == len(set(links)) and links
    assert {urlparse(link).path[1:] for link in links} == {
        p.relative_to(ROOT).as_posix()
        for folder in ("guides", "ai", "design", ".")
        for p in (ROOT / folder).glob("*.html") if 'id="quiz"' in p.read_text(encoding="utf-8")
    }
    search = page.locator("#find-guide")
    search.fill("PHPUnit корзину")
    assert page.locator('#guides .card:visible').count() == 1
    page.click('[data-filter=design]')
    assert page.is_visible('.empty') and not page.locator('#guides .card:visible').count()
    search.fill("")
    assert page.locator('#guides .card:visible:not([data-topic=design])').count() == 0
    assert page.locator('#guides .card:visible').count() >= 7
    page.click('[data-filter=link]')
    assert page.locator('#guides .card:visible').count() == page.locator('#guides [data-kind=link]').count()
    page.click('[data-filter=all]')
    assert page.locator('#guides [data-kind=own]:visible').count() == len(links)
    return links


def check_lesson(page, url):
    page.goto(url)
    page.evaluate("document.fonts.ready")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), url
    assert page.evaluate("Array.from(document.images).every(i => i.naturalWidth > 0)"), url
    assert page.evaluate("""() => { const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
        return new Set(ids).size === ids.length; }"""), url
    assert page.locator('#practice details').count() == 2, url
    if page.locator('a.example-zip').count():
        path = ROOT / urlparse(page.locator("a.example-zip").evaluate("a => a.href")).path[1:]
        with ZipFile(path) as sample:
            assert sample.testzip() is None and "README.txt" in sample.namelist(), url
    assert page.evaluate("""() => [...document.querySelectorAll('a[href^="#"]')].every(a =>
        a.hash === '' || document.getElementById(a.hash.slice(1)))"""), url
    assert page.locator("#quiz fieldset").count() == 3, url
    assert page.evaluate("""() => {
        const form = document.querySelector('.quiz');
        const groups = [...form.querySelectorAll('fieldset')];
        if (form.checkValidity() || form.querySelectorAll('.feedback:not([hidden])').length) return false;
        for (const [shift, expected] of [[1, 0], [2, 0], [0, 3]]) {
            for (const g of groups) {
                const opts = g.querySelectorAll('label');
                if (opts.length !== 3 || opts[g.dataset.answer].innerText.trim() !== g.querySelector('.feedback strong').textContent) return false;
                opts[(Number(g.dataset.answer) + shift) % 3].click();
            }
            if (form.querySelector('.quiz-score').textContent) return false;
            form.requestSubmit();
            if (form.querySelectorAll('[data-result=right]').length !== expected ||
                form.querySelectorAll('.feedback[open]:not([hidden])').length !== 3 ||
                !form.querySelector('.quiz-score').textContent.includes(expected + ' из 3')) return false;
        }
        form.reset();
        return !form.querySelector(':checked, [data-result], .feedback:not([hidden])') &&
            form.querySelector('.quiz-score').textContent === '';
    }"""), url
    assert page.url == url


def main():
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=ROOT)) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        errors = []
        for width, theme in [(360, 'dark'), (1366, 'light')]:
            page = browser.new_page(viewport={"width": width, "height": 844}, color_scheme=theme, reduced_motion='reduce')
            page.set_default_timeout(5000)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
            page.on("request", lambda r: errors.append(r.url) if not r.url.startswith(base) else None)
            links = check_catalog(page, base)
            for url in links:
                check_lesson(page, url)
            page.goto(base + "design/palette.html")
            page.click('[data-format=json]')
            tokens = json.loads(page.inner_text('#export'))
            for group in tokens.values():
                for token in group.values():
                    rgb = token['$value']['components']
                    assert len(rgb) == 3 and all(0 <= channel <= 1 for channel in rgb)

            page.goto(base + "ai/langgraph.html")
            page.click("a[href='#practice']")
            assert page.url.endswith("#practice")
            page.locator('#practice summary').first.press("Enter")
            assert page.locator('#practice details').first.get_attribute("open") is not None
            page.locator('.quiz [type=submit]').click()
            assert page.locator('.quiz :invalid').count() > 0
            for field in page.locator('.quiz fieldset').all():
                field.locator('input').first.press('Space')
            page.locator('.quiz [type=submit]').press('Enter')
            assert page.locator('.quiz-score').inner_text()
            page.locator('.quiz [type=reset]').click()
            assert page.locator('.quiz input:checked').count() == 0
            print(f"{width} px: {len(links)} уроков", flush=True)
            page.close()
        page = browser.new_page(java_script_enabled=False)
        page.goto(base + "guides/sql.html")
        assert page.is_hidden(".quiz-actions")
        page.locator(".feedback summary").first.click()
        assert page.locator(".feedback p").first.is_visible()
        browser.close()
        server.shutdown()
        assert not errors, errors
        print("OK")


if __name__ == "__main__":
    main()
