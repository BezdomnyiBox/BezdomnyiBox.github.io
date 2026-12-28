(() => {
  const cases = window.labCases;
  const $ = sel => document.querySelector(sel);
  const views = document.querySelectorAll('[data-view]');
  const steps = document.querySelectorAll('.steps button');
  const dialog = $('dialog');
  const fix = $('#fix');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const number = i => String(i + 1).padStart(2, '0');
  let current, option, timer, phase, result;
  let view = 'buyer';

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  const links = cases.map((item, index) => {
    const link = document.createElement('a');
    link.href = '#' + item.id;
    link.append(element('small', number(index)), element('span', item.title), element('small', item.tech));
    link.addEventListener('click', () => dialog.close());
    $('#directory').append(link);
    return link;
  });
  $('#browse').onclick = () => {
    dialog.showModal();
    $('#directory [aria-current]').scrollIntoView({block: 'nearest'});
  };
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
  });

  function selectCase() {
    const index = Math.max(0, cases.findIndex(item => '#' + item.id === location.hash));
    current = cases[index];
    const next = '#' + cases[(index + 1) % cases.length].id;
    $('#position').textContent = number(index) + ' / ' + cases.length;
    $('#previous').href = '#' + cases[(index + cases.length - 1) % cases.length].id;
    $('#next').href = $('#continue').href = next;
    $('#continue').textContent = index === cases.length - 1 ? 'К первому эксперименту →' : 'Следующий эксперимент →';
    $('#tech-label').textContent = current.tech;
    $('#case-name').textContent = current.title;
    $('#intro').textContent = current.intro;
    $('#parameter-name').textContent = current.label;
    $('.fix span').textContent = current.fix;
    $('#guide').href = current.guide[0];
    $('#guide').textContent = 'Гайд · ' + current.guide[1] + ' →';
    links.forEach((link, i) => {
      if (i === index) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    reset();
  }

  function reset() {
    fix.checked = false;
    option = current.values.indexOf(current.initial);
    configure();
  }

  function configure() {
    clearTimeout(timer);
    result = null;
    const n = current.values[option];
    const digits = current.id === 'shipping' ? 2 : 0;
    $('#value').textContent = n.toLocaleString('ru-RU', {minimumFractionDigits: digits}) + (current.unit ? ' ' + current.unit : '');
    $('#less').disabled = option === 0;
    $('#more').disabled = option === current.values.length - 1;
    showStep(0);
  }

  function report() {
    const panel = $('#report');
    panel.replaceChildren();
    panel.dataset.view = view;
    views.forEach(button => button.setAttribute('aria-pressed', button.dataset.view === view));
    const done = phase === 3;
    const before = current.run(current.values[option], false);
    if (view === 'dev') {
      panel.append(element('p', current.why));
      const snippets = element('div', '');
      snippets.className = 'snippets';
      current.code.forEach((code, index) => {
        const card = element('div', '');
        const pre = element('pre', '');
        pre.append(element('code', code));
        card.append(element('h3', index ? 'С исправлением' : 'Исходная логика'), pre);
        snippets.append(card);
      });
      panel.append(snippets, element('small', 'Упрощённые фрагменты кода показывают ключевое условие. В браузере выполняется модель на JavaScript.'));
    } else if (view === 'business') {
      const row = element('dl', '');
      before.metrics.forEach(([label, oldValue], i) => {
        const group = element('div', '');
        const value = element('dd', done ? result.metrics[i][1] : '—');
        if (done && fix.checked) {
          value.prepend(element('span', oldValue + ' → '));
        }
        group.append(element('dt', label), value);
        row.append(group);
      });
      const hint = fix.checked ? 'Слева исходный результат, справа результат с исправлением.' : 'Включите исправление и повторите запуск, чтобы сравнить показатели.';
      panel.append(row, element('p', done ? hint : 'Запустите эксперимент, чтобы рассчитать показатели.'));
    } else if (!done) {
      panel.append(element('p', phase ? 'Идёт эксперимент. На последнем шаге появится результат для покупателя.' :
        'Запустите эксперимент, чтобы увидеть результат для покупателя. Затем измените условия и повторите запуск.'));
    } else {
      if (fix.checked && before.message !== result.message) {
        panel.append(element('h3', 'До исправления'), element('p', before.message));
      }
      panel.append(element('h3', fix.checked ? 'С исправлением' : 'Что видит покупатель'), element('p', result.message));
    }
  }

  function showStep(step) {
    phase = step;
    const running = step > 0 && step < 3;
    const done = step === 3;
    const failed = done && result.failed;
    const preview = result || current.run(current.values[option], fix.checked);
    const count = preview.count ?? 1;
    window.drawLab($('#island'), current.scene, step, count, failed, motion.matches ? 0 : step / 3);
    $('.stage').dataset.state = done ? (failed ? 'error' : 'ok') : (running ? 'running' : 'ready');
    $('.steps').hidden = !step;
    steps.forEach((button, i) => button.setAttribute('aria-pressed', step === i + 1));
    $('#badge').textContent = done ? result.badge : running ? 'Шаг ' + step + ' из 3' : '';
    $('#timeline').textContent = step ? result.steps[step - 1] : '';
    $('#run span').textContent = running ? 'К результату' : failed ? 'Исправить и повторить' : done ? 'Повторить' : 'Запустить эксперимент';
    if (done && !failed && fix.checked) {
      const mark = links[cases.indexOf(current)].firstChild;
      mark.textContent = "✓";
      mark.setAttribute('aria-label', 'Исправлено');
    }
    report();
  }

  function advance(step) {
    showStep(step);
    if (step < 3) timer = setTimeout(() => advance(step + 1), 1500);
  }
  $('#run').onclick = () => {
    clearTimeout(timer);
    if (phase === 1 || phase === 2) return showStep(3);
    if (phase === 3 && result.failed) fix.checked = true;
    result = current.run(current.values[option], fix.checked);
    advance(motion.matches ? 3 : 1);
    if (matchMedia('(max-width: 780px)').matches) {
      $('.telemetry').scrollIntoView({block: 'nearest', behavior: 'instant'});
    }
  };
  steps.forEach((button, i) => button.onclick = () => {
    clearTimeout(timer);
    showStep(i + 1);
  });
  views.forEach(button => button.onclick = () => {
    view = button.dataset.view;
    report();
  });
  $('#less').onclick = () => { option--; configure(); };
  $('#more').onclick = () => { option++; configure(); };
  fix.onchange = configure;
  $('#reset').onclick = reset;
  addEventListener('hashchange', () => {
    if (dialog.open) dialog.close();
    selectCase();
    window.scrollTo({top: 0, behavior: 'instant'});
    $('#case-name').focus({preventScroll: true});
  });
  selectCase();
})();
