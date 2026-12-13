const byId = id => document.getElementById(id);
const form = byId('form');
const editor = byId('editor');
const confirmation = byId('confirmation');
let habits = [];
let today;
let offset = 0;
let editing;
let busy = false;

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

async function api(path = '', method = 'GET', body) {
  const options = {method};
  if (body) {
    options.headers = {'Content-Type': 'application/json'};
    options.body = JSON.stringify(body);
  }
  const response = await fetch('/api/habits' + path, options);
  if (response.status === 204) return;
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Не удалось выполнить запрос.');
  return data;
}

function showError(error) {
  const target = document.querySelector('dialog[open] .error') || byId('notice');
  target.hidden = false;
  target.textContent = error instanceof TypeError ? 'Нет связи с сервером. Обнови страницу.' : error.message;
}

function shift(day, count) {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

function format(day, options) {
  return new Date(day).toLocaleDateString('ru-RU', {...options, timeZone: 'UTC'});
}

function weekAt(number) {
  const first = 7 * number - (new Date(today).getUTCDay() + 6) % 7;
  return Array.from({length: 7}, (_, i) => shift(today, first + i));
}

function range(days) {
  const first = days[0], last = days[6];
  const start = first.slice(0, 7) === last.slice(0, 7) ? Number(first.slice(-2))
    : format(first, {day: 'numeric', month: 'short'});
  return start + ' – ' + format(last, {day: 'numeric', month: 'long',
    year: today.slice(0, 4) === last.slice(0, 4) ? undefined : 'numeric'});
}

function render() {
  const done = habits.filter(h => h.completions.includes(today)).length;
  byId('dateLabel').textContent = format(today, {weekday: 'long', day: 'numeric', month: 'long'});
  byId('dateLabel').dateTime = today;
  byId('daily').hidden = !habits.length || byId('week').hidden;
  byId('summary').textContent = 'Сегодня выполнено ' + done + ' из ' + habits.length;
  byId('progress').style.setProperty('--done', (done / (habits.length || 1) * 100) + '%');
  const filter = byId('category');
  const selected = filter.value;
  const categories = [...new Set(habits.map(h => h.details.category))].sort();
  filter.replaceChildren(new Option('Все категории', ''));
  byId('categories').replaceChildren();
  for (const name of categories) {
    filter.add(new Option(name, name));
    byId('categories').append(new Option(name, name));
  }
  if (categories.includes(selected)) filter.value = selected;
  drawWeek();
  if (!byId('stats').hidden) drawStats();
}

function habitIcon(name) {
  const shapes = [
    [/чита|книг|глав|учёб|учить|слов/i, 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14'],
    [/вод|пить/i, 'M12 2C10 6 5 10 5 14a7 7 0 0 0 14 0C19 10 14 6 12 2ZM8 14q0 3 3 3'],
    [/прогул|шаг|гуля|ходьб|бег/i, 'M14 4a1.5 1.5 0 1 1 0-.1M5 12l2-4 5-1 4 5h4M12 7l-2 7 5 3 1 5M10 14l-2 5-4 3'],
    [/заряд|тренир|спорт|зал/i, 'M2 10v4m3-7v10M5 12h14m0-5v10m3-7v4'],
    [/сон|спать|сном/i, 'M20 15a9 9 0 0 1-11-12A9.2 9.2 0 1 0 20 15Z'],
    [/дневник|запис|писать/i, 'M4 20l1-5L17 3l4 4L9 19ZM14 6l4 4']
  ];
  const path = shapes.find(([pattern]) => pattern.test(name))?.[1] ||
    'M21 12a9 9 0 1 1-9-9M8 11l4 4L21 5';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(svg.namespaceURI, 'path');
  line.setAttribute('d', path);
  svg.append(line);
  return svg;
}

function drawWeek() {
  if (!today) return;
  const week = weekAt(offset);
  byId('period').textContent = range(week);
  byId('next').disabled = offset === 0;
  byId('current').disabled = offset === 0;
  const headings = element('tr', '');
  headings.append(element('th', 'Привычка'));
  for (const date of week) {
    const th = element('th', format(date, {weekday: 'short'}), date === today ? 'today' : '');
    th.append(element('b', Number(date.slice(-2))));
    headings.append(th);
  }
  headings.append(element('th', 'Цель'));
  byId('days').replaceChildren(headings);
  const query = byId('search').value.trim().toLowerCase();
  const category = byId('category').value;
  const shown = habits.filter(({details}) => details.name.toLowerCase().includes(query)
    && (!category || details.category === category));
  byId('rows').replaceChildren();
  for (const habit of shown) {
    const row = element('tr', '');
    const {name, category, weeklyTarget, tags} = habit.details;
    const edit = element('button', '', 'edit');
    const text = element('span', '');
    text.append(element('b', name), element('small', [category, ...tags.map(t => '#' + t)].join(' · ')));
    edit.append(habitIcon(name), text);
    edit.onclick = () => openForm(habit);
    edit.title = 'Изменить или удалить';
    row.insertCell().append(edit);
    let count = 0;
    for (const date of week) {
      const checked = habit.completions.includes(date);
      if (checked) count++;
      const cell = row.insertCell();
      if (date === today) cell.className = 'today';
      const button = element('button', checked ? '✓' : '', 'day');
      button.disabled = date > today;
      button.title = name + ', ' + format(date, {day: 'numeric', month: 'long'});
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', checked);
      button.onclick = () => change('/' + habit.id + '/days/' + date + '?completed=' + !checked, 'PUT');
      cell.append(button);
    }
    const goal = element('span', count + ' / ' + weeklyTarget,
      count >= weeklyTarget ? 'goal reached' : 'goal');
    goal.style.setProperty('--percent', Math.min(100, count / weeklyTarget * 100) + '%');
    row.insertCell().append(goal);
    byId('rows').append(row);
  }
  byId('week').classList.toggle('blank', habits.length === 0);
  byId('empty').hidden = !!shown.length;
  byId('emptyTitle').textContent = habits.length ? 'Ничего не найдено' : 'Пока нет привычек';
  byId('hint').textContent = habits.length ? 'Измени запрос или сбрось фильтры.' : 'Добавь свою или выбери пример';
  byId('suggestions').replaceChildren();
  if (habits.length && !shown.length) {
    const reset = element('button', 'Сбросить фильтры');
    reset.onclick = () => {
      byId('search').value = '';
      byId('category').value = '';
      drawWeek();
    };
    byId('suggestions').append(reset);
  }
  if (!habits.length) {
    for (const [name, category, weeklyTarget] of [['Читать 20 минут','Развитие',5],
      ['Делать зарядку','Здоровье',4], ['Гулять перед сном','Отдых',7]]) {
      const button = element('button', '+ ' + name);
      button.onclick = () => openForm({details: {name, category, weeklyTarget, tags: []}});
      byId('suggestions').append(button);
    }
  }
}

function drawStats() {
  if (!today) return;
  const chart = byId('chart');
  chart.replaceChildren();
  const totals = [-3,-2,-1,0].map(index => {
    const week = weekAt(index);
    const count = habits.reduce((n, h) => n + h.completions.filter(d => week.includes(d)).length, 0);
    return {week, count};
  });
  const max = Math.max(1, ...totals.map(t => t.count));
  for (const {week, count} of totals) {
    const row = element('div', '', 'barRow');
    const bar = element('div', '');
    const fill = element('span', '');
    fill.style.width = count / max * 100 + '%';
    bar.append(fill);
    row.append(element('small', range(week)), bar, element('b', count));
    chart.append(row);
  }
  const history = byId('history');
  history.replaceChildren();
  if (!habits.length) history.append(element('p', 'После добавления привычек здесь появится история.'));
  for (const habit of habits) {
    const item = element('details', '');
    const title = element('summary', habit.details.name + ' · ' + habit.details.category);
    title.append(element('small', 'Всего отметок — ' + habit.completions.length));
    const dates = [...habit.completions].sort().reverse().map(day => format(day, {dateStyle:'medium'}));
    item.append(title, element('p', dates.join(' · ') || 'Пока нет отметок'));
    history.append(item);
  }
}

function openForm(habit) {
  if (busy) return;
  editing = habit?.id;
  byId('formTitle').textContent = editing ? 'Изменить привычку' : 'Новая привычка';
  byId('delete').hidden = !editing;
  editor.querySelector('.error').textContent = '';
  const fields = form.elements;
  fields.namedItem('name').value = habit?.details.name || '';
  fields.category.value = habit?.details.category || '';
  fields.weeklyTarget.value = habit?.details.weeklyTarget || 3;
  fields.tags.value = habit?.details.tags.join(', ') || '';
  editor.showModal();
  fields.namedItem('name').focus();
}

async function change(path, method, data) {
  if (busy) return;
  busy = true;
  byId('notice').hidden = true;
  try {
    const result = await api(path, method, data);
    if (method === 'DELETE') habits = habits.filter(h => h.id !== editing);
    else {
      habits = habits.filter(h => h.id !== result.id);
      habits.push(result);
      habits.sort((a,b) => a.details.name.localeCompare(b.details.name, 'ru') ||
        a.details.category.localeCompare(b.details.category, 'ru'));
    }
    if (data) {
      if (method === 'POST') offset = 0;
      byId('category').value = '';
      byId('search').value = '';
      showWeek(true);
    }
    confirmation.close();
    editor.close();
    render();
  } catch (error) {
    showError(error);
  } finally {
    busy = false;
  }
}

function showWeek(active) {
  byId('pageTitle').textContent = active ? 'Моя неделя' : 'Статистика';
  byId('daily').hidden = !active || !habits.length;
  byId('week').hidden = !active;
  byId('stats').hidden = active;
  byId('weekTab').setAttribute('aria-pressed', active);
  byId('statsTab').setAttribute('aria-pressed', !active);
  if (!active) drawStats();
}

form.onsubmit = event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.weeklyTarget = Number(data.weeklyTarget);
  data.tags = data.tags.trim() ? data.tags.split(',').map(tag => tag.trim()) : [];
  change(editing ? '/' + editing : '', editing ? 'PUT' : 'POST', data);
};
byId('delete').onclick = () => {
  confirmation.querySelector('.error').textContent = '';
  byId('question').textContent = 'Привычка «' + habits.find(h => h.id === editing).details.name + '» и её история будут удалены.';
  confirmation.showModal();
};
byId('cancel').onclick = () => confirmation.close();
byId('accept').onclick = () => change('/' + editing, 'DELETE');
editor.querySelector('.close').onclick = () => editor.close();
byId('newHabit').onclick = () => openForm();
byId('weekTab').onclick = () => showWeek(true);
byId('statsTab').onclick = () => showWeek(false);
byId('previous').onclick = () => { offset--; drawWeek(); };
byId('next').onclick = () => { offset++; drawWeek(); };
byId('current').onclick = () => { offset = 0; drawWeek(); };
byId('search').oninput = drawWeek;
byId('category').onchange = drawWeek;

async function load() {
  byId('newHabit').disabled = true;
  try {
    const data = await api();
    today = data.today;
    habits = data.habits;
    render();
    byId('newHabit').disabled = false;
  } catch (error) {
    showError(error);
  }
}
load();
