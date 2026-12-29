(() => {
  const section = document.getElementById('architecture');
  const $ = selector => section.querySelector(selector);
  const map = $('#system-map');
  const svg = $('#channels');
  const nodes = new Map(Array.from(map.querySelectorAll('button'), b => [b.dataset.node, b]));
  const cases = section.querySelectorAll('[data-case]');
  const dialog = $('#node-info');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const descriptions = {
    web: {
      title: 'React · витрина',
      job: 'Показывает предложения, собирает выбор покупателя и запрашивает подтверждение перед отправкой.',
      why: 'Компонент может показать состояние запроса и заблокировать повторный клик. Сервер получает идентификатор предложения и сам проверяет сумму.',
      language: 'TypeScript · React',
      code: 'async function confirm(offerId: string) {\n  const res = await fetch("/api/orders", {\n    method: "POST",\n    headers: {"Content-Type": "application/json"},\n    body: JSON.stringify({offerId})\n  })\n  if (res.status === 409) return refreshOffers()\n  if (!res.ok) throw new Error("Ошибка заказа")\n  return res.json()\n}',
      guide: ['../guides/react.html#state', 'Состояние интерфейса в React']
    },
    api: {
      title: 'Symfony API',
      job: 'Проверяет доступ к предложению, повторно сверяет состав, цену и наличие. Только сервер магазина решает, можно ли принять заказ.',
      why: 'Сервисы Symfony позволяют использовать одни правила для чата и обычной корзины. Контроллер вернёт код 409, если цена изменилась или товар закончился.',
      language: 'PHP · Symfony',
      code: '$offer = $offers->forBuyer($offerId, $buyer);\ntry {\n    $order = $checkout->confirm($offer);\n} catch (OfferChanged $e) {\n    return $this->json(["refresh" => true], 409);\n}\nreturn $this->json(["id" => $order->id], 201);',
      guide: ['../guides/rest-api.html#symfony', 'Контроллеры Symfony и HTTP']
    },
    graph: {
      title: 'LangGraph · диалог',
      job: 'Хранит шаг беседы и определяет, какой инструмент вызвать дальше. При нехватке данных переводит запрос на специалиста.',
      why: 'Явные переходы можно тестировать. Подтверждение и передача продавцу остаются отдельными шагами, даже если покупатель отвлёкся.',
      language: 'Python · LangGraph',
      code: 'def route(state):\n    known = state.get("body") in ("sedan", "hatch")\n    if known and not state.get("needs_help"):\n        return "lookup"\n    return "ask"\n\ngraph.add_conditional_edges(\n    "extract", route,\n    {"lookup": "find_wipers", "ask": "ask_seller"},\n)',
      guide: ['../ai/langgraph.html#route', 'Маршруты и состояние в LangGraph']
    },
    llm: {
      title: 'LLM · языковая модель',
      job: 'Превращает фразу о дворниках в структурированные параметры. Модель не назначает цены и не подтверждает заказы.',
      why: 'Покупатели называют одну деталь по-разному. Схема ответа ограничивает формат, а сервер проверяет значения по справочнику.',
      language: 'Python · LangChain',
      code: 'class Request(BaseModel):\n    make: str\n    model: str\n    category: str\n    year: int | None = None\n    body: Literal["sedan", "hatch"] | None = None\n\nextract = model.with_structured_output(Request)\nparams = extract.invoke(message)',
      guide: ['../ai/tool-calling.html#results', 'Вызов инструментов и проверка результата']
    },
    cache: {
      title: 'Redis · кеш подбора',
      job: 'Возвращает список подходящих артикулов по параметрам автомобиля. В этом сценарии список уже сохранён.',
      why: 'Повторный поиск одной модификации обходится дешевле. Если ключа нет, сервис читает каталог. Наличие и цена проверяются отдельно при оформлении.',
      language: 'Python · Redis',
      code: 'key = f"wipers:{model}:{year}:{body}"\nraw = redis.get(key)\nif raw is None:\n    raw = json.dumps(catalog.find(model, year, body))\n    redis.setex(key, 300, raw)\nreturn json.loads(raw)',
      guide: ['../guides/symfony-patterns.html#sim-cache', 'Эксперимент с устаревшим кешем']
    },
    db: {
      title: 'PostgreSQL · хранилище',
      job: 'Хранит цены, остатки и заявки. Вместе с заказом сохраняет запись в outbox — таблицу событий, которые нужно отправить.',
      why: 'При конкуренции за последнюю деталь условное обновление защищает остаток. Если хотя бы одной позиции не хватает, приложение откатывает всю транзакцию.',
      language: 'SQL · резерв одной позиции',
      code: 'UPDATE stock SET qty = qty - 1\nWHERE sku = $1 AND qty > 0 AND price = $2\nRETURNING sku, qty;\n-- Нет строки → ROLLBACK всей заявки.\n-- Заказ и событие сохраняем до COMMIT.',
      guide: ['../guides/sql.html#tx', 'Транзакции в SQL']
    },
    queue: {
      title: 'RabbitMQ · очередь',
      job: 'Принимает событие от фонового процесса и передаёт обработчику CRM. Публикацию из outbox подтверждает брокер.',
      why: 'Заказ можно сохранить при недоступности CRM. Если процесс остановится до подтверждения обработки, сообщение может прийти ещё раз.',
      language: 'Python · обработчик сообщения',
      code: 'def consume(channel, method, props, body):\n    event = json.loads(body)\n    crm.upsert(event["eventId"], event)\n    channel.basic_ack(method.delivery_tag)\n\n# У потребителя отключено auto_ack.',
      guide: ['../guides/messenger.html#retry', 'Повторная обработка сообщений']
    },
    crm: {
      title: 'CRM · кабинет продавца',
      job: 'Принимает карточку заявки или вопрос по подбору. Для тех же данных и идентификатора подтверждает уже выполненную запись.',
      why: 'Проверка уникальности в самой базе защищает от дублей даже при одновременной доставке. Продавец связывается с покупателем один раз.',
      language: 'SQL · уникальный идентификатор',
      code: 'CREATE UNIQUE INDEX crm_external_id\nON tickets (external_id);\n\nINSERT INTO tickets (external_id, payload)\nVALUES ($1, $2)\nON CONFLICT (external_id) DO NOTHING;',
      guide: ['../guides/messenger.html#sim-queue', 'Эксперимент с доставкой сообщений']
    }
  };

  for (const [id, button] of nodes) {
    button.addEventListener('click', () => {
      pause();
      const info = descriptions[id];
      $('.node-top img').src = button.querySelector('img').src;
      $('#node-title').textContent = info.title;
      $('#node-job').textContent = info.job;
      $('#node-why').textContent = info.why;
      $('#node-language').textContent = 'Пример кода · ' + info.language;
      $('#node-code').textContent = info.code;
      $('#node-guide').href = info.guide[0];
      $('#node-guide').textContent = info.guide[1] + ' →';
      dialog.showModal();
      dialog.scrollTop = 0;
    });
  }
  dialog.addEventListener('click', e => {
    const r = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
  });

  const edges = [['web', 'api'], ['api', 'graph'], ['graph', 'llm'], ['graph', 'cache'],
    ['api', 'db'], ['db', 'queue'], ['queue', 'crm']];
  let screen, route, scenario, timer, packet;
  let index = -1;
  let playing = false;
  const event = () => route.events[index];
  const last = () => index === route.events.length - 1;
  const waiting = () => event()?.status === 'confirm';

  function svgEl(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.append(node);
    return node;
  }

  // Кнопки остаются обычными элементами DOM. Линии следуют за ними при
  // смене сетки, ширины окна или размера шрифта, включая масштабирование.
  function draw(animate = false) {
    if (!route) return;
    packet?.cancel();
    svg.replaceChildren();
    const points = {};
    const path = event()?.path || [];
    const visited = route.events.slice(0, index + 1).flatMap(item => item.path);
    for (const [id, button] of nodes) {
      points[id] = [button.offsetLeft + button.offsetWidth / 2, button.offsetTop + button.offsetHeight / 2];
      button.classList.toggle('visited', visited.includes(id));
      if (id === path.at(-1)) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
    for (const [a,b] of edges) {
      const [x1, y1] = points[a], [x2, y2] = points[b];
      const used = visited.some((id,i) => (id===a && visited[i+1]===b) || (id===b && visited[i+1]===a));
      svgEl('line', {x1, y1, x2, y2, class: used ? 'used' : ''});
    }
    if (path.length < 2) return;
    svgEl('polyline', {points: path.map(id => points[id].join(',')).join(' '), class: 'hot'});
    const [x,y] = points[path.at(-1)];
    const [u,v] = points[path.at(-2)];
    const target = nodes.get(path.at(-1));
    const horizontal = Math.abs(x-u) > Math.abs(y-v);
    const dx = horizontal ? Math.sign(x-u) : 0;
    const dy = horizontal ? 0 : Math.sign(y-v);
    const endX = x - dx * (target.offsetWidth / 2 + 5);
    const endY = y - dy * (target.offsetHeight / 2 + 5);
    svgEl('path', {d:'M0 0L-8 -5V5Z', class:'arrow',
      transform:`translate(${endX} ${endY}) rotate(${Math.atan2(dy,dx) * 180/Math.PI})`});
    if (animate && !reduced.matches) {
      const dot = svgEl('rect', {width: 10, height: 10, x:-5, y:-5, rx:2, class:'packet'});
      // Место под карточкой пропускаем, чтобы движение было видно даже на узких экранах.
      const frames = [];
      for (let i = 1; i < path.length; i++) {
        const [x1, y1] = points[path[i - 1]], [x2, y2] = points[path[i]];
        const dx = x2 - x1, dy = y2 - y1;
        const axis = Math.abs(dx) > Math.abs(dy) ? 'offsetWidth' : 'offsetHeight';
        const length = Math.hypot(dx, dy);
        const start = (nodes.get(path[i - 1])[axis] / 2 - 4) / length;
        const end = 1 - (nodes.get(path[i])[axis] / 2 - 4) / length;
        for (const t of [start, end]) {
          frames.push({transform: `translate(${x1 + dx*t}px, ${y1 + dy*t}px)`,
            offset: (i - 1 + (t === start ? 0 : 0.9)) / (path.length - 1)});
        }
      }
      frames.at(-1).offset = 1;
      packet = dot.animate(frames, {duration: (path.length - 1) * 520, fill: 'forwards'});
    }
  }
  new ResizeObserver(() => draw()).observe(map);

  function updateButtons() {
    const start = scenario === 'manual' ? 'Передать вопрос' :
      scenario === 'order' && screen.stage === 'cancelled' ? 'Посмотреть отказ' : 'Отправить заказ';
    $('#play-order').textContent = playing ? 'Пауза' : index < 0 ? start : last() ? 'Повторить' :
      waiting() ? 'Подтвердить' : 'Продолжить';
    $('#step-back').disabled = index < 0;
    $('#step-forward').disabled = last() || waiting();
    $('#reset-order').disabled = index < 0;
    $('#skip-order').textContent = waiting() ? 'Отказаться' :
      route.events.slice(index + 1).some(e => e.status === 'confirm') ? 'К подтверждению' : 'К итогу';
    $('#skip-order').disabled = last();
  }

  function log() {
    const entries = route.events.slice(0, index + 1).map((item, i) => {
      const row = document.createElement('li');
      const name = document.createElement('strong');
      const data = document.createElement('code');
      name.textContent = (i + 1) + '. ' + item.name;
      data.textContent = JSON.stringify(item.data);
      row.append(name, data);
      return row;
    });
    $('#order-events').replaceChildren(...entries);
    $('.event-log summary').textContent = 'Журнал событий · ' + entries.length;
    $('.event-log').hidden = !entries.length;
  }

  function show(animate = false) {
    const item = event();
    const preview = {
      order: screen.stage === 'cancelled' ? 'Покажем, где остановилась отменённая заявка.' : 'Проследите, как магазин подбирает товар, проверяет остаток и создаёт одну заявку.',
      sold: 'Пока покупатель проверяет заявку, на складе закончатся щётки. Как магазин остановит заказ?',
      repeat: 'После записи в CRM пропадёт связь. Проверьте, появится ли у продавца вторая карточка.',
      manual: 'Покупатель просит помощи с подбором. Посмотрите, какие этапы можно пропустить.'
    };
    section.dataset.phase = item?.status || 'idle';
    $('#order-source').textContent = route.context;
    $('#step-count').textContent = item ? `Шаг ${index + 1} из ${route.events.length} · ${item.path.map(id => nodes.get(id).querySelector('strong').textContent).join(' → ')}` : 'Симуляция';
    $('#step-name').textContent = item?.name || 'Toyota Corolla, 2019';
    $('#step-description').textContent = item?.description || preview[scenario];
    draw(animate);
    updateButtons();
    log();
  }

  function pause() {
    clearTimeout(timer);
    playing = false;
    packet?.pause();
    updateButtons();
  }
  function select(kind) {
    clearTimeout(timer);
    playing = false;
    scenario = kind;
    for (const b of cases) {
      b.setAttribute('aria-pressed', b.dataset.case === kind);
      if (b.dataset.case === 'order') b.textContent = screen.stage === 'cancelled' ? 'Отказ в диалоге' : 'Обычный заказ';
    }
    index = -1;
    route = buildOrderRoute(screen, scenario);
    $('.event-log').open = false;
    show();
  }
  function go(to, play = false) {
    clearTimeout(timer);
    index = Math.min(Math.max(-1, to), route.events.length - 1);
    playing = play && !waiting() && !last();
    show(true);
    if (index === 0 || waiting()) {
      const panel = $('.map-panel');
      const bounds = panel.getBoundingClientRect();
      if (bounds.top > 0 && bounds.bottom > innerHeight) {
        const tabs = $('.map-cases');
        const fit = bounds.bottom - tabs.getBoundingClientRect().top + 100 <= innerHeight;
        (fit ? tabs : panel).scrollIntoView({block: 'start'});
      }
    }
    if (playing) timer = setTimeout(() => go(index + 1, true), 2700);
  }
  $('#play-order').onclick = () => {
    if (playing) return pause();
    if (last()) select(scenario);
    go(index + 1, true);
  };
  $('#step-back').onclick = () => {
    if (event()?.status === 'cancelled') route = buildOrderRoute(screen, scenario);
    go(index - 1);
  };
  $('#step-forward').onclick = () => go(index + 1);
  $('#reset-order').onclick = () => select(scenario);
  $('#skip-order').onclick = () => {
    if (waiting()) {
      route = buildOrderRoute(screen, scenario, true);
      go(route.events.length - 1);
      return;
    }
    const gate = route.events.findIndex((e,i) => i > index && e.status === 'confirm');
    go(gate >= 0 ? gate : route.events.length - 1);
  };
  for (const b of cases) b.onclick = () => select(b.dataset.case);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) pause();
  });
  document.addEventListener('parts:screen', ({detail}) => {
    section.hidden = false;
    screen = detail;
    const manual = screen.stage === 'manual' || (screen.stage === 'confirm' && !screen.quote);
    select(manual ? 'manual' : 'order');
  });
})();
