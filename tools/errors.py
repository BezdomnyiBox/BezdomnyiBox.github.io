"""Статические страницы ошибок. GitHub Pages сам показывает только 404.html."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MESSAGES = {
    403: ("Доступ закрыт", "У вас нет доступа к этой странице. Если вы перешли по ссылке из письма, уточните адрес у отправителя."),
    404: ("Страница не найдена", "Возможно, в ссылке опечатка или я перенёс страницу."),
    500: ("Ошибка на сервере", "Сервер не смог открыть страницу. Попробуйте ещё раз через пару минут."),
    502: ("Нет ответа от сервера", "Пока не удалось получить страницу. Попробуйте открыть её чуть позже."),
    503: ("Сайт временно недоступен", "Сейчас сервер не принимает запросы. Загляните сюда через несколько минут."),
    504: ("Сервер долго отвечает", "Время ожидания истекло. Попробуйте открыть страницу ещё раз через пару минут."),
}


def render(code, heading, message):
    return f"""<!doctype html>
<!-- Создано tools/errors.py. Пути абсолютные, поскольку адрес запроса может быть любым. -->
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{code} — {heading}</title>
  <meta name="robots" content="noindex">
  <meta name="referrer" content="no-referrer">
  <meta name="theme-color" content="#f6f3eb">
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="stylesheet" href="/styles.css">
  <link rel="stylesheet" href="/errors.css">
  <script src="/theme.js"></script>
  <script src="/layout.js" data-base="/" data-page="" defer></script>
</head>
<body data-private>
  <div class="error-page">
    <header class="site-header" data-layout="header"></header>
    <main class="error-copy">
      <div class="error-status">
        <svg class="lost-cat" viewBox="0 0 41 35" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">
          <path fill-rule="evenodd" d="M12 2h2v1h2v2h2v2h10V5h2V3h2V1h2v9h1v7h-1v3h-3v2h-2v2h2v7h2v2H10v-1H7v-2H5v-2H3v-6h1v-3h3v7h1v2h3v-4h2v-3h2v-1h-2v-2h-2v-6h1zM18 11h3v4h-3zm11-1h3v4h-3zm-5 5h2v1h-2zm-6 13h1v5h-1zm7 0h1v5h-1z"/>
          <path d="M7 15h6v1H7zm26-1h6v1h-6zM0 32h5v1H0zm35 0h6v1h-6zM6 34h2v1H6z"/>
        </svg>
        Ошибка {code}
      </div>
      <h1>{heading}</h1>
      <p>{message}</p>
      <ul>
        <li><a href="/">Вернуться на главную</a></li>
        <li>Заглянуть в <a href="/guides.html">гайды</a> или <a href="/design.html">раздел о дизайне</a></li>
        <li>Отложить телефон и посидеть на траве</li>
      </ul>
    </main>
  </div>
  <footer class="site-footer" data-layout="footer"></footer>
</body>
</html>
"""


if __name__ == "__main__":
    for status, content in MESSAGES.items():
        (ROOT / f"{status}.html").write_text(render(status, *content), encoding="utf-8", newline="\n")
