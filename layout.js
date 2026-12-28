// Общие шапка и подвал для всех страниц.
// Подключение: <script src="layout.js" data-base="" data-page="home" defer></script>
//   data-base — путь до корня сайта ("" для корня, "../" для страниц в папках guides/ и design/)
//   data-page — какой пункт меню подсветить: home | lab | guides | design | ai
(function () {
  var script = document.currentScript;
  var base = script.dataset.base || '';
  var page = script.dataset.page || '';

  var LINKS = {
    resume: 'https://vladivostok.hh.ru/resume/4f7e2fceff09cc13af0039ed1f6261486c3437',
    telegram: 'https://t.me/BojooYkt',
    github: 'https://github.com/BezdomnyiBox',
    source: 'https://github.com/BezdomnyiBox/BezdomnyiBox.github.io'
  };

  function current(name) { return page === name ? ' aria-current="page"' : ''; }
  function ext(url, text, cls) {
    return '<a' + (cls ? ' class="' + cls + '"' : '') + ' href="' + url + '" target="_blank" rel="noopener">' + text + '</a>';
  }
  var logo = '<a class="logo" aria-label="Владимир, главная" href="' + (base || './') + '">' +
    '<img src="' + base + 'favicon.svg" alt="">' +
    '<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="22" fill="currentColor"/>' +
    '<path fill="var(--bg)" d="M15 12h4v8h-4zm10 0h4v8h-4zM10 24h4v4h-4zm4 4h4v3h-4zm4 3h8v3h-8zm8-3h4v3h-4zm4-4h4v4h-4z"/></svg></a>';

  var header =
    '<div class="wrap">' + logo +
      '<nav id="navigation" class="site-nav" aria-label="Основная навигация">' +
        '<a href="' + base + 'index.html#projects">Проекты</a>' +
        '<a href="' + base + 'lab.html"' + current('lab') + '>Под капотом</a>' +
        '<a href="' + base + 'index.html#tech">Технологии</a>' +
        '<a href="' + base + 'guides.html"' + current('guides') + '>Гайды</a>' +
        '<a href="' + base + 'design.html"' + current('design') + '>Дизайн</a>' +
        '<a href="' + base + 'ai.html"' + current('ai') + '>AI</a>' +
        '<a href="#contact">Контакты</a>' +
      '</nav>' +
      '<div class="header-actions">' +
        '<button class="theme-toggle" type="button" aria-label="Переключить тему">' +
          '<svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
          '<svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>' +
        '</button>' +
        ext(LINKS.resume, 'Резюме <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 14L14 2M3 2h11v11"/></svg>', 'btn-outline') +
        '<button type="button" class="menu-toggle" aria-label="Меню" aria-expanded="false" aria-controls="navigation">' +
          '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M1 6h22M1 12h22M1 18h22"/></svg>' +
        '</button>' +
      '</div>' +
    '</div>';

  var footer =
    '<div class="wrap">' +
      '<div class="footer-top">' + logo +
        '<div class="footer-social">' +
          ext(LINKS.telegram, 'Telegram', 'pill ghost sm') +
          ext(LINKS.resume, 'HH.ru', 'pill ghost sm') +
          ext(LINKS.github, 'GitHub', 'pill ghost sm') +
        '</div>' +
      '</div>' +
      '<div class="footer-cols">' +
        '<div><p class="footer-h">Технологии</p><ul>' +
          '<li><a href="' + base + 'index.html#tech">PHP</a></li>' +
          '<li><a href="' + base + 'index.html#tech">Symfony</a></li>' +
          '<li><a href="' + base + 'index.html#tech">React</a></li>' +
          '<li><a href="' + base + 'index.html#tech">TypeScript</a></li>' +
        '</ul></div>' +
        '<div><p class="footer-h">Гайды</p><ul>' +
          '<li><a href="' + base + 'guides.html">Все гайды</a></li>' +
          '<li><a href="' + base + 'guides/symfony-patterns.html">Паттерны в Symfony</a></li>' +
          '<li><a href="' + base + 'guides/rest-api.html">HTTP и REST API</a></li>' +
          '<li><a href="' + base + 'guides/sql.html">SQL</a></li>' +
          '<li><a href="' + base + 'guides/react.html">React</a></li>' +
        '</ul></div>' +
        '<div><p class="footer-h">Дизайн</p><ul>' +
          '<li><a href="' + base + 'design.html">Весь раздел</a></li>' +
          '<li><a href="' + base + 'design/showcase.html">Витрина из Pinterest</a></li>' +
          '<li><a href="' + base + 'design/switcher.html">Переключатель стилей</a></li>' +
          '<li><a href="' + base + 'design/styles.html">Галерея стилей</a></li>' +
          '<li><a href="' + base + 'design/palette.html">Генератор палитры</a></li>' +
          '<li><a href="' + base + 'design/fonts.html">Шрифты</a></li>' +
          '<li><a href="' + base + 'design/laws.html">Законы дизайна</a></li>' +
          '<li><a href="' + base + 'design/colors.html">Цвет и палитры</a></li>' +
        '</ul></div>' +
        '<div><p class="footer-h">AI и LLM</p><ul>' +
          '<li><a href="' + base + 'ai.html">Весь раздел</a></li>' +
          '<li><a href="' + base + 'projects/ai-assistant.html">Кейс: AI-ассистент</a></li>' +
          '<li><a href="' + base + 'ai/tool-calling.html">Вызов инструментов</a></li>' +
          '<li><a href="' + base + 'ai/llm-security.html">Безопасность LLM</a></li>' +
          '<li><a href="' + base + 'ai/symfony-ai.html">Symfony AI</a></li>' +
        '</ul></div>' +
        '<div><p class="footer-h">Обо мне</p><ul>' +
          '<li><a href="' + base + 'lab.html">Под капотом</a></li>' +
          '<li><a href="' + base + 'projects/parts-manager.html">ИИ-менеджер</a></li>' +
          '<li><a href="' + base + 'projects/supply.html">Подбор поставщика</a></li>' +
          '<li><a href="' + base + 'projects/returns.html">Приёмка возвратов</a></li>' +
          '<li>' + ext(LINKS.resume, 'Резюме') + '</li>' +
          '<li>' + ext(LINKS.github, 'Репозитории на GitHub') + '</li>' +
          '<li>' + ext(LINKS.source, 'Исходный код сайта') + '</li>' +
        '</ul></div>' +
      '</div>' +
      '<div class="footer-bottom">' +
        '<div class="footer-contact">Владимир<small>Fullstack-разработчик</small></div>' +
        '<div class="footer-legal">' +
          '<a href="' + base + 'privacy.html">Политика обработки персональных данных</a>' +
          '<button type="button" class="analytics-settings" hidden>Настройки аналитики</button>' +
        '</div>' +
      '</div>' +
    '</div>';

  document.querySelector('[data-layout="header"]').innerHTML = header;
  var footerEl = document.querySelector('[data-layout="footer"]');
  footerEl.innerHTML = footer;
  // «Контакты» ведут на блок #contact, а если его на странице нет — на подвал
  if (!document.getElementById('contact')) footerEl.id = 'contact';

  var nav = document.getElementById('navigation');
  var menu = document.querySelector('.menu-toggle');
  function setOpen(open) {
    menu.setAttribute('aria-expanded', open);
    nav.classList.toggle('is-open', open);
  }
  menu.addEventListener('click', function () {
    setOpen(!nav.classList.contains('is-open'));
  });
  document.addEventListener('click', function (e) {
    if (!menu.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      menu.focus();
    }
  });

  // На широких экранах вынесем прогресс в свободное поле. В учебниках
  // уже есть оглавление, его пункты служат указателями текущего раздела.
  const markers = document.querySelector('.margins');
  const contents = document.querySelector('.guide .toc');
  const start = markers ? document.getElementById('start') : document.querySelector('main.wrap');
  if (start && (markers || contents)) {
    if (!start.id) start.id = 'start';
    const links = Array.from((markers || contents).querySelectorAll('a[href^="#"]'));
    const sections = links.map(link => document.getElementById(link.hash.slice(1)));
    const launch = document.createElement('a');
    launch.href = '#' + start.id;
    launch.title = 'Наверх';
    launch.className = 'launch';
    launch.innerHTML = '<img width="28" height="39" alt="Наверх" src="' + base + 'art/rocket.svg"><span aria-hidden="true"></span>';
    footerEl.before(launch);
    const wide = matchMedia('(min-width: 1280px) and (min-height: 540px)');
    let previous = -1;
    function updateMargins() {
      let active = -1;
      const readingLine = innerHeight * .42;
      if (wide.matches) {
        sections.forEach((section, index) => {
          if (section && section.getBoundingClientRect().top <= readingLine) active = index;
        });
      }
      launch.hidden = active < 0;
      if (markers) markers.hidden = launch.hidden;
      if (active !== previous) {
        if (previous >= 0) links[previous].removeAttribute('aria-current');
        if (active >= 0) links[active].setAttribute('aria-current', 'location');
        previous = active;
      }
      if (!launch.hidden) {
        const range = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        launch.style.setProperty('--read', Math.min(100, Math.round(100 * scrollY / range)) + '%');
      }
    }
    addEventListener('scroll', updateMargins, {passive: true});
    addEventListener('resize', updateMargins);
    new ResizeObserver(updateMargins).observe(document.body);
    updateMargins();
  }

  var analytics = document.createElement('script');
  analytics.src = base + 'analytics.js';
  analytics.dataset.base = base;
  document.head.appendChild(analytics);
})();
