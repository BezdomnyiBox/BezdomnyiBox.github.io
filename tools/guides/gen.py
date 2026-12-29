"""Генератор страниц учебников.

Запуск из корня сайта:  python -X utf8 tools/guides/gen.py

Тексты и задания хранятся рядом с генератором. Список модулей есть в tools/README.md.
Скрипт собирает HTML и архивы, затем обновляет Open Graph и sitemap.xml.
В двух ручных учебниках меняются только блоки практики между метками.
"""
import html
import pathlib
import random
import re
import sys
import textwrap

import ai1
import design1
import design2
import dev1
import dev2
import examples
import workshops
from practice import PRACTICE

ROOT = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
import seo  # noqa: E402

BACK = {"design": "Весь раздел «Дизайн»", "ai": "Весь раздел «AI и LLM»"}


def inline(s):
    parts = s.split("`")
    out = []
    for i, p in enumerate(parts):
        if i % 2:
            out.append("<code>" + html.escape(p, quote=False) + "</code>")
        else:
            t = html.escape(p, quote=False)
            t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
            out.append(t)
    return "".join(out)


def link(text, url, cls):
    ext = url.startswith("http")
    attrs = ' target="_blank" rel="noopener"' if ext else ""
    return f'<a class="{cls}" href="{html.escape(url)}"{attrs}>{html.escape(text)}{" ↗" if ext else ""}</a>'


def block(b):
    if isinstance(b, str):
        return f"<p>{inline(b)}</p>"
    kind = b[0]
    if kind == "ul":
        return "<ul>" + "".join(f"<li>{inline(i)}</li>" for i in b[1]) + "</ul>"
    if kind == "code":
        _, lang, file, code = b
        code = textwrap.dedent(code).strip("\n")
        attr = f' data-file="{html.escape(file)}"' if file else ""
        return f'<pre{attr}><code class="language-{lang}">{html.escape(code, quote=False)}</code></pre>'
    if kind == "html":
        return b[1]
    if kind == "tiles":
        _, good, bad = b
        li = lambda items: "".join(f"<li>{inline(i)}</li>" for i in items)
        return ('<div class="tiles">'
                f'<div class="good"><h3>Запомнить</h3><ul>{li(good)}</ul></div>'
                f'<div class="bad"><h3>Частые ошибки</h3><ul>{li(bad)}</ul></div>'
                "</div>")
    raise ValueError(kind)


ICONS = {
    "oop": "cube", "rest-api": "exchange", "sql": "database", "git": "branch",
    "ml": "chip", "llm-security": "lock", "llm-testing": "check", "colors": "paint",
    "langgraph": "graph", "phpunit": "check", "messenger": "mail",
}
STUDY_LINKS = '<li><a href="#practice">Практическая задача</a></li><li><a href="#quiz">Самопроверка</a></li>'


def exercises(slug, headings):
    task, hint, solution, questions = PRACTICE[slug]
    if len(questions) != 3:
        raise ValueError(f"{slug}: для самопроверки нужны три вопроса")
    parts = [f"""
        <section class="lesson" id="practice">
          <h2>Практическая задача</h2>
          <div class="exercise">
            <p>{inline(task)}</p>
            <details><summary>Подсказка</summary><p>{inline(hint)}</p></details>
            <details><summary>Разбор решения</summary><p>{inline(solution)}</p></details>
          </div>
        </section>
        <section class="lesson" id="quiz">
          <h2>Проверьте себя</h2>
          <p>Выберите один вариант в каждом вопросе.</p>
          <form class="quiz" autocomplete="off">"""]
    for i, (section, prompt, answer, second, third, explanation) in enumerate(questions, 1):
        choices = [answer, second, third]
        if len(set(choices)) != 3:
            raise ValueError(f"{slug}: одинаковые ответы")
        # При повторной сборке расположение ответов сохраняется.
        random.Random(slug + prompt).shuffle(choices)
        correct = choices.index(answer)
        opts = "".join(
            f'<label><input type="radio" name="q{i}" value="{j}" required><span>{inline(label)}</span></label>'
            for j, label in enumerate(choices)
        )
        parts.append(f"""            <fieldset data-answer="{correct}">
              <legend>{i}. {inline(prompt)}</legend>
              {opts}
              <details class="feedback"><summary>Показать ответ</summary>
                <p><strong>{inline(answer)}</strong></p><p>{inline(explanation)}</p>
                <a href="#{section}">Повторить раздел «{html.escape(headings[section])}»</a>
              </details>
            </fieldset>""")
    parts.append("""            <div class="quiz-actions" hidden>
              <button type="submit" class="pill">Проверить ответы</button>
              <button type="reset" class="pill ghost">Пройти заново</button>
            </div>
            <p class="quiz-score" role="status" tabindex="-1"></p>
          </form>
        </section>""")
    return "\n".join(parts)


def update_handwritten(slug, filename):
    path = ROOT / filename
    text = path.read_text(encoding="utf-8")
    headings = {
        sid: html.unescape(re.sub(r"<[^>]*>", "", title))
        for sid, title in re.findall(r'<li><a href="#([\w-]+)">(.*?)</a></li>', text)
    }
    start, end = "<!-- practice -->", "<!-- /practice -->"
    before, after = text.split(start)
    _, after = after.split(end)
    path.write_text(before + start + exercises(slug, headings) + "\n        " + end + after,
                    encoding="utf-8", newline="\n")


# Каждая кнопка следует за разбором своей темы. В ручном учебнике
# symfony-patterns.html кнопка находится в главе о декораторе.
SIMULATIONS = {
    "sql": {"join": ["nplusone"], "indexes": ["index"], "tx": ["stock", "rollback"]},
    "rest-api": {"methods": ["charge"], "codes": ["supplier"]},
    "docker": {"compose": ["sale"]},
    "messenger": {"retry": ["queue"]},
    "phpunit": {"rule": ["shipping"], "red": ["returns"]},
    "react": {"effects": ["search"]},
    "tool-calling": {"results": ["price"]},
    "langgraph": {"interrupt": ["confirm"]},
    "llm-api": {"tokens": ["tokens"]},
}
SIMULATION_HEAD = """\n  <link rel="stylesheet" href="../simulations/player.css">
  <script src="../simulations/cases.js" defer></script>
  <script src="../simulations/scene.js" defer></script>
  <script src="../simulations/player.js" defer></script>"""

def simulations(slug, section):
    return "".join(
        f'\n          <button type="button" class="sim-open" id="sim-{name}" aria-haspopup="dialog" hidden></button>'
        for name in SIMULATIONS.get(slug, {}).get(section, [])
    )


def simulation_links():
    # Каталог и старые закладки используют те же адреса, что и готовые учебники.
    links = {}
    for folder in ("guides", "ai"):
        for page in sorted((ROOT / folder).glob("*.html")):
            for name in re.findall(r'class="sim-open" id="sim-([a-z-]+)"', page.read_text(encoding="utf-8")):
                if name in links:
                    raise ValueError(f"Повтор симуляции {name}")
                links[name] = page.relative_to(ROOT).as_posix()
    rows = "".join(f"  {name}: '{url}',\n" for name, url in links.items())
    data = "// Создано tools/guides/gen.py\nwindow.simulationLinks = {\n" + rows + "};\n"
    (ROOT / "simulations/links.js").write_text(data, encoding="utf-8", newline="\n")


def page(g):
    plain, bold = g["h1"]
    slug = g["slug"]
    headings = {sid: title for sid, title, _ in g["sections"]}
    if len(headings) != len(g["sections"]) or headings.keys() & {"practice", "quiz", "next"}:
        raise ValueError(f"{slug}: повторяющийся или зарезервированный id раздела")
    title = f"{plain} {bold}"
    toc = "".join(f'<li><a href="#{sid}">{html.escape(t)}</a></li>' for sid, t, _ in g["sections"])
    if not SIMULATIONS.get(slug, {}).keys() <= headings.keys():
        raise ValueError(f"В {slug} нет раздела для симуляции")
    sections = "\n".join(
        f'        <section class="lesson" id="{sid}">\n'
        f'          <h2><span>{n:02d}</span>{html.escape(t)}</h2>\n'
        + "\n".join("          " + block(b) for b in blocks) + simulations(slug, sid) +
        "\n        </section>"
        for n, (sid, t, blocks) in enumerate(g["sections"], 1)
    )
    facts = "".join(f"<span>{html.escape(f)}</span>" for f in g["facts"])
    if slug in examples.INSTRUCTIONS:
        facts += f'<a class="example-zip" download href="../examples/{slug}.zip">Скачать пример (ZIP)</a>'
    icon = g.get("icon_html") or html.escape(g["icon"])
    if slug in ICONS:
        icon = f'<img src="../art/icons/{ICONS[slug]}.svg" alt="" width="20" height="20">'
    links = "".join(link(t, u, "pill ghost") for t, u in g["links"])
    parent_title, parent_url = g.get("parent", ("Гайды", "../guides.html"))
    page_key = g.get("page", "guides")
    head_extra = g.get("head_extra", "")
    if slug in SIMULATIONS:
        head_extra += SIMULATION_HEAD
    return f"""<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(title)} — Владимир</title>
  <meta name="description" content="{html.escape(g['lead'])}">
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta name="theme-color" content="#ffffff">
  <meta name="referrer" content="no-referrer">
  <link rel="stylesheet" href="../styles.css">
  <link rel="stylesheet" href="../docs.css">
  <script src="../theme.js"></script>
  <script src="../layout.js" data-base="../" data-page="{page_key}" defer></script>
  <script src="../quiz.js" defer></script>
  <script src="../vendor/prism.js" defer></script>{head_extra}
</head>
<body>
  <header class="site-header" data-layout="header"></header>

  <main class="wrap">
    <div class="doc-hero">
      <div>
        <div class="crumbs"><a href="{parent_url}">{parent_title}</a> / {html.escape(g['category'])}</div>
        <h1>{html.escape(plain)} <b>{html.escape(bold)}</b></h1>
        <p>{inline(g['lead'])}</p>
        <div class="hero-facts">{facts}<a href="#practice">К практике ↓</a></div>
      </div>
      <div class="icon i-{g['color']}" aria-hidden="true">{icon}</div>
    </div>

    <div class="guide">
      <aside class="toc">
        <p class="toc-title">Содержание</p>
        <ol>{toc}{STUDY_LINKS}</ol>
      </aside>

      <div>
{sections}{exercises(slug, headings)}
        <section class="lesson" id="next">
          <h2>Что дальше</h2>
          <p>{inline(g['next'])}</p>
          <div class="next-steps"><a class="pill" href="{parent_url}">{BACK.get(page_key, "Все гайды")}</a>{links}</div>
        </section>
      </div>
    </div>
  </main>

  <footer class="site-footer" data-layout="footer"></footer>
</body>
</html>
"""


if __name__ == "__main__":
    for g in dev1.GUIDES + dev2.GUIDES + design1.GUIDES + design2.GUIDES + ai1.GUIDES + workshops.GUIDES:
        examples.write(g, ROOT / "examples")
        out = ROOT / g.get("folder", "guides")
        out.mkdir(exist_ok=True)
        (out / f"{g['slug']}.html").write_text(page(g), encoding="utf-8", newline="\n")
        print("written", g["slug"], len(g["sections"]), "sections")
    update_handwritten("symfony-patterns", "guides/symfony-patterns.html")
    update_handwritten("guide", "guide.html")
    simulation_links()
    seo.main()
