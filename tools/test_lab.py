"""Проверки интерактивных моделей, навигации и полей главной страницы в Chromium."""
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
        page.click(".jump")
        page.wait_for_function("document.querySelector('#projects').getBoundingClientRect().top < 90")
        if width >= 1280:
            page.wait_for_selector('.markers a[aria-current][href="#projects"]')
            assert page.evaluate("""() => {
                const {left,right} = document.querySelector('#projects').getBoundingClientRect();
                const box = el => el.getBoundingClientRect();
                return box(document.querySelector('.launch')).left > right &&
                    [...document.querySelectorAll('.markers a')].every(a =>
                       box(getComputedStyle(a.firstChild).pointerEvents === 'auto' ? a.firstChild : a).right < left);
            }"""), width
            page.click('.markers a[href="#experiments"]')
            page.wait_for_selector('.markers a[aria-current][href="#experiments"]')
            page.click('.launch')
            page.wait_for_function('window.scrollY < 2')
        else:
            assert not page.is_visible('.markers') and not page.is_visible('.launch')
    page.goto(base + "ai/langgraph.html#interrupt")
    page.wait_for_selector('.toc a[aria-current][href="#interrupt"]')
    page.click('.launch')
    page.wait_for_function('window.scrollY < 2')
    page.goto(base)
    page.click(".lab-banner")
    page.wait_for_url(base + 'lab.html')


def check_models(page):
    cases = page.evaluate("""() => labCases.map(c => ({
        id: c.id, guide: c.guide[0], initial: c.initial,
        options: c.values.map(n => [n, c.run(n, false), c.run(n, true)])
    }))""")
    assert len({c['id'] for c in cases}) == len(cases) == 15
    assert page.evaluate('new Set(labCases.map(item => item.scene)).size') == 15
    for case in cases:
        path, fragment = case['guide'].split('#')
        assert f'id="{fragment}"' in (ROOT / path).read_text(encoding="utf-8")
        options = case['options']
        assert any(n == case["initial"] and before["failed"] for n, before, _ in options), case["id"]
        assert any(not before["failed"] for _, before, _ in options)
        for n, before, after in options:
            assert not after["failed"], (case["id"], n)
            assert len(before["metrics"]) == len(after["metrics"]) == 3
            assert len(before["steps"]) == len(after["steps"]) == 3
            assert [v[0] for v in before["metrics"]] == [v[0] for v in after["metrics"]]
    assert page.evaluate("labCases[0].run(5,false).metrics[1][1]") == 4
    assert page.evaluate("labCases[2].run(3,false).metrics[2][1]") == 90
    assert page.evaluate("labCases[5].run(100000,true).metrics[1][1]") == '17'
    assert page.evaluate("labCases[9].run(1999.49,false).failed") is False
    assert page.evaluate("labCases[9].run(1999.5,false).failed") is True
    assert page.evaluate("labCases[14].run(6,false).failed") is False
    assert page.evaluate("labCases[14].run(7,false).failed") is True
    print(len(cases), 'experiments,', sum(len(c['options']) for c in cases), 'settings, both modes')
    return cases


def check_ui(page, cases):
    for w in (320, 390, 780, 781, 1024, 1440):
        page.set_viewport_size({"width": w, "height": 844})
        for case in cases:
            page.evaluate("id => location.hash = id", case["id"])
            page.wait_for_function("id => document.querySelector('#directory [aria-current]').hash === '#' + id", arg=case['id'])
            # Синхронно проверяем все состояния при отключённой анимации.
            page.evaluate("""() => {
                const $ = sel => document.querySelector(sel);
                const state = expected => {
                    if ($('.stage').dataset.state !== expected) throw Error(expected)
                    if (document.documentElement.scrollWidth > innerWidth) throw Error('overflow ' + location.hash + innerWidth)
                };
                $('#reset').click();
                state('ready');
                $('#run').click();
                state('error');
                $('[data-view=buyer]').click();
                if (!$('#report p').textContent) throw Error('buyer');
                $('#run').click();
                state('ok');
                if (!$('#fix').checked) throw Error('fix');
                $('[data-view=business]').click();
                if (document.querySelectorAll('#report dd span').length !== 3) throw Error('metrics');
                state('ok');
                $('[data-view=dev]').click();
                if (document.querySelectorAll('#report code').length !== 2) throw Error('code');
                state('ok');
                $(!$('#more').disabled ? '#more' : '#less').click();
                state('ready');
                $('#reset').click();
            }""")
    page.click('#browse')
    page.keyboard.press('Escape')
    assert not page.is_visible('dialog')
    page.click('#browse')
    page.click('#directory [href="#stock"]')
    page.wait_for_selector('#directory [aria-current][href="#stock"]', state='attached')
    page.click('#next')
    page.wait_for_url('**#supplier')
    page.go_back()
    page.wait_for_url('**#stock')
    page.emulate_media(reduced_motion="no-preference")
    page.click('#run')
    assert page.is_visible('[data-state=running]')
    page.click('#run')
    assert page.is_visible('[data-state=error]')
    page.click('.steps button')
    assert page.inner_text('#badge') == 'Шаг 1 из 3'
    page.click('#reset')
    page.click('#run')
    page.click('#more')
    page.wait_for_timeout(1600)
    assert page.is_visible('[data-state=ready]') and page.inner_text('#value') == '3'
    page.click('#fix')
    page.click('#run')
    page.wait_for_selector('[data-state=ok]')


def check_practice(page, base):
    # Отдельные ожидаемые ответы защищают от ошибки в расчёте самой модели.
    expected = {
        "stock": "3", "supplier": "900 мс", "sale": "90", "price": "1 490 ₽",
        "queue": "3", "index": "7", "charge": "4 800 ₽", "cache": "3 мин",
        "nplusone": "21", "shipping": "350 ₽", "search": "0", "returns": "2",
        "rollback": "0", "confirm": "Пауза", "tokens": "9",
    }
    page.emulate_media(reduced_motion="reduce")
    for width in (320, 1440):
        page.set_viewport_size({"width": width, "height": 844})
        page.goto(base + "lab.html")
        page.reload()
        page.click('#to-task')
        assert page.evaluate("document.activeElement.id === 'task-title'")
        page.click("#browse")
        assert page.locator("#directory a:visible").count() == 15
        topics = page.locator("#topics button").all()
        assert len(topics) == 6
        filtered = set()
        for topic in topics[1:]:
            topic.click()
            visible = page.locator("#directory a:visible")
            assert visible.count() == 3, topic.inner_text()
            filtered.update(visible.evaluate_all("els => els.map(el => el.hash.slice(1))"))
        assert filtered == set(expected)
        topics[0].click()
        assert page.locator("#directory a:visible").count() == 15
        page.keyboard.press("Escape")
        for i, (slug, answer) in enumerate(expected.items(), 1):
            page.evaluate("id => location.hash = id", slug)
            page.wait_for_function("id => document.querySelector('#directory [aria-current]').hash === '#' + id", arg=slug)
            page.evaluate("""({slug, answer, i}) => {
                const $ = sel => document.querySelector(sel);
                const normal = text => text.replace(/\\s+/g, ' ').trim();
                const assert = (ok, label) => {if (!ok) throw Error(slug + ': ' + label)};
                const task = labCases.find(item => item.id === slug).practice;
                const choices = [...$('#choices').children];
                const wins = choices.filter(btn => normal(btn.textContent) === answer);
                assert(wins.length === 1 && choices.length === 3, 'choices');
                assert($('#simulate').hidden && $('#question').textContent === task.question, 'new task');
                choices.find(btn => btn !== wins[0]).click();
                assert($('#feedback').textContent.includes(task.hint), 'hint');
                wins[0].click();
                wins[0].click();
                assert($('#feedback').textContent.includes(task.solution), 'solution');
                assert($('#score').textContent === 'Решено ' + i + ' из 15', 'progress');
                assert(!$('#simulate').hidden, 'replay');
                $('#simulate').click();
                assert($('#fix').checked === task.fixed, 'switch');
                assert(parseFloat($('#value').textContent.replace(/\\s/g, '').replace(',', '.')) === task.n, 'input');
                const metric = $('#report .target dd');
                assert(metric && normal(metric.lastChild.textContent) === answer, 'metric');
                assert(document.documentElement.scrollWidth <= innerWidth, 'width');
                $('#reset').click();
                assert(!$('#report .target'), 'reset');
            }""", {"slug": slug, "answer": answer, "i": i})
        page.click("#browse")
        assert page.locator("#directory small").all_inner_texts()[0].startswith("✓")
        page.click('#directory [href="#stock"]')
        page.wait_for_selector('.task[data-answer="correct"]')
        assert page.inner_text('#score') == 'Решено 15 из 15'
        page.reload()
        assert page.inner_text('#score') == 'Решено 0 из 15'
    page.click('#next')
    page.wait_for_url('**#supplier')
    page.click('#navigation [href="#contact"]')
    page.wait_for_url('**#contact')
    assert page.inner_text('#case-name') == 'Поставщик молчит'
    assert page.evaluate("document.getElementById('contact').getBoundingClientRect().top < innerHeight")
    print('5 topics and 15 practice tasks, desktop and mobile')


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
        check_home(page, base)
        check_ui(page, check_models(page))
        check_practice(page, base)
        b.close()
        server.shutdown()
        assert not errors, errors
        print("OK")


if __name__ == "__main__":
    main()
