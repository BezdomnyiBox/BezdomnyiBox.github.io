// На странице один диалог. При закрытии останавливаем показ и возвращаемся к тексту.
(() => {
  const triggers = [...document.querySelectorAll('.sim-open')];
  if (!triggers.length) return;
  const items = new Map(window.simulations.map(item => ['sim-' + item.id, item]));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const icons = {
    database: 'icons/database', graph: 'icons/graph', mail: 'icons/mail',
    robot: 'adviser', parcel: 'parcel'
  };
  const dialog = document.createElement('dialog');
  dialog.className = 'sim-window';
  dialog.setAttribute('aria-labelledby', 'sim-name');
  dialog.innerHTML = `
    <header class="sim-head">
      <div><small></small><h2 id="sim-name"></h2></div>
      <form method="dialog"><button aria-label="Закрыть симуляцию" autofocus>×</button></form>
    </header>
    <div class="sim-switch" role="group" aria-label="Режим">
      <button data-panel="model">Схема</button>
      <button data-panel="code">Разбор и код</button>
      <button data-panel="task">Задача</button>
    </div>
    <div data-content="model">
      <p class="sim-intro"></p>
      <div class="sim-stage">
        <div class="sim-flow" role="group" aria-label="Выберите шаг"></div>
        <div class="sim-readout" role="status" aria-atomic="true">
          <strong></strong><p></p>
        </div>
      </div>
      <div class="sim-controls">
        <div class="sim-parameter">
          <span></span>
          <div class="sim-range">
            <button data-action="less" aria-label="Уменьшить">−</button>
            <output></output>
            <button data-action="more" aria-label="Увеличить">+</button>
          </div>
        </div>
        <label class="sim-fix"><input type="checkbox"><span></span></label>
        <div class="sim-actions">
          <button data-action="run" class="pill"></button>
          <button data-action="reset">Сначала</button>
        </div>
      </div>
      <details class="sim-result" hidden>
        <summary>Показатели и вывод</summary>
        <dl></dl><p></p>
      </details>
    </div>
    <div data-content="code" hidden>
      <p></p>
      <h3>Исходный вариант</h3><pre><code></code></pre>
      <h3>С исправлением</h3><pre><code></code></pre>
      <small>Фрагменты упрощены. В браузере выполняется учебная модель на JavaScript.</small>
    </div>
    <div data-content="task" hidden>
      <p></p>
      <div class="sim-answers" role="group" aria-label="Варианты ответа"></div>
      <p class="sim-feedback" role="status"></p>
      <button class="pill" data-action="verify" hidden>Проверить на схеме</button>
    </div>`;
  document.body.append(dialog);
  const $ = sel => dialog.querySelector(sel);
  const all = sel => dialog.querySelectorAll(sel);
  const run = $('[data-action=run]');
  const fix = $('.sim-fix input');
  const flow = $('.sim-flow');
  const answers = new Map();
  let current, option, timer, phase, result, baseline, previousHash, source;
  const value = () => current.values[option];
  let checkingTask = false;

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  for (const button of triggers) {
    const item = items.get(button.id);
    const canvas = element('canvas');
    canvas.width = 256;
    canvas.height = 165;
    canvas.setAttribute('aria-hidden', 'true');
    const caption = element('span');
    caption.append(element('small', 'Симуляция · ' + item.tech), element('strong', item.title));
    const play = element('span');
    play.className = 'sim-play';
    play.setAttribute('aria-hidden', 'true');
    button.append(canvas, caption, play);
    window.drawLab(canvas, item.scene, 0, item.run(item.initial, false).count ?? 1, false);
    button.hidden = false;
    button.onclick = () => open(button, button);
  }

  // Быстрый доступ из обложки урока, в том числе когда в нём несколько примеров.
  const facts = document.querySelector('.hero-facts');
  if (triggers.length === 1) {
    const link = element('button', 'Симуляция');
    link.className = 'sim-jump';
    link.setAttribute('aria-haspopup', 'dialog');
    link.onclick = () => open(triggers[0], link);
    facts.append(link);
  } else {
    const menu = element('select');
    menu.className = 'sim-jump';
    menu.setAttribute('aria-label', 'Открыть симуляцию');
    menu.add(new Option('Симуляции · ' + triggers.length, ''));
    triggers.forEach(b => menu.add(new Option(items.get(b.id).title, b.id)));
    menu.onchange = () => {
      const button = document.getElementById(menu.value);
      menu.selectedIndex = 0;
      if (button) open(button, menu);
    };
    facts.append(menu);
  }

  function open(button, origin) {
    if (!dialog.open) {
      source = origin;
      previousHash = items.has(location.hash.slice(1)) ? '' : location.hash;
    }
    const hash = '#' + button.id;
    if (location.hash !== hash) history.replaceState(history.state, '', hash);
    current = items.get(button.id);
    $('.sim-result').open = matchMedia('(min-width: 681px) and (min-height: 780px)').matches;
    $('#sim-name').textContent = current.title;
    $('.sim-head small').textContent = current.tech;
    $('.sim-intro').textContent = current.intro;
    $('.sim-parameter span').textContent = current.label;
    $('.sim-fix span').textContent = current.fix;
    $('[data-content=code] p').textContent = current.why;
    all('pre code').forEach((el, i) => { el.textContent = current.code[i]; });
    $('[data-content=task] p').textContent = current.practice.question;
    $('.sim-answers').replaceChildren(...current.practice.choices.map(choice => {
      const button = element('button', choice);
      button.onclick = () => { answers.set(current.id, choice); grade(); };
      return button;
    }));
    grade();
    switchPanel('model');
    reset();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  function openFromHash() {
    const button = triggers.find(b => '#' + b.id === location.hash);
    if (button) {
      button.scrollIntoView({block: 'center', behavior: 'instant'});
      open(button, button);
    } else if (dialog.open) dialog.close();
  }
  dialog.onclose = () => {
    clearTimeout(timer);
    const canvas = document.getElementById('sim-' + current.id).querySelector('canvas');
    window.drawLab(canvas, current.scene, phase, result.count ?? 1, phase === 3 && result.failed, phase / 3);
    if (location.hash === '#sim-' + current.id) {
      history.replaceState(history.state, '', location.pathname + location.search + previousHash);
      source.focus({preventScroll: true});
    }
  };
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });

  function switchPanel(panel) {
    clearTimeout(timer);
    all('[data-panel]').forEach(b => b.setAttribute('aria-pressed', b.dataset.panel === panel));
    all('[data-content]').forEach(div => { div.hidden = div.dataset.content !== panel; });
    dialog.scrollTop = 0;
  }
  all('[data-panel]').forEach(b => { b.onclick = () => switchPanel(b.dataset.panel); });

  function grade() {
    const {n, fixed, metric, hint, solution} = current.practice;
    const selected = answers.get(current.id);
    const correct = String(current.run(n, fixed).metrics[metric][1]) === selected;
    all('.sim-answers button').forEach(b => b.setAttribute('aria-pressed', b.textContent === selected));
    $('.sim-feedback').textContent = !selected ? '' : correct ? 'Верно! ' + solution : 'Попробуйте ещё раз. ' + hint;
    $('.sim-feedback').classList.toggle('correct', correct);
    $('[data-action=verify]').hidden = !selected;
  }

  function reset() {
    option = current.values.indexOf(current.initial);
    fix.checked = false;
    configure();
  }
  function configure() {
    clearTimeout(timer);
    checkingTask = false;
    const n = value();
    const digits = current.id === 'shipping' ? 2 : 0;
    $('output').textContent = n.toLocaleString('ru-RU', {minimumFractionDigits: digits}) + (current.unit ? ' ' + current.unit : '');
    $('[data-action=less]').disabled = option === 0;
    $('[data-action=more]').disabled = option === current.values.length - 1;
    baseline = current.run(n, false);
    result = fix.checked ? current.run(n, true) : baseline;
    const nodes = current.flow(n, fix.checked, result.metrics.map(m => m[1]), result.failed);
    flow.replaceChildren();
    nodes.forEach(([icon, label, state], i) => {
      if (i) {
        const channel = element('span');
        channel.className = 'sim-wire';
        channel.setAttribute('aria-hidden', 'true');
        flow.append(channel);
      }
      const node = element('button');
      node.title = 'Шаг ' + (i + 1);
      const img = element('img');
      img.alt = '';
      img.src = '../art/' + (icons[icon] || 'system/' + icon) + '.svg';
      const text = element('span', state);
      text.hidden = true;
      node.append(img, element('strong', label), text);
      node.onclick = () => {
        clearTimeout(timer);
        show(i + 1);
      };
      flow.append(node);
    });
    show(0);
  }

  function show(step, animate = false) {
    phase = step;
    const done = step === 3;
    const active = step && !done;
    dialog.dataset.phase = step;
    dialog.dataset.outcome = done ? (result.failed ? 'error' : 'success') : 'pending';
    all('.sim-flow button').forEach((node, i) => {
      node.setAttribute('aria-pressed', step === i + 1);
      node.querySelector('span').hidden = i >= step;
      node.classList.toggle('visited', i < step);
    });
    all('.sim-wire').forEach((wire, i) => {
      wire.classList.toggle('sent', step >= i + 2);
      wire.classList.toggle('animate', animate && step === i + 2);
    });
    $('.sim-readout strong').textContent = done ? result.badge : active ? 'Шаг ' + step + ' из 3' : 'Как это работает';
    $('.sim-readout p').textContent = step ? result.steps[step - 1] : 'Запустите схему или выберите шаг для разбора.';
    run.textContent = active ? 'К результату' : done && result.failed ? 'Исправить' : done ? 'Повторить' : 'Запустить';
    $('.sim-result').hidden = !done;
    if (done) {
      $('.sim-result p').textContent = result.message;
      $('.sim-result dl').replaceChildren(...result.metrics.map(([label, amount], i) => {
        const group = element('div');
        if (checkingTask && i === current.practice.metric) group.className = 'sim-target';
        const prior = baseline.metrics[i][1];
        const value = element('dd', amount);
        if (prior !== amount) value.prepend(element('span', prior + ' → '));
        group.append(element('dt', label), value);
        return group;
      }));
    }
  }

  $('.sim-result').addEventListener('click', event => {
    if (event.target.tagName === 'SUMMARY' && !$('.sim-result').open) {
      requestAnimationFrame(() => { dialog.scrollTop = dialog.scrollHeight; });
    }
  });

  function advance(step) {
    show(step, true);
    if (step < 3) timer = setTimeout(() => advance(step + 1), 1750);
  }
  function start() {
    clearTimeout(timer);
    if (motion.matches) show(3);
    else advance(1);
  }
  run.onclick = () => {
    clearTimeout(timer);
    if (phase === 1 || phase === 2) return show(3);
    if (phase === 3 && result.failed) {
      fix.checked = true;
      configure();
    }
    start();
  };
  $('[data-action=verify]').onclick = () => {
    const {n, fixed} = current.practice;
    option = current.values.indexOf(n);
    fix.checked = fixed;
    switchPanel('model');
    configure();
    checkingTask = true;
    $('.sim-result').open = true;
    start();
    run.focus({preventScroll: true});
  };
  $('[data-action=less]').onclick = () => { option--; configure(); };
  $('[data-action=more]').onclick = () => { option++; configure(); };
  $('[data-action=reset]').onclick = reset;
  fix.onchange = configure;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearTimeout(timer);
  });
  addEventListener('hashchange', openFromHash);
  openFromHash();
})();
