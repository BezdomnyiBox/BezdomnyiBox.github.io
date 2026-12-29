// События учебного заказа. Значения цены и наличия берём из того же каталога,
// что и диалог. При перемотке не выполняем шаги повторно с внешними эффектами.
function buildOrderRoute(screen, scenario, declined = false) {
  const format = sum => sum.toLocaleString('ru-RU', {useGrouping: 'always'}) + ' ₽';
  const screens = Object.values(partsDemo.screens);
  const fromChat = screen.quote;
  const sample = screens.find(s => s.stage === 'ready' && !s.quote.addon &&
    (!screen.body || screen.body === 'unknown' || s.body === screen.body));
  const quote = fromChat || sample?.quote;
  const cancelled = scenario === 'order' && screen.stage === 'cancelled';
  const manual = scenario === 'manual' || (cancelled && !fromChat);
  const body = manual ? screen.body : quote.item.body;
  const vehicle = body && body !== 'unknown' ? partsDemo.bodies[body] : 'Кузов не уточнён';
  const items = manual ? [] : [quote.item, quote.addon].filter(Boolean);
  const skus = items.map(i => i.sku).join(' + ');
  const total = manual ? null : items.reduce((sum, item) => sum + item.price, 0);
  const title = manual ? 'Вопрос продавцу' : skus + ' · ' + format(total);
  const selected = manual ? screen.stage === 'manual' || (screen.stage === 'confirm' && !fromChat) : fromChat;
  const source = cancelled || (selected && screen.stage !== 'cancelled') ? 'Из диалога' : 'Пример';
  const context = `${source} · ${vehicle} · ${title}`;
  const events = [];
  let previous = 'web';
  function record(hops, name, description, data, status = 'step') {
    const path = [previous, ...hops];
    previous = path.at(-1);
    events.push({path, name, description, data, status});
  }

  record(['api'], 'Магазин получил запрос',
    'Покупатель ищет передние щётки для Toyota Corolla 2019 года. Сервер проверяет формат запроса и передаёт текст помощнику.',
    {make: 'Toyota', model: 'Corolla', year: 2019, body: body || 'unknown'});
  record(['graph'], 'Диалог продолжается',
    'LangGraph находит текущий шаг беседы. Он решает, нужно ли уточнить кузов, подобрать товар или позвать продавца.',
    {thread: 'demo-42', step: 'understand_request'});
  record(['llm'], 'Модель выделила параметры',
    'Языковая модель извлекла из сообщения марку, модель и категорию товара. У неё нет доступа к ценам и оформлению заказа.',
    {make: 'Toyota', model: 'Corolla', category: 'front_wipers'});

  if (manual) {
    record(['graph', 'api', 'web'], 'Нужна помощь продавца',
      'Вместо автоматического подбора помощник предлагает передать вопрос специалисту. Цены и бронь не нужны.',
      {action: 'ask_specialist', sku: null, total: null}, 'confirm');
  } else {
    record(['graph', 'cache'], 'Найдены подходящие артикулы',
      `Ключ поиска учитывает год и кузов. Redis возвращает список подходящих щёток. Покупатель выбрал ${quote.item.sku}.`,
      {cache: 'hit', key: 'wipers:corolla:2019:' + body, selected: quote.item.sku});
    record(['graph', 'api', 'db'], 'Сервер сверил цену и остаток',
      `По данным PostgreSQL, на складе ${quote.item.stock} шт. ${quote.addon ? 'С омывателем к оплате' : 'К оплате'} ${format(total)}.`,
      {lines: items.map(i => ({sku: i.sku, rub: i.price})), totalRub: total, available: quote.item.stock});
    record(['api', 'web'], 'Покупатель проверяет заявку',
      `${skus} · ${format(total)}. Самовывоз — ${quote.item.pickup.toLowerCase()}. До подтверждения магазин не резервирует товар.`,
      {action: 'review', totalRub: total, confirmed: false}, 'confirm');
  }

  if (declined || cancelled) {
    if (cancelled) events.at(-1).status = 'step';
    record([], 'Покупатель отказался',
      'Сценарий остановлен. Заявка не создана, остатки прежние, продавцу ничего не отправлено.',
      {confirmed: false, orders: 0, crmCards: 0}, 'cancelled');
    return {events, context};
  }

  // Второй покупатель успевает выкупить остаток, пока первый читает условия.
  const available = manual ? null : scenario === 'sold' ? 0 : quote.item.stock;
  if (!manual && available < 1) {
    record(['api', 'db'], 'Последний комплект уже забрали',
      'После подтверждения сервер снова проверил остаток. Условное списание не изменило ни одной строки. Транзакция отменена.',
      {sku: quote.item.sku, available: 0, rowsUpdated: 0, outbox: 0});
    record(['api', 'web'], 'Магазин предлагает другой вариант',
      'Заказ не создан. Товар не зарезервирован, событие не ушло в очередь. Вернитесь в диалог, чтобы выбрать другой комплект.',
      {http: 409, reason: 'out_of_stock', orders: 0, crmCards: 0}, 'stopped');
    return {events, context};
  }

  const id = manual ? 'question-42' : 'order-42';
  const event = manual ? 'assistance.requested' : 'order.created';
  record(['api', 'db'], manual ? 'Вопрос сохранён' : 'Заказ и резерв сохранены',
    manual ? 'Сервер записал вопрос и событие для продавца в одной транзакции. Остатки товаров не изменились.' :
    `Сервер проверил условия и сохранил резерв, заказ и событие в одной транзакции. Остаток ${quote.item.sku} — ${available - 1} шт.`,
    {confirmed: true, id, type: event, skus: items.map(i => i.sku), totalRub: total, outbox: 1});
  record(['queue'], 'Событие в очереди',
    'Фоновый процесс читает таблицу исходящих событий в PostgreSQL и публикует сообщение в RabbitMQ. Продавец сможет получить его, даже если CRM временно недоступна.',
    {eventId: id, type: event, published: true});

  // Стабильный идентификатор события служит ключом для записи в макет CRM.
  const cards = new Map();
  function deliver() {
    const duplicate = cards.has(id);
    if (!duplicate) cards.set(id, {id, total});
    return {eventId: id, duplicate, crmCards: cards.size};
  }
  if (scenario === 'repeat') {
    record(['crm'], 'Карточка создана, связь оборвалась',
      'Обработчик записал заказ в CRM, но не успел подтвердить обработку сообщения. Для брокера доставка ещё не завершена.',
      {...deliver(), ack: false});
    record(['queue'], 'RabbitMQ повторяет доставку',
      'После разрыва соединения брокер вернул неподтверждённое сообщение в очередь. Идентификатор события остался тем же.',
      {eventId: id, redelivered: true});
  }
  const receipt = deliver();
  const outcome = receipt.duplicate ? 'Повтор без дубля' : manual ? 'Вопрос у продавца' : 'Заказ у продавца';
  const explanation = receipt.duplicate ?
    'CRM нашла заказ по идентификатору. Сообщение пришло дважды, но у продавца одна карточка, а на складе один резерв.' :
    manual ? 'Продавец получил один вопрос по подбору. Заказ и резерв не создавались.' :
    `Продавец получил одну заявку на ${format(total)}. Обработчик подтвердил сообщение только после записи в CRM.`;
  record(['crm'], outcome, explanation, {...receipt, totalRub: total, ack: true}, 'done');
  return {events, context};
}
