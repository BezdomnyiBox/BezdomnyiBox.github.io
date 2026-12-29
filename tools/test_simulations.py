"""Проверки интерактивных моделей, главной страницы и навигации в Chromium."""
from functools import partial
from http.server import ThreadingHTTPServer
import shutil
import threading
from playwright.sync_api import sync_playwright
from test_projects import ROOT, StaticFiles


def check_home(page, base):
    page.goto(base)
    page.evaluate("document.fonts.ready")
    for width in (320, 390, 720, 721, 941, 1081, 1280, 1440, 1640, 1920, 2560):
        page.set_viewport_size({"width": width, "height": 900})
        page.evaluate("window.scrollTo(0,0)")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        if width > 940:
            assert page.evaluate("""() => [...document.querySelectorAll('#navigation a')]
                .every(link => link.getBoundingClientRect().height <= 46)"""), width
        assert page.locator('.margins, .markers, .launch').count() == 0
        assert page.locator('.landscape img').count() == 1
        assert page.locator('.landscape .cat img').get_attribute('src') == 'art/cat.svg'
        assert page.locator('.landscape').evaluate("""intro => {
            const style = getComputedStyle(intro);
            const cat = intro.querySelector('.cat').getBoundingClientRect();
            const name = intro.querySelector('.identity span').getBoundingClientRect();
            return style.backgroundImage === 'none' && style.backgroundColor === 'rgba(0, 0, 0, 0)' &&
                cat.width <= 74 && cat.width >= 44 && cat.left > name.right &&
                intro.offsetHeight < 355 && document.querySelector('#projects .project').getBoundingClientRect().top < 545 &&
                intro.querySelector('h1').textContent.includes('автоматизирую заказы') &&
                intro.querySelector('a').href === 'https://t.me/BojooYkt';
        }"""), width
        assert not page.locator('#experiments, a[href*="lab.html"], #navigation a[href$="#tech"]').count()
        assert page.is_visible("#tech")
        if width <= 940:
            page.click(".menu-toggle")
        page.click('#navigation [href$="#projects"]')
        page.wait_for_function("document.querySelector('#projects').getBoundingClientRect().top < 90")
        assert not page.locator('.margins, .launch').count()
    page.goto(base + "ai/langgraph.html#interrupt")
    page.wait_for_selector('.toc a[aria-current][href="#interrupt"]')
    assert not page.locator('.launch').count()
    page.goto(base + "guides.html")
    page.click('[data-filter=sim]')
    links = page.evaluate('simulationLinks')
    assert set(page.locator('#guides a:visible').evaluate_all("aa => aa.map(a => a.getAttribute('href'))")) == set(links.values())
    assert len(set(links.values())) == 10
    page.goto(base + "guides/sql.html")
    return links


def check_models(page):
    cases = page.evaluate("""() => simulations.map(c => ({
        id: c.id, initial: c.initial,
        options: c.values.map(n => [n, c.run(n, false), c.run(n, true)])
    }))""")
    assert len({c['id'] for c in cases}) == len(cases) == 15
    assert page.evaluate('new Set(simulations.map(item => item.scene)).size') == 15
    for case in cases:
        options = case['options']
        assert any(n == case["initial"] and before["failed"] for n, before, _ in options), case["id"]
        assert any(not before["failed"] for _, before, _ in options)
        for n, before, after in options:
            assert not after["failed"], (case["id"], n)
            assert len(before["metrics"]) == len(after["metrics"]) == 3
            assert len(before["steps"]) == len(after["steps"]) == 3
            assert [v[0] for v in before["metrics"]] == [v[0] for v in after["metrics"]]
    assert page.evaluate("simulations[0].run(5,false).metrics[1][1]") == 4
    assert page.evaluate("simulations[2].run(3,false).metrics[2][1]") == 90
    assert page.evaluate("simulations[5].run(100000,true).metrics[1][1]") == '17'
    assert page.evaluate("simulations[9].run(1999.49,false).failed") is False
    assert page.evaluate("simulations[9].run(1999.5,false).failed") is True
    assert page.evaluate("simulations[14].run(6,false).failed") is False
    assert page.evaluate("simulations[14].run(7,false).failed") is True
    print(len(cases), 'experiments,', sum(len(c['options']) for c in cases), 'settings, both modes')
    return {case["id"] for case in cases}


def check_windows(page, base, links):
    # Отдельные ожидаемые ответы защищают от ошибки в расчёте самой модели.
    expected = {
        "stock": "3", "supplier": "900 мс", "sale": "90", "price": "1 490 ₽",
        "queue": "3", "index": "7", "charge": "4 800 ₽", "cache": "3 мин",
        "nplusone": "21", "shipping": "350 ₽", "search": "0", "returns": "2",
        "rollback": "0", "confirm": "Пауза", "tokens": "9",
    }
    assert set(expected) == set(links)
    for width, theme in ((320, "dark"), (390, "light"), (1366, "light")):
        page.set_viewport_size({"width": width, "height": 844})
        page.emulate_media(color_scheme=theme)
        for slug, guide in links.items():
            dest = base + guide + "#sim-" + slug
            if width == 320:
                page.goto(base + "lab.html#" + slug)
            else:
                page.goto(dest)
            page.wait_for_url(dest)
            page.wait_for_selector(".sim-window[open]")
            page.evaluate("document.fonts.ready")
            page.evaluate(r"""async ([slug, answer]) => {
                const dialog = document.querySelector('.sim-window');
                const $ = sel => dialog.querySelector(sel);
                const assert = (ok, label) => {if (!ok) throw Error(slug + ': ' + label)};
                const state = expected => {
                    assert(dialog.dataset.outcome === expected, expected);
                    assert(document.documentElement.scrollWidth <= innerWidth, 'page width');
                    assert(dialog.scrollWidth <= dialog.clientWidth, 'dialog width');
                    assert(!dialog.getAnimations({subtree:true}).some(a => a.animationName === 'send-data'), 'motion');
                };
                const current = simulations.find(c => c.id === slug);
                const task = current.practice;
                const normal = text => text.replace(/\s+/g,' ').trim();
                const run = $('[data-action=run]');
                assert($('#sim-name').textContent === current.title, 'title');
                assert(document.querySelector('#sim-' + slug + ' canvas'), 'thumbnail');
                state('pending');
                run.click();
                state('error');
                assert($('.sim-flow').querySelectorAll('button.visited').length === 3, 'all steps');
                run.click();
                state('success');
                assert($('.sim-fix input').checked && $('.sim-result dd span'), 'before and after');
                $('.sim-flow button').click();
                assert(dialog.dataset.phase === '1' && $('.sim-result').hidden, 'manual step');
                run.click();
                state('success');
                const more = $('[data-action=more]');
                (more.disabled ? $('[data-action=less]') : more).click();
                state('pending');
                $('[data-panel=code]').click();
                assert([...dialog.querySelectorAll('pre code')].every(c => c.innerText.trim()), 'code');
                state('pending');
                $('[data-panel=task]').click();
                const choices = [...$('.sim-answers').children];
                const wins = choices.filter(btn => normal(btn.textContent) === answer);
                assert(wins.length === 1 && choices.length === 3, 'choices');
                choices.find(btn => btn !== wins[0]).click();
                assert($('.sim-feedback').textContent.includes(task.hint), 'hint');
                wins[0].click();
                assert($('.sim-feedback').textContent.includes(task.solution), 'solution');
                $('[data-action=verify]').click();
                assert($('.sim-fix input').checked === task.fixed, 'replayed mode');
                assert(parseFloat($('output').textContent.replace(/\s/g,'').replace(',','.')) === task.n, 'input');
                assert(normal($('.sim-target dd').lastChild.textContent) === answer, 'target');
                assert($('.sim-result').open, 'visible result');
                await Promise.all([...dialog.querySelectorAll('img')].map(img => img.decode()));
                $('[data-action=reset]').click();
                state('pending');
            }""", [slug, expected[slug]])
            page.keyboard.press("Escape")
            page.wait_for_function("() => !location.hash && !document.querySelector('dialog[open]')")
            assert page.evaluate("document.activeElement.id") == "sim-" + slug
        print(width, "px,", len(links), "windows and practice tasks", flush=True)


def check_navigation(page, base):
    page.goto(base + "lab.html")
    page.wait_for_url(base + "guides.html")
    page.goto(base + "guides/sql.html#tx")
    page.locator("#sim-stock").press("Enter")
    page.wait_for_url("**#sim-stock")
    page.click(".sim-window form button")
    page.wait_for_url("**#tx")
    page.select_option(".sim-jump", "sim-rollback")
    page.wait_for_url("**#sim-rollback")
    assert page.inner_text("#sim-name") == "Половина комплекта"
    page.keyboard.press("Escape")
    page.wait_for_url("**#tx")
    page.goto(base + "guides/messenger.html")
    page.click(".sim-jump")
    page.wait_for_url("**#sim-queue")
    page.emulate_media(reduced_motion="no-preference")
    page.click("[data-action=run]")
    page.wait_for_selector('.sim-wire.animate')
    assert page.locator('.sim-wire.animate').evaluate("e => getComputedStyle(e, '::before').animationName") == "send-data"
    page.wait_for_selector('.sim-window[data-outcome=error]')
    page.click("[data-action=run]")
    page.click("[data-action=more]")
    page.wait_for_timeout(1850)
    assert page.is_visible('.sim-window[data-phase="0"]')
    page.click("[data-action=run]")
    page.click("[data-action=run]")
    assert page.is_visible('.sim-window[data-outcome=success]')
    page.keyboard.press("Escape")


def main():
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=ROOT)) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f'http://127.0.0.1:{server.server_port}/'
        b = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = b.new_page(reduced_motion="reduce")
        page.set_default_timeout(6000)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.on("request", lambda r: errors.append(r.url) if not r.url.startswith(base) else None)
        links = check_home(page, base)
        assert check_models(page) == set(links)
        check_windows(page, base, links)
        check_navigation(page, base)
        b.close()
        server.shutdown()
        assert not errors, errors
        print("OK")


if __name__ == "__main__":
    main()
