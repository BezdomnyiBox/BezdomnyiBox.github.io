// Внешний скрипт запрашиваем только после отдельного согласия на аналитику.
(() => {
  const counter = 114154700;
  const base = document.currentScript.dataset.base;
  const production = location.origin === 'https://bezdomnyibox.github.io';
  const canonical = document.querySelector('link[rel="canonical"]');
  const measurable = production && canonical && !document.body.hasAttribute('data-private');
  const key = 'portfolio.analytics';
  // При изменении целей или условий обработки запросить решение заново.
  const version = 1;
  const lifetime = 180 * 24 * 60 * 60 * 1000;
  let started = false;
  let expiryTimer;
  let lastFocus;

  function read() {
    try {
      const record = JSON.parse(localStorage.getItem(key));
      const age = Date.now() - record.at;
      if (record.version === version && Number.isSafeInteger(record.at) &&
          age >= 0 && age < lifetime && typeof record.allowed === 'boolean') return record;
    } catch { /* Нет сохранённого выбора или хранилище недоступно. */ }
    return null;
  }

  function start() {
    if (!measurable || started || !read()?.allowed) return;
    started = true;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    const script = document.createElement('script');
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://mc.yandex.ru/metrika/tag.js?id=' + counter;
    script.onload = () => {
      if (!read()?.allowed || typeof window.ym !== 'function') return;
      // Отправляем канонический URL без параметров и якоря. Совпадающий источник Метрика отбрасывает.
      window.ym(counter, 'init', {
        url: canonical.href, referrer: canonical.href,
        webvisor: false, clickmap: false, trackLinks: false,
        trackHash: false, accurateTrackBounce: false, disableYtm: true
      });
    };
    document.head.appendChild(script);
  }

  function clearIdentifiers() {
    // Только ключи и cookie Метрики на текущем хосте.
    for (const name of Object.keys(localStorage)) {
      if (/^_ym_/.test(name)) localStorage.removeItem(name);
    }
    for (const pair of document.cookie.split(';')) {
      const name = pair.trim().split('=')[0];
      if (!/^_ym_[a-z0-9_]+$/i.test(name)) continue;
      const expire = name + '=; Max-Age=0; Path=/; SameSite=Lax';
      document.cookie = expire;
      document.cookie = expire + '; Domain=' + location.hostname;
    }
  }

  const panel = document.createElement('aside');
  panel.className = 'analytics-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Настройки аналитики');
  panel.innerHTML = `
    <div>
      <strong>Разрешить Яндекс Метрику?</strong>
      <p>С вашего согласия я буду считать посещения страниц. Яндекс получит IP-адрес,
      сведения о браузере и устройстве и сможет использовать cookie.
      <a href="${base}consent.html" target="_blank" rel="noopener">Текст согласия</a> ·
      <a href="${base}privacy.html" target="_blank" rel="noopener">Политика</a></p>
      <p class="analytics-status" role="status"></p>
    </div>
    <div class="analytics-actions">
      <button type="button" class="pill" data-deny>Отказаться</button>
      <button type="button" class="pill" data-allow>Согласен</button>
    </div>`;
  document.body.appendChild(panel);
  const deny = panel.querySelector('[data-deny]');
  const allow = panel.querySelector('[data-allow]');
  const status = panel.querySelector('.analytics-status');

  function show() {
    const choice = read();
    deny.textContent = choice?.allowed ? 'Отозвать согласие' : 'Отказаться';
    allow.textContent = choice?.allowed ? 'Оставить включённой' : 'Согласен';
    status.textContent = choice ? (choice.allowed ? 'Вы разрешили аналитику.' : 'Аналитика отключена.') : '';
    panel.hidden = false;
  }

  function hide() {
    panel.hidden = true;
    lastFocus?.focus({ preventScroll: true });
    lastFocus = null;
  }

  function sync() {
    clearTimeout(expiryTimer);
    const choice = read();
    if (!choice?.allowed && started) {
      // Удаляем загруженный сторонний код вместе с документом, в том числе в других вкладках.
      if (typeof window.ym === 'function') window.ym(counter, 'destruct');
      try { clearIdentifiers(); } catch { /* Браузер блокирует cookie. */ }
      location.reload();
      return;
    }
    if (choice) {
      hide();
      // Браузеры ограничивают максимальную длительность setTimeout.
      expiryTimer = setTimeout(sync, Math.min(choice.at + lifetime - Date.now(), 2147483647));
      if (choice.allowed) start();
    } else if (measurable) show();
  }

  function choose(allowed) {
    if (allowed && read()?.allowed) return hide();
    try {
      localStorage.setItem(key, JSON.stringify({ version, allowed, at: Date.now() }));
    } catch {
      if (!allowed) {
        try { localStorage.removeItem(key); } catch { /* Проверяем через read(). */ }
      }
    }
    if (!allowed) {
      try { clearIdentifiers(); } catch { /* Браузер блокирует cookie. */ }
    }
    if (read()?.allowed === allowed) return sync();
    if (started && !allowed) {
      if (!read()?.allowed) return sync();
      if (typeof window.ym === 'function') window.ym(counter, 'destruct');
      status.textContent = 'Не удалось сохранить отказ. Удалите данные сайта в настройках браузера.';
    } else if (!allowed) hide();
    else status.textContent = 'Браузер не разрешил сохранить выбор. Аналитика отключена.';
  }

  document.querySelectorAll('.analytics-settings').forEach(button => {
    button.hidden = false;
    button.addEventListener('click', () => {
      lastFocus = button;
      show();
      deny.focus();
    });
  });
  deny.addEventListener('click', () => choose(false));
  allow.addEventListener('click', () => choose(true));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !panel.hidden) hide();
  });
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) sync();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) sync(); });
  sync();
})();
