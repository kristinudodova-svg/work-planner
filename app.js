(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const today = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const monthKey = (date) => iso(date).slice(0, 7);
  const fromMonth = (key) => { const [year, month] = key.split('-').map(Number); return new Date(year, month - 1, 1); };
  const id = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (c) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const money = (value) => `${Number(value || 0).toLocaleString('ru-RU')} ₽`;
  let db;
  try { db = JSON.parse(localStorage.getItem('workPlanner') || 'null'); } catch { db = null; }
  if (!db || typeof db !== 'object') db = {};
  if (!db.months || typeof db.months !== 'object') db.months = {};
  if (!Array.isArray(db.tasks)) db.tasks = [];
  if (!Array.isArray(db.finance)) db.finance = [];
  if (!db.current) db.current = monthKey(today);
  if (!db.months[db.current]) db.months[db.current] = { events: [] };
  Object.values(db.months).forEach((month) => { if (!Array.isArray(month.events)) month.events = []; });
  let selectedDate = iso(today);
  const save = () => { try { localStorage.setItem('workPlanner', JSON.stringify(db)); } catch (error) { alert('Не удалось сохранить данные на устройстве. Проверьте свободное место браузера.'); console.error(error); } };
  const ensureMonth = (key) => { if (!db.months[key]) db.months[key] = { events: [] }; if (!Array.isArray(db.months[key].events)) db.months[key].events = []; };

  function renderArchive() {
    $('#archive').innerHTML = Object.keys(db.months).sort().reverse().map((key) => `<button type="button" class="month-link ${key === db.current ? 'active' : ''}" data-month="${key}">${fromMonth(key).toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}</button>`).join('');
  }
  function renderCalendar() {
    const first = fromMonth(db.current); const year = first.getFullYear(); const month = first.getMonth();
    $('#monthTitle').textContent = first.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
    const start = new Date(year, month, 1); start.setDate(1 - ((start.getDay() + 6) % 7));
    const headings = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((day) => `<div class="weekday">${day}</div>`).join('');
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const date = new Date(start); date.setDate(start.getDate() + i); const dateKey = iso(date);
      const events = db.months[db.current].events.filter((event) => event.date === dateKey);
      cells += `<div class="day ${date.getMonth() !== month ? 'muted' : ''} ${dateKey === selectedDate ? 'selected' : ''}" data-date="${dateKey}"><span class="day-number">${date.getDate()}</span>${events.slice(0, 3).map((event) => `<span class="day-event ${event.type === 'Смена' ? 'shift' : ''}">${escapeHtml(event.title)}</span>`).join('')}</div>`;
    }
    $('#calendar').innerHTML = headings + cells;
  }
  function renderDay() {
    const date = new Date(`${selectedDate}T12:00:00`);
    $('#selectedDate').textContent = date.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
    const events = db.months[db.current].events.filter((event) => event.date === selectedDate);
    $('#dayDetails').innerHTML = events.length ? events.map((event) => `<div class="mini-item"><strong>${escapeHtml(event.title)}</strong><br><small>${escapeHtml(event.type)}${event.time ? ` · ${escapeHtml(event.time)}` : ''}</small>${event.note ? `<p>${escapeHtml(event.note)}</p>` : ''}<button type="button" class="icon-button" data-edit-event="${escapeHtml(event.id)}">✎</button><button type="button" class="icon-button" data-delete-event="${escapeHtml(event.id)}">×</button></div>`).join('') : '<p class="hint">На этот день записей нет</p>';
  }
  function renderTasks() {
    const todo = db.tasks.filter((task) => !task.done); const done = db.tasks.filter((task) => task.done);
    $('#taskCount').textContent = todo.length;
    const card = (task) => `<div class="task-card ${task.done ? 'done' : ''}"><input type="checkbox" data-toggle-task="${escapeHtml(task.id)}" ${task.done ? 'checked' : ''}><div><strong>${escapeHtml(task.title)}</strong><small>${escapeHtml(task.priority || 'Обычный')} · ${escapeHtml(task.date || 'без срока')}</small>${task.note ? `<br><small>${escapeHtml(task.note)}</small>` : ''}</div><button type="button" class="icon-button" data-delete-task="${escapeHtml(task.id)}">×</button></div>`;
    $('#todoTasks').innerHTML = todo.map(card).join('') || '<p class="hint">Нет активных задач</p>';
    $('#doneTasks').innerHTML = done.map(card).join('') || '<p class="hint">Завершённых задач пока нет</p>';
  }
  function renderFinance() {
    let salary = 0; let bonus = 0; let expense = 0;
    db.finance.forEach((entry) => { if (entry.type === 'Зарплата') salary += Number(entry.amount); else if (entry.type === 'Премия') bonus += Number(entry.amount); else expense += Number(entry.amount); });
    $('#salaryValue').textContent = money(salary); $('#bonusValue').textContent = money(bonus); $('#expenseValue').textContent = money(expense); $('#totalValue').textContent = money(salary + bonus - expense);
    $('#financeList').innerHTML = db.finance.slice().reverse().map((entry) => `<div class="finance-row"><div><strong>${escapeHtml(entry.title)}</strong><small>${escapeHtml(entry.type)} · ${escapeHtml(entry.date || 'без даты')}</small></div><div class="amount">${entry.type === 'Расход' ? '− ' : '+ '}${money(entry.amount)}</div><button type="button" class="icon-button" data-delete-finance="${escapeHtml(entry.id)}">×</button></div>`).join('') || '<p class="hint">Финансовых записей пока нет</p>';
  }
  function renderAll() { ensureMonth(db.current); renderArchive(); renderCalendar(); renderDay(); renderTasks(); renderFinance(); }
  function openEvent(event = null) {
    $('#eventId').value = event?.id || ''; $('#eventTitle').value = event?.title || ''; $('#eventType').value = event?.type || 'Смена';
    $('#eventDate').value = event?.date || selectedDate; $('#eventTime').value = event?.time || ''; $('#eventNote').value = event?.note || '';
    $('#eventDialogTitle').textContent = event ? 'Изменить событие' : 'Новое событие'; $('#eventDialog').showModal();
  }
  function openTask() { $('#taskId').value = ''; $('#taskTitle').value = ''; $('#taskDate').value = ''; $('#taskPriority').value = 'Обычный'; $('#taskNote').value = ''; $('#taskDialog').showModal(); }
  function openFinance() { $('#financeTitle').value = ''; $('#financeType').value = 'Расход'; $('#financeAmount').value = ''; $('#financeDate').value = ''; $('#financeDialog').showModal(); }

  $('#calendar').addEventListener('click', (event) => { const cell = event.target.closest('[data-date]'); if (!cell) return; selectedDate = cell.dataset.date; const key = selectedDate.slice(0, 7); if (key !== db.current) { db.current = key; ensureMonth(key); save(); } renderAll(); });
  $('#archive').addEventListener('click', (event) => { const button = event.target.closest('[data-month]'); if (!button) return; db.current = button.dataset.month; selectedDate = `${db.current}-01`; save(); renderAll(); });
  $('#dayDetails').addEventListener('click', (event) => { const edit = event.target.closest('[data-edit-event]'); const remove = event.target.closest('[data-delete-event]'); const list = db.months[db.current].events; if (edit) { const item = list.find((x) => x.id === edit.dataset.editEvent); if (item) openEvent(item); } if (remove && confirm('Удалить событие?')) { db.months[db.current].events = list.filter((x) => x.id !== remove.dataset.deleteEvent); save(); renderAll(); } });
  $('#prevMonth').addEventListener('click', () => { const date = fromMonth(db.current); date.setMonth(date.getMonth() - 1); db.current = monthKey(date); ensureMonth(db.current); selectedDate = `${db.current}-01`; save(); renderAll(); });
  $('#nextMonth').addEventListener('click', () => { const date = fromMonth(db.current); date.setMonth(date.getMonth() + 1); db.current = monthKey(date); ensureMonth(db.current); selectedDate = `${db.current}-01`; save(); renderAll(); });
  $('#newMonth').addEventListener('click', () => { const date = fromMonth(db.current); date.setMonth(date.getMonth() + 1); db.current = monthKey(date); ensureMonth(db.current); selectedDate = `${db.current}-01`; save(); renderAll(); });
  $('#addEvent').addEventListener('click', () => openEvent()); $('#addTask').addEventListener('click', openTask); $('#addTransaction').addEventListener('click', openFinance);
  $('#eventForm').addEventListener('submit', (event) => { event.preventDefault(); const date = $('#eventDate').value; const key = date.slice(0, 7); ensureMonth(key); const eventId = $('#eventId').value || id(); const item = { id: eventId, title: $('#eventTitle').value.trim(), type: $('#eventType').value, date, time: $('#eventTime').value, note: $('#eventNote').value.trim() }; Object.values(db.months).forEach((month) => { month.events = month.events.filter((x) => x.id !== eventId); }); db.months[key].events.push(item); db.current = key; selectedDate = date; save(); $('#eventDialog').close(); renderAll(); });
  $('#taskForm').addEventListener('submit', (event) => { event.preventDefault(); db.tasks.push({ id: id(), title: $('#taskTitle').value.trim(), date: $('#taskDate').value, priority: $('#taskPriority').value, note: $('#taskNote').value.trim(), done: false }); save(); $('#taskDialog').close(); renderTasks(); });
  $('#financeForm').addEventListener('submit', (event) => { event.preventDefault(); db.finance.push({ id: id(), title: $('#financeTitle').value.trim(), type: $('#financeType').value, amount: Number($('#financeAmount').value), date: $('#financeDate').value }); save(); $('#financeDialog').close(); renderFinance(); });
  document.addEventListener('change', (event) => { const checkbox = event.target.closest('[data-toggle-task]'); if (!checkbox) return; const task = db.tasks.find((item) => item.id === checkbox.dataset.toggleTask); if (task) { task.done = checkbox.checked; save(); renderTasks(); } });
  document.addEventListener('click', (event) => { const delTask = event.target.closest('[data-delete-task]'); const delFinance = event.target.closest('[data-delete-finance]'); if (delTask && confirm('Удалить задачу?')) { db.tasks = db.tasks.filter((x) => x.id !== delTask.dataset.deleteTask); save(); renderTasks(); } if (delFinance && confirm('Удалить финансовую запись?')) { db.finance = db.finance.filter((x) => x.id !== delFinance.dataset.deleteFinance); save(); renderFinance(); } });
  $$('.nav').forEach((button) => button.addEventListener('click', () => { $$('.nav').forEach((item) => item.classList.toggle('active', item === button)); $$('.view').forEach((view) => view.classList.toggle('active', view.id === `${button.dataset.view}View`)); $('#title').textContent = { calendar: 'Календарь', tasks: 'Задачи', money: 'Финансы' }[button.dataset.view]; $('.sidebar').classList.remove('open'); }));
  $$('.cancel').forEach((button) => button.addEventListener('click', () => button.closest('dialog')?.close()));
  $('#theme').addEventListener('click', () => { document.body.classList.toggle('dark'); localStorage.setItem('workPlannerTheme', document.body.classList.contains('dark') ? 'dark' : 'light'); });
  if (localStorage.getItem('workPlannerTheme') === 'dark') document.body.classList.add('dark');
  $('#mobileMenu').addEventListener('click', () => $('.sidebar').classList.toggle('open'));
  renderAll();
})();
