(() => {
  'use strict';

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const monthKey = (date) => dateKey(date).slice(0, 7);
  const fromMonth = (key) => {
    const [year, month] = key.split('-').map(Number);
    return new Date(year, month - 1, 1);
  };
  const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  // Correctly close both the callback grouping and String.replace call.
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  let db;
  try { db = JSON.parse(localStorage.getItem('workPlanner') || 'null'); } catch { db = null; }
  if (!db || typeof db !== 'object') db = {};
  if (!db.months || typeof db.months !== 'object') db.months = {};
  if (!Array.isArray(db.tasks)) db.tasks = [];
  if (!Array.isArray(db.finance)) db.finance = [];
  if (!['BYN', 'RUB', 'USD', 'EUR'].includes(db.currency)) db.currency = 'BYN';
  if (!db.current || !/^\d{4}-\d{2}$/.test(db.current)) db.current = monthKey(now);

  const ensureMonth = (key) => {
    if (!db.months[key] || typeof db.months[key] !== 'object') db.months[key] = {};
    if (!Array.isArray(db.months[key].events)) db.months[key].events = [];
  };
  Object.values(db.months).forEach((month) => {
    if (!Array.isArray(month.events)) month.events = [];
  });
  ensureMonth(db.current);
  let selected = dateKey(now);

  const save = () => {
    try { localStorage.setItem('workPlanner', JSON.stringify(db)); }
    catch (error) { console.error(error); alert('Не удалось сохранить данные в браузере.'); }
  };
  const formatMoney = (value) => new Intl.NumberFormat('ru-BY', {
    style: 'currency', currency: db.currency, maximumFractionDigits: 2
  }).format(Number(value) || 0);
  const showDialog = (dialog) => {
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
      dialog.style.display = 'block';
    }
  };
  const closeDialog = (dialog) => {
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else { dialog.removeAttribute('open'); dialog.style.display = ''; }
  };

  function render() {
    ensureMonth(db.current);
    const first = fromMonth(db.current);
    const month = first.getMonth();
    $('#monthTitle').textContent = first.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
    $('#archive').innerHTML = Object.keys(db.months).sort().reverse().map((key) =>
      `<button type="button" class="month-link ${key === db.current ? 'active' : ''}" data-month="${key}">${fromMonth(key).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}</button>`
    ).join('');

    const start = new Date(first);
    start.setDate(1 - ((start.getDay() + 6) % 7));
    let calendarHTML = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day) => `<div class="weekday">${day}</div>`).join('');
    for (let i = 0; i < 42; i++) {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      const key = dateKey(date);
      const events = db.months[db.current].events.filter((item) => item.date === key);
      calendarHTML += `<div class="day ${date.getMonth() !== month ? 'muted' : ''} ${key === selected ? 'selected' : ''}" data-date="${key}"><span class="day-number">${date.getDate()}</span>${events.slice(0, 3).map((item) => `<span class="day-event ${item.type === 'Смена' ? 'shift' : ''}">${esc(item.title)}</span>`).join('')}</div>`;
    }
    $('#calendar').innerHTML = calendarHTML;

    const selectedDate = new Date(`${selected}T12:00:00`);
    $('#selectedDate').textContent = selectedDate.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    const events = db.months[db.current].events.filter((item) => item.date === selected);
    $('#dayDetails').innerHTML = events.length ? events.map((item) =>
      `<div class="mini-item"><strong>${esc(item.title)}</strong><br><small>${esc(item.type)}${item.time ? ` · ${esc(item.time)}` : ''}</small>${item.note ? `<p>${esc(item.note)}</p>` : ''}<button type="button" data-edit-event="${esc(item.id)}">Изменить</button> <button type="button" data-delete-event="${esc(item.id)}">Удалить</button></div>`
    ).join('') : '<p class="hint">На этот день записей нет.</p>';

    const todo = db.tasks.filter((task) => !task.done);
    const done = db.tasks.filter((task) => task.done);
    $('#taskCount').textContent = todo.length;
    const taskHTML = (task) => `<div class="task-card ${task.done ? 'done' : ''}"><input type="checkbox" data-task-check="${esc(task.id)}" ${task.done ? 'checked' : ''}><div><strong>${esc(task.title)}</strong><br><small>${esc(task.priority || 'Обычный')} · ${esc(task.date || 'без срока')}</small>${task.note ? `<br><small>${esc(task.note)}</small>` : ''}</div><button type="button" data-delete-task="${esc(task.id)}" aria-label="Удалить задачу">×</button></div>`;
    $('#todoTasks').innerHTML = todo.map(taskHTML).join('') || '<p class="hint">Нет свитков в этом списке.</p>';
    $('#doneTasks').innerHTML = done.map(taskHTML).join('') || '<p class="hint">Завершённых дел пока нет.</p>';

    let salary = 0; let bonus = 0; let expense = 0;
    db.finance.forEach((entry) => {
      const amount = Number(entry.amount) || 0;
      if (entry.type === 'Зарплата') salary += amount;
      else if (entry.type === 'Премия') bonus += amount;
      else expense += amount;
    });
    $('#salaryValue').textContent = formatMoney(salary);
    $('#bonusValue').textContent = formatMoney(bonus);
    $('#expenseValue').textContent = formatMoney(expense);
    $('#totalValue').textContent = formatMoney(salary + bonus - expense);
    $('#currencySelect').value = db.currency;
    $('#formCurrency').textContent = db.currency;
    $('#financeList').innerHTML = db.finance.slice().reverse().map((entry) =>
      `<div class="finance-row"><div><strong>${esc(entry.title)}</strong><br><small>${esc(entry.type)} · ${esc(entry.date || 'без даты')}</small></div><div class="amount">${entry.type === 'Расход' ? '− ' : '+ '}${formatMoney(entry.amount)}</div><button type="button" data-delete-finance="${esc(entry.id)}" aria-label="Удалить запись">×</button></div>`
    ).join('') || '<p class="hint">В казне пока нет записей.</p>';
  }

  $('#addEvent').addEventListener('click', () => {
    $('#eventId').value = '';
    $('#eventTitle').value = '';
    $('#eventType').value = 'Смена';
    $('#eventDate').value = selected;
    $('#eventTime').value = '';
    $('#eventNote').value = '';
    $('#eventDialogTitle').textContent = 'Новая небесная запись';
    showDialog($('#eventDialog'));
  });
  $('#addTask').addEventListener('click', () => {
    $('#taskTitle').value = ''; $('#taskDate').value = ''; $('#taskPriority').value = 'Обычный'; $('#taskNote').value = '';
    showDialog($('#taskDialog'));
  });
  $('#addTransaction').addEventListener('click', () => {
    $('#financeTitle').value = ''; $('#financeType').value = 'Зарплата'; $('#financeAmount').value = ''; $('#financeDate').value = dateKey(now);
    showDialog($('#financeDialog'));
  });

  $('#calendar').addEventListener('click', (event) => {
    const cell = event.target.closest('[data-date]');
    if (!cell) return;
    selected = cell.dataset.date;
    const key = selected.slice(0, 7);
    if (key !== db.current) { db.current = key; ensureMonth(key); save(); }
    render();
  });
  $('#archive').addEventListener('click', (event) => {
    const button = event.target.closest('[data-month]');
    if (!button) return;
    db.current = button.dataset.month; selected = `${db.current}-01`; save(); render();
  });
  const changeMonth = (offset) => {
    const date = fromMonth(db.current);
    date.setMonth(date.getMonth() + offset);
    db.current = monthKey(date); selected = `${db.current}-01`; ensureMonth(db.current); save(); render();
  };
  $('#prevMonth').addEventListener('click', () => changeMonth(-1));
  $('#nextMonth').addEventListener('click', () => changeMonth(1));
  $('#newMonth').addEventListener('click', () => changeMonth(1));

  $('#dayDetails').addEventListener('click', (event) => {
    const edit = event.target.closest('[data-edit-event]');
    const remove = event.target.closest('[data-delete-event]');
    const events = db.months[db.current].events;
    if (edit) {
      const item = events.find((entry) => entry.id === edit.dataset.editEvent);
      if (item) {
        $('#eventId').value = item.id; $('#eventTitle').value = item.title; $('#eventType').value = item.type;
        $('#eventDate').value = item.date; $('#eventTime').value = item.time || ''; $('#eventNote').value = item.note || '';
        $('#eventDialogTitle').textContent = 'Изменить запись'; showDialog($('#eventDialog'));
      }
    }
    if (remove && confirm('Удалить эту запись?')) {
      db.months[db.current].events = events.filter((item) => item.id !== remove.dataset.deleteEvent); save(); render();
    }
  });
  $('#eventForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const date = $('#eventDate').value;
    if (!date) return;
    const key = date.slice(0, 7); const eventId = $('#eventId').value || uid(); ensureMonth(key);
    Object.values(db.months).forEach((month) => { month.events = month.events.filter((item) => item.id !== eventId); });
    db.months[key].events.push({ id: eventId, title: $('#eventTitle').value.trim(), type: $('#eventType').value, date, time: $('#eventTime').value, note: $('#eventNote').value.trim() });
    db.current = key; selected = date; save(); closeDialog($('#eventDialog')); render();
  });
  $('#taskForm').addEventListener('submit', (event) => {
    event.preventDefault();
    db.tasks.push({ id: uid(), title: $('#taskTitle').value.trim(), date: $('#taskDate').value, priority: $('#taskPriority').value, note: $('#taskNote').value.trim(), done: false });
    save(); closeDialog($('#taskDialog')); render();
  });
  $('#financeForm').addEventListener('submit', (event) => {
    event.preventDefault();
    db.finance.push({ id: uid(), title: $('#financeTitle').value.trim(), type: $('#financeType').value, amount: Number($('#financeAmount').value), date: $('#financeDate').value, currency: db.currency });
    save(); closeDialog($('#financeDialog')); render();
  });
  $('#currencySelect').addEventListener('change', (event) => { db.currency = event.target.value; save(); render(); });
  document.addEventListener('change', (event) => {
    const checkbox = event.target.closest('[data-task-check]');
    if (!checkbox) return;
    const task = db.tasks.find((item) => item.id === checkbox.dataset.taskCheck);
    if (task) { task.done = checkbox.checked; save(); render(); }
  });
  document.addEventListener('click', (event) => {
    const nav = event.target.closest('[data-view]');
    if (nav) {
      $$('.nav').forEach((item) => item.classList.toggle('active', item === nav));
      $$('.view').forEach((view) => view.classList.toggle('active', view.id === `${nav.dataset.view}View`));
      $('#title').textContent = { calendar: 'Календарь', tasks: 'Свитки дел', money: 'Казна' }[nav.dataset.view];
      $('#sidebar').classList.remove('open'); return;
    }
    const task = event.target.closest('[data-delete-task]');
    const finance = event.target.closest('[data-delete-finance]');
    if (task && confirm('Удалить свиток?')) { db.tasks = db.tasks.filter((item) => item.id !== task.dataset.deleteTask); save(); render(); }
    if (finance && confirm('Удалить запись казны?')) { db.finance = db.finance.filter((item) => item.id !== finance.dataset.deleteFinance); save(); render(); }
  });
  $$('.cancel').forEach((button) => button.addEventListener('click', () => closeDialog(button.closest('dialog'))));
  $('#mobileMenu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  render();
})();
