(() => {
  const el = id => document.getElementById(id);
  const request = el('buyer').textContent;
  const path = [];
  const screenAt = keys => partsDemo.screens[keys.join('/')];
  const rub = n => new Intl.NumberFormat('ru-RU', { useGrouping: 'always' }).format(n) + ' ₽';
  const status = {
    vehicle: 'Черновик', offer: 'Подбор', extra: 'Выбор товаров', confirm: 'На проверке',
    ready: 'Готова', manual: 'Специалисту', cancelled: 'Отменена'
  };

  function conversation() {
    const texts = [request];
    let step = screenAt([]);
    path.forEach((key, index) => {
      const opt = step.options.find(item => item.key === key);
      texts.push(step.prompt, opt.reply);
      step = screenAt(path.slice(0, index + 1));
    });
    return [...texts, step.prompt];
  }

  function showTicket(step) {
    const rows = [['Машина', 'Toyota Corolla, 2019'], ['Кузов', step.body && step.body !== 'unknown'
      ? partsDemo.bodies[step.body] : 'Уточнить'], ['Запрос', 'Передние щётки']];
    const { quote, stage } = step;
    const manual = step.body === 'unknown' || path.includes('help');
    if (quote) {
      rows.push(['Комплект', quote.item.sku + ' · ' + rub(quote.item.price)]);
      if (quote.addon) rows.push([quote.addon.name, rub(quote.addon.price)]);
      rows.push(['Самовывоз', quote.item.pickup], ['Итого', rub(quote.total)]);
    }
    const actions = {
      vehicle: 'Сначала нужно уточнить кузов машины.',
      offer: 'Варианты отобраны по кузову и наличию.',
      extra: 'Дополнительный товар добавляется только по выбору покупателя.',
      confirm: manual ? 'Ждём согласия на передачу вопроса специалисту.' : 'Покупатель проверяет состав и сумму заявки.',
      ready: 'Продавцу нужно подтвердить остаток и согласовать выдачу.',
      manual: step.body === 'unknown' ? 'Уточнить кузов и проверить совместимость вручную.' : 'Подобрать другие варианты по запросу покупателя.',
      cancelled: 'Покупатель отказался. Заявка не создана.'
    };
    el('status').textContent = status[stage];
    el('next-action').textContent = actions[stage];
    el('ticket').replaceChildren(...rows.map(([key, value]) => {
      const line = document.createElement('div');
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = key;
      dd.textContent = value;
      line.append(dt, dd);
      if (key === 'Итого') line.className = 'total';
      return line;
    }));

    const save = el('save-ticket');
    if (save.hasAttribute('href')) {
      URL.revokeObjectURL(save.href);
      save.removeAttribute('href');
    }
    save.hidden = !['manual', 'ready'].includes(stage);
    if (!save.hidden) {
      const transcript = conversation().map((text, i) => (i % 2 ? 'Менеджер — ' : 'Покупатель — ') + text);
      const content = ['ДЕМО · ' + (manual ? 'Вопрос специалисту' : 'Заявка на самовывоз'),
        ...rows.map(([k, v]) => k + ' — ' + v), '', actions[stage], '', ...transcript,
        '', 'Вымышленные данные. Заказ и бронь не оформлялись.'];
      save.href = URL.createObjectURL(new Blob(['\uFEFF', content.join('\n')], {type:'text/plain;charset=utf-8'}));
      save.download = manual ? 'demo-question.txt' : 'demo-order.txt';
    }
  }

  function render(focus = true) {
    const step = screenAt(path);
    const exchange = conversation();
    el('buyer').textContent = exchange.at(-2);
    el('assistant').textContent = step.prompt;
    el('previous').disabled = path.length === 0;
    el('restart').disabled = path.length === 0;
    showTicket(step);
    document.dispatchEvent(new CustomEvent('parts:screen', {detail: step}));

    const actions = el('choices');
    actions.replaceChildren();
    for (const option of step.options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = option.label;
      if (option.note) {
        const note = document.createElement('small');
        note.textContent = option.note;
        button.append(note);
      }
      button.onclick = () => { path.push(option.key); render(); };
      actions.append(button);
    }
    if (!step.options.length) {
      const restart = document.createElement('button');
      restart.type = 'button';
      restart.textContent = 'Пройти ещё раз';
      restart.onclick = start;
      const trace = document.createElement('a');
      trace.href = '#architecture';
      trace.textContent = step.stage === 'cancelled' ? 'Разобрать отказ ↓' : 'Путь заявки ↓';
      actions.append(trace, restart);
      if (step.stage !== 'cancelled') {
        const view = document.createElement('a');
        view.href = '#discuss';
        view.textContent = 'Хочу такой для магазина ↓';
        actions.prepend(view);
      }
    }
    if (focus) {
      actions.firstElementChild.focus({ preventScroll: true });
      const rect = el('exchange').getBoundingClientRect();
      if (rect.top < 82 || actions.getBoundingClientRect().bottom > innerHeight) {
        el('exchange').scrollIntoView({ block: 'start' });
      }
    }
  }

  function start() {
    path.length = 0;
    render();
  }

  el('restart').onclick = start;
  el('previous').onclick = () => { path.pop(); render(); };
  el('history').onclick = () => {
    el('messages').replaceChildren(...conversation().map((text, i) => {
      const message = document.createElement('p');
      message.className = 'bubble ' + (i % 2 ? 'reply' : 'customer');
      message.textContent = text;
      return message;
    }));
    el('transcript').showModal();
    el('transcript').scrollTop = 0;
  };
  render(false);
})();
