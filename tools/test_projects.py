"""Проверка первого экрана и прототипов в Chromium на тестовых данных."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_landscape(page):
    scene = page.locator(".landscape")
    idle = "el => el.getAnimations({subtree: true}).length === 0"
    scene.locator(".cat").click()
    assert scene.evaluate(idle) and not scene.locator(".reacting").count()

    page.emulate_media(reduced_motion="no-preference")
    assert scene.evaluate(idle)
    scene.evaluate("""el => {
        window.reactions = [];
        el.addEventListener('animationstart', event => {
            window.reactions.push([event.animationName, getComputedStyle(event.target).animationIterationCount]);
        });
    }""")
    for selector, name, key in [
        (".cat", "hop", None), (".near", "nudge", None),
        (".far", "nudge", "Enter"), (".heart", "beat", "Space"),
    ]:
        button = scene.locator(selector)
        if key:
            button.press(key)
        else:
            button.click()
        scene.locator(".reacting").wait_for(state="detached")
        assert page.evaluate("window.reactions.splice(0)") == [[name, "1"]]
        assert scene.evaluate(idle)
    page.emulate_media(reduced_motion="reduce")


def check_manager(page):
    def choose(text):
        page.locator("#choices button").filter(has_text=text).click()

    def download():
        with page.expect_download() as save:
            page.click("#save-ticket")
        return save.value.path().read_text(encoding="utf-8-sig")

    choose("Седан")
    assert "700" in page.inner_text("#assistant")
    choose("Линия")
    choose("Добавить")
    assert "1780₽" in "".join(page.inner_text("#ticket").split())
    assert page.is_hidden("#save-ticket")
    choose("Подтвердить заявку")
    report = download()
    assert "Омыватель" in report and "DM-14" in report
    page.click("#history")
    assert "Toyota Corolla" in page.inner_text("#messages")
    page.keyboard.press("Escape")
    page.click("#previous")
    assert page.locator("#save-ticket").get_attribute("href") is None
    page.click("#previous")
    choose("Только щётки")
    assert "Омыватель" not in page.inner_text("#ticket")
    choose("Пока не нужно")
    assert page.is_hidden("#save-ticket") and page.inner_text("#status") == "Отменена"

    page.click("#restart")
    choose("Хэтчбек")
    assert "DM-32" not in page.inner_text("#choices")
    choose("Бриз")
    choose("Только щётки")
    choose("Подтвердить заявку")
    assert "DM-31" in download() and "Омыватель" not in page.inner_text("#ticket")
    page.click("#restart")
    choose("Не знаю кузов")
    choose("Передать специалисту")
    report = download()
    assert "Вопрос специалисту" in report and "DM-" not in report and "₽" not in report
    page.click("#restart")
    choose("Седан")
    choose("Спрошу у продавца")
    choose("Передать специалисту")
    assert "другие варианты" in download()


def check_supply(page):
    reserve = page.locator("#reserve")
    winner = page.locator(".winner")

    def check(name, price):
        assert winner.locator("td").first.inner_text() == name
        assert "".join(winner.locator("td").last.inner_text().split()) == f"{price}₽"

    check("Маяк", 3140)
    page.check("#timeout")
    check("Восток", 3320)
    assert "Нет ответа" in page.inner_text("#offers")
    reserve.click()
    assert page.is_disabled("#qty") and "Резерв" in page.inner_text("#choice")
    reserve.click()
    assert page.is_enabled("#qty")
    page.select_option("#qty", "10")
    page.select_option("#deadline", "1")
    assert winner.count() == 0 and reserve.is_hidden()
    page.select_option("#deadline", "5")
    check("Трасса", 6080)
    page.select_option("#part", "plug")
    check("Трасса", 3380)
    page.click("#reset")
    check("Маяк", 3140)
    assert not page.is_checked("#timeout")
    page.select_option("#qty", "2")
    check("Порт", 1390)


def check_returns(page):
    labels = page.locator(".label-scan")
    for number, count, heading, mismatches in [
        ("184", 3, "Акт расхождений", 2),
        ("185", 3, "Акт приёмки", 0),
        ("186", 1, "Акт расхождений", 2),
    ]:
        page.select_option("#parcel", number)
        assert labels.count() == count and page.is_hidden("#receipt")
        for label in labels.all():
            assert page.is_disabled("#create")
            label.click()
        assert page.locator(".mismatch").count() == mismatches
        page.click("#create")
        assert heading in page.inner_text("#report-title")
        with page.expect_download() as save:
            page.click("#download")
        download = save.value
        assert download.suggested_filename == f"act-{number}.txt"
        report = download.path().read_text(encoding="utf-8-sig")
        assert page.inner_text("#report") in report and f"ВЗ-{number}" in report
        if number == "184":
            assert "Недостача · 1" in report and "Лишнее · 1" in report
        if number == "185":
            assert "получено — 2" in report and "Лишнее" not in report
        if number == "186":
            assert report.count("Недостача · 1") == 2
        labels.first.click()
        assert page.is_disabled("#create") and page.is_hidden("#receipt")
        assert page.locator("#download").get_attribute("href") is None
    page.click("#reset")
    assert page.input_value("#parcel") == "184" and "0 из 3" in page.inner_text("#count")


def main():
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=ROOT)) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_port}/"
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        errors = []
        for width in (390, 1366):
            page = browser.new_page(viewport={"width": width, "height": 850}, reduced_motion="reduce")
            page.set_default_timeout(5000)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
            page.on("request", lambda r: errors.append(r.url) if not r.url.startswith((base, "blob:")) else None)
            page.goto(base)
            check_landscape(page)
            cards = page.locator("#projects .project")
            assert [c.get_attribute("href") for c in cards.all()] == [
                "projects/parts-manager.html", "projects/supply.html", "projects/returns.html"]
            cards.first.click()
            check_manager(page)
            page.click(".more")
            check_supply(page)
            page.click(".next")
            check_returns(page)
            page.click(".back")
            assert page.url.endswith("#projects")
            page.close()
        browser.close()
        server.shutdown()
        assert not errors, errors
        print("OK")


if __name__ == "__main__":
    main()
