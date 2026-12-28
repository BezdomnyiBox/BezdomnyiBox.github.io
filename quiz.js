// Без JavaScript правильный ответ и разбор можно раскрыть под каждым вопросом.
document.querySelectorAll('form.quiz').forEach(form => {
  const groups = [...form.querySelectorAll('fieldset')];
  const score = form.querySelector('.quiz-score');
  const submit = form.querySelector('[type=submit]');

  function clear(group) {
    delete group.dataset.result;
    group.querySelector('.feedback').hidden = true;
  }
  groups.forEach(group => {
    clear(group);
    group.addEventListener('change', () => {
      clear(group);
      score.textContent = '';
    });
  });
  form.querySelector('.quiz-actions').hidden = false;

  form.addEventListener('submit', event => {
    event.preventDefault();
    let correct = 0;
    for (const group of groups) {
      const choice = group.querySelector(':checked');
      const ok = choice.value === group.dataset.answer;
      if (ok) correct++;
      group.dataset.result = ok ? 'right' : 'wrong';
      const feedback = group.querySelector('.feedback');
      feedback.querySelector('summary').textContent = ok ? 'Верно' : 'Ошибка. Разберите ответ';
      feedback.hidden = false;
      feedback.open = true;
    }
    score.textContent = `Правильных ответов ${correct} из ${groups.length}. ` +
      (correct === groups.length ? 'Все задачи решены.' : 'Можно изменить выбор и проверить ещё раз.');
    submit.textContent = 'Проверить ещё раз';
    score.focus();
  });

  form.addEventListener('reset', () => {
    groups.forEach(clear);
    score.textContent = '';
    submit.textContent = 'Проверить ответы';
    form.querySelector('input').focus();
  });
});
