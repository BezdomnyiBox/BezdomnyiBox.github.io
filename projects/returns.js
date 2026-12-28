(() => {
  const parts = { 'OF-14': 'Масляный фильтр', 'SP-07': 'Свеча зажигания', 'BP-32': 'Комплект колодок' };
  const expected = { 'OF-14': 2, 'SP-07': 1 };
  const parcels = {
    '184': ['OF-14', 'SP-07', 'BP-32'],
    '185': ['OF-14', 'SP-07', 'OF-14'],
    '186': ['OF-14']
  };
  const byId = id => document.getElementById(id);
  const parcel = byId('parcel');
  const create = byId('create');
  const receipt = byId('receipt');
  const download = byId('download');
  // Один индекс — одна физическая этикетка, даже если артикулы совпадают.
  const scans = new Set();

  function reconcile() {
    const actual = {};
    for (const index of scans) {
      const sku = parcels[parcel.value][index];
      actual[sku] = (actual[sku] || 0) + 1;
    }
    const skus = new Set([...Object.keys(expected), ...Object.keys(actual)]);
    return [...skus].map(sku => {
      const planned = expected[sku] || 0;
      const received = actual[sku] || 0;
      return { sku, planned, received, delta: received - planned };
    });
  }

  function verdict(delta, complete) {
    if (delta > 0) return 'Лишнее · ' + delta;
    if (delta === 0) return 'Совпало';
    return complete ? 'Недостача · ' + (-delta) : 'Ожидается';
  }

  function refresh() {
    if (download.hasAttribute('href')) {
      URL.revokeObjectURL(download.href);
      download.removeAttribute('href');
    }
    receipt.hidden = true;
    const total = parcels[parcel.value].length;
    const complete = scans.size === total;
    byId('scanned').max = total;
    byId('scanned').value = scans.size;
    byId('count').textContent = 'Проверено ' + scans.size + ' из ' + total;
    const lines = reconcile();
    const missing = lines.reduce((n, item) => n + Math.max(0, -item.delta), 0);
    const extra = lines.reduce((n, item) => n + Math.max(0, item.delta), 0);
    byId('checklist').replaceChildren(...lines.map(({ sku, planned, received, delta }) => {
      const item = document.createElement('li');
      const name = document.createElement('div');
      name.textContent = parts[sku];
      const count = document.createElement('small');
      count.textContent = sku + ' · ' + (planned ? received + ' из ' + planned + ' шт.' : 'Вне заявки');
      name.append(count);
      const status = document.createElement('span');
      status.textContent = verdict(delta, complete);
      if (delta === 0) status.className = 'match';
      else if (complete || delta > 0) status.className = 'mismatch';
      item.append(name, status);
      return item;
    }));

    create.disabled = !complete;
    byId('outcome').textContent = !complete ? 'Осталось проверить — ' + (total - scans.size)
      : missing + extra ? 'Есть расхождения' : 'Всё совпало';
    byId('hint').textContent = !complete ? 'Для акта проверьте все этикетки. Повторное нажатие отменяет скан.'
      : missing + extra ? 'Не хватает — ' + missing + ' шт. Лишних — ' + extra + ' шт.'
      : 'Получены все детали из заявки. Можно оформить акт приёмки.';
  }

  function loadParcel() {
    scans.clear();
    const buttons = parcels[parcel.value].map((sku, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'label-scan';
      button.setAttribute('aria-pressed', 'false');
      const label = parcel.value + '-0' + (index + 1);
      const barcode = document.createElement('img');
      barcode.alt = '';
      barcode.src = '../art/barcode.svg';
      const id = document.createElement('span');
      id.textContent = label;
      const action = document.createElement('strong');
      action.textContent = 'Сканировать';
      button.append(barcode, id, action);
      button.addEventListener('click', () => {
        if (scans.has(index)) scans.delete(index);
        else scans.add(index);
        const scanned = scans.has(index);
        button.setAttribute('aria-pressed', String(scanned));
        action.textContent = scanned ? '✓ ' + sku : 'Сканировать';
        refresh();
      });
      return button;
    });
    byId('labels').replaceChildren(...buttons);
    refresh();
  }

  create.addEventListener('click', () => {
    if (create.disabled) return;
    const lines = reconcile();
    const title = (lines.some(row => row.delta) ? 'Акт расхождений' : 'Акт приёмки') + ' · ВЗ-' + parcel.value;
    const report = lines.map(({ sku, planned, received, delta }) =>
      parts[sku] + ' (' + sku + ')\nПо заявке — ' + planned + ', получено — ' + received + '. ' + verdict(delta, true)
    ).join('\n\n') + '\n\nУчебный образец. Все данные вымышлены.';
    byId('report-title').textContent = title;
    byId('report').textContent = report;
    const file = new Blob(['\uFEFF', title, '\n\n', report], { type: 'text/plain;charset=utf-8' });
    download.href = URL.createObjectURL(file);
    download.download = 'act-' + parcel.value + '.txt';
    create.disabled = true;
    receipt.hidden = false;
    byId('report-title').focus();
  });
  parcel.addEventListener('change', loadParcel);
  byId('reset').addEventListener('click', () => {
    parcel.value = '184';
    loadParcel();
  });
  loadParcel();
})();
