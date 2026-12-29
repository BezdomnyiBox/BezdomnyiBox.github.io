"""Проверки интерактивной схемы на тестовом каталоге без доступа к сервисам."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import shutil
import threading
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

from test_projects import ROOT, StaticFiles


def check_routes(page):
    routes = page.evaluate("""() => Object.values(partsDemo.screens).flatMap(screen =>
        ["order", "sold", "repeat", "manual"].map(kind => ({
          kind, screen, events: buildOrderRoute(screen, kind).events,
          refused: buildOrderRoute(screen, kind, true).events
        })))""")
    for route in routes:
        kind, screen, steps = route["kind"], route["screen"], route["events"]
        last = steps[-1]
        assert all(a["path"][-1] == b["path"][0] for a, b in zip(steps, steps[1:]))
        refusal = route["refused"]
        assert refusal[-1]["status"] == "cancelled" and refusal[-1]["data"]["crmCards"] == 0
        assert not any("queue" in item["path"] or item["data"].get("outbox") for item in refusal)
        if screen["stage"] == "cancelled" and kind == "order":
            assert steps == refusal
            continue
        assert sum(item["status"] == "confirm" for item in steps) == 1
        gate = next(i for i, item in enumerate(steps) if item["status"] == "confirm")
        assert not any(item["data"].get("outbox") for item in steps[:gate + 1])
        if kind == "sold":
            assert last["status"] == "stopped" and last["data"]["http"] == 409
            assert last["data"]["crmCards"] == 0 and steps[gate + 1]["data"]["outbox"] == 0
            assert not any("queue" in item["path"] for item in steps)
            continue
        assert last["status"] == "done" and last["data"]["crmCards"] == 1 and last["data"]["ack"]
        saved = steps[gate + 1]["data"]
        assert saved["confirmed"] and sum(item["data"].get("outbox", 0) for item in steps) == 1
        if kind == "manual":
            assert saved["type"] == "assistance.requested" and not saved["skus"]
            assert last["data"]["totalRub"] is None and not any("cache" in item["path"] for item in steps)
        else:
            assert saved["type"] == "order.created"
            if quote := screen["quote"]:
                assert saved["totalRub"] == quote["total"] == last["data"]["totalRub"]
                assert saved["skus"] == [x["sku"] for x in (quote["item"], quote["addon"]) if x]
        assert last["data"]["duplicate"] == (kind == "repeat")
        if kind == "repeat":
            assert steps[-3]["data"]["ack"] is False and steps[-2]["data"]["redelivered"]
            assert all(e["data"]["eventId"] == saved["id"] for e in steps[-4:])
    print(f"Проверено сочетаний сценария и экрана диалога — {len(routes)}")


def check_steps(page):
    def phase(expected):
        assert page.get_attribute("#architecture", "data-phase") == expected

    phase("idle")
    assert page.is_hidden(".event-log")
    page.click("#step-forward")
    assert page.get_attribute("[aria-current=step]", "data-node") == "api"
    assert not page.locator("#channels .packet").count()
    page.click("#step-back")
    phase("idle")
    page.click("#skip-order")
    phase("confirm")
    assert page.is_disabled("#step-forward")
    page.click("#skip-order")
    phase("cancelled")
    page.click("#step-back")
    phase("confirm")
    page.click("#play-order")
    page.click("#skip-order")
    phase("done")
    page.click("#reset-order")
    phase("idle")
    assert not page.locator("#order-events li").count()

    page.emulate_media(reduced_motion="no-preference")
    page.click("#play-order")
    page.wait_for_selector("#channels .packet", state="attached")
    page.click("#play-order")
    assert page.inner_text("#play-order") == "Продолжить"
    page.click("#play-order")
    page.click("[data-node=graph]")
    assert page.inner_text("#play-order") == "Продолжить"
    page.keyboard.press("Escape")
    page.click("#reset-order")
    page.emulate_media(reduced_motion="reduce")


def check_dialogue(page):
    def choose(*texts):
        for text in texts:
            page.locator("#choices button").filter(has_text=text).click()
        page.click('#choices a[href="#architecture"]')

    def check_receipt(sku, total):
        page.click("#skip-order")
        page.click("#play-order")
        page.click("#skip-order")
        records = [json.loads(e) for e in page.locator("#order-events code").all_text_contents()]
        assert records[-1]["totalRub"] == total
        assert next(r["skus"] for r in records if r.get("outbox")) == sku

    choose("Седан", "Линия", "Добавить", "Подтвердить заявку")
    assert "DM-14 + DM-04" in page.inner_text("#order-source")
    check_receipt(["DM-14", "DM-04"], 1780)
    page.click("#previous")
    assert page.is_hidden(".event-log")
    choose("Пока не нужно")
    page.click("#skip-order")
    assert page.get_attribute("#architecture", "data-phase") == "cancelled"
    page.click("#restart")
    choose("Хэтчбек", "Бриз", "Только щётки", "Подтвердить заявку")
    check_receipt(["DM-31"], 1690)
    page.click("#restart")
    choose("Не знаю кузов", "Передать специалисту")
    assert page.get_attribute("[data-case=manual]", "aria-pressed") == "true"
    assert "₽" not in page.inner_text("#order-source")
    check_receipt([], None)
    page.click("#restart")


def check_layout(page):
    for width in (320, 390, 760, 761, 1024, 1440):
        page.set_viewport_size({"width": width, "height": 800})
        page.click(".theme-toggle")
        page.click("[data-case=repeat]")
        page.click("#skip-order")
        page.click("#play-order")
        page.click("#skip-order")
        page.click(".event-log summary")
        assert page.locator("#order-events li").count() == 11
        assert page.locator("#channels .used").count() == 7
        assert page.evaluate("""() => document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll('#system-map button')].every(b =>
                b.scrollWidth <= b.clientWidth && b.querySelector('img').naturalWidth > 0)"""), width
        if width not in (320, 1440):
            continue
        nodes = page.locator("#system-map button")
        assert nodes.count() == 8
        for button in nodes.all():
            button.press("Enter")
            assert page.is_visible("#node-info") and page.inner_text("#node-code")
            assert page.eval_on_selector("#node-info", "e => e.scrollWidth <= e.clientWidth")
            link = urlparse(page.eval_on_selector("#node-guide", "e => e.href"))
            source = (ROOT / link.path.lstrip("/")).read_text(encoding="utf-8")
            if link.path == "/lab.html":
                assert f"id: '{link.fragment}'" in (ROOT / "lab/cases.js").read_text(encoding="utf-8")
            else:
                assert f'id="{link.fragment}"' in source
            page.keyboard.press("Escape")
            assert button.evaluate("b => document.activeElement === b")


def main():
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=ROOT)) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(reduced_motion="reduce")
        page.set_default_timeout(5000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.on("request", lambda r: errors.append(r.url) if not r.url.startswith(base) else None)
        page.goto(base)
        page.click("#projects .architecture-link")
        page.wait_for_url(base + "projects/parts-manager.html#architecture")
        page.wait_for_function("document.getElementById('architecture').getBoundingClientRect().top < 150")
        check_routes(page)
        check_steps(page)
        check_dialogue(page)
        check_layout(page)
        browser.close()
        server.shutdown()
        assert not errors, errors
        print("OK")


if __name__ == "__main__":
    main()
