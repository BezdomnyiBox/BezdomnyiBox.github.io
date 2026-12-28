(() => {
  // Строка склада: остаток, срок в днях, цена за единицу и доставка в рублях.
  const stock = [
    { name: 'Маяк', filter: [6, 2, 740, 180], pads: [4, 3, 2510, 350], plug: [10, 2, 390, 180] },
    { name: 'Восток', filter: [8, 1, 830, 0], pads: [6, 1, 2780, 0], plug: [8, 1, 420, 0] },
    { name: 'Порт', filter: [2, 1, 650, 90], pads: [2, 2, 2440, 200], plug: [6, 3, 340, 90] },
    { name: 'Трасса', filter: [12, 4, 580, 280], pads: [12, 4, 2350, 420], plug: [12, 5, 310, 280] }
  ];
  const byId = id => document.getElementById(id);
  const query = byId('query');
  const reserve = byId('reserve');
  const rubles = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' });
  const money = n => rubles.format(n) + ' ₽';
  const delivery = n => n + (n === 1 ? ' день' : n < 5 ? ' дня' : ' дней');
  let booked = false;

  function compare(part, quantity, maxDays, timeout) {
    return stock.map(supplier => {
      const { name } = supplier;
      if (timeout && name === 'Маяк') return { name, issue: 'Нет ответа' };
      const [available, days, price, shipping] = supplier[part];
      const issue = available < quantity ? 'Мало товара' : days > maxDays ? 'Не успеет' : '';
      return { name, available, days, price, shipping, issue, total: quantity * price + shipping };
    }).sort((a, b) => Number(!!a.issue) - Number(!!b.issue)
      || (a.total ?? Infinity) - (b.total ?? Infinity) || a.days - b.days);
  }

  function draw() {
    const quantity = Number(byId('qty').value);
    const offers = compare(byId('part').value, quantity, Number(byId('deadline').value), byId('timeout').checked);
    const best = offers.find(offer => !offer.issue);
    const headings = [...document.querySelectorAll('.offers th')].map(th => th.textContent);
    const rows = offers.map(offer => {
      const row = document.createElement('tr');
      row.classList.toggle('winner', offer === best);
      row.classList.toggle('excluded', !!offer.issue);
      const values = offer.available === undefined ? ['—', '—', '—', '—'] :
        [offer.available + ' шт.', delivery(offer.days), money(offer.price), money(offer.shipping)];
      [offer.name, ...values, offer.issue || money(offer.total)].forEach((value, i) => {
        const cell = row.insertCell();
        cell.dataset.title = headings[i];
        cell.textContent = value;
      });
      return row;
    });
    byId('offers').replaceChildren(...rows);
    reserve.hidden = !best;
    reserve.textContent = booked ? 'Снять резерв' : 'Создать резерв';
    query.disabled = booked;
    byId('choice').textContent = best
      ? (booked ? 'Резерв № 1402' : 'Выгоднее всего') + ' · ' + best.name + ' · ' + money(best.total)
      : 'Ни один склад не подходит';
    byId('calculation').textContent = best
      ? quantity + ' × ' + money(best.price) + ' + ' + money(best.shipping) + ' за доставку. Срок — ' + delivery(best.days) + '.'
      : 'Увеличьте срок доставки или уменьшите количество деталей.';
  }

  query.addEventListener('change', draw);
  reserve.addEventListener('click', () => {
    booked = !booked;
    draw();
  });
  byId('reset').addEventListener('click', () => {
    byId('part').value = 'filter';
    byId('qty').value = '4';
    byId('deadline').value = '2';
    byId('timeout').checked = false;
    booked = false;
    draw();
  });
  draw();
})();
