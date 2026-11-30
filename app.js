(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  const monthKey = (date) => dateKey(date).slice(0, 7);
  const fromMonth = (key) => { const [year, month] = key.split('-').map(Number); return new Date(year, month - 1, 1); };
  const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  let db;
  try { db = JSON.parse(localStorage.getItem('workPlanner') || 'null'); } catch { db = null; }
  if (!db || typeof db !== 'object') db = {};
  if (!db.months || typeof db.months !== 'object') db.months = {};
  if (!Array.isArray(db.tasks)) db.tasks = [];
  if (!Array.isArray(db.finance)) db.finance = [];
  if (!db.current) db.current = monthKey(now);
  if (!['BYN','RUB','USD','EUR'].includes(db.currency)) db.currency = 'BYN';
  Object.values(db.months).forEach((month) => { if (!Array.isArray(month.events)) month.events = []; });
  const ensureMonth = (key) => { if (!db.months[key] || typeof db.months[key] !== 'object') db.months[key] = {}; if (!Array.isArray(db.months[key].events)) db.months[key].events = []; };
  ensureMonth(db.current);
  let selected = dateKey(now);
  const save = () => { try { localStorage.setItem('workPlanner', JSON.stringify(db)); } catch (error) { alert('Не получилось сохранить данные. Проверьте свободное место в браузере.'); console.error(error); } };
  const currencyNames = { BYN:'белорусский рубль', RUB:'российский рубль', USD:'доллар США', EUR:'евро' };
  function formatMoney(value) { return new Intl.NumberFormat('ru-BY', { style:'currency', currency:db.currency, maximumFractionDigits:2 }).format(Number(value) || 0); }
  function renderArchive() {
    $('#archive').innerHTML = Object.keys(db.months).sort().reverse().map((key) => `<button type="button" class="month-link ${key === db.current ? 'active' : ''}" data-month="${key}">${fromMonth(key).toLocaleDateString('ru-RU',{month:'long',year:'numeric'})}</button>`).join('');
  }
  function renderCalendar() {
    const first = fromMonth(db.current); const month = first.getMonth();
    $('#monthTitle').textContent = first.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
    const start = new Date(first); start.setDate(1 - ((start.getDay() + 6) % 7));
    let html = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((day) => `<div class="weekday">${day}</div>`).join('');
    for (let i=0;i<42;i++) {
      const day = new Date(start); day.setDate(start.getDate()+i); const key = dateKey(day);
      const events = db.months[db.current].events.filter((item) => item.date === key);
      html += `<div class="day ${day.getMonth()!==month?'muted':''} ${key===selected?'selected':''}" data-date="${key}"><span class="day-number">${day.getDate()}</span>${events.slice(0,3).map((item) => `<span class="day-event ${item.type==='Смена'?'shift':''}">${esc(item.title)}</span>`).join('')}</div>`;
    }
    $('#calendar').innerHTML = html;
  }
  function renderDay() {
    const date = new Date(`${selected}T12:00:00`);
    $('#selectedDate').textContent = date.toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'});
    const events = db.months[db.current].events.filter((item) => item.date === selected);
    $('#dayDetails').innerHTML = events.length ? events.map((item) => `<div class="mini-item"><strong>${esc(item.title)}</strong><br><small>${esc(item.type)}${item.time?` · ${esc(item.time)}`:''}</small>${item.note?`<p>${esc(item.note)}</p>`:''}<button type="button" class="icon-button" data-edit-event="${esc(item.id)}" aria-label="Редактировать">✎</button><button type="button" class="icon-button" data-remove-event="${esc(item.id)}" aria-label="Удалить">×</button></div>`).join('') : '<p class="hint">Пока свободно. Можно выдохнуть ♡</p>';
  }
  function renderTasks() {
    const todo=db.tasks.filter((task)=>!task.done),done=db.tasks.filter((task)=>task.done); $('#taskCount').textContent=todo.length;
    const row=(task)=>`<div class="task-card ${task.done?'done':''}"><input type="checkbox" data-task-check="${esc(task.id)}" ${task.done?'checked':''}><div><strong>${esc(task.title)}</strong><small>${esc(task.priority||'Обычный')} · ${esc(task.date||'без срока')}</small>${task.note?`<br><small>${esc(task.note)}</small>`:''}</div><button type="button" class="icon-button" data-remove-task="${esc(task.id)}" aria-label="Удалить задачу">×</button></div>`;
    $('#todoTasks').innerHTML=todo.map(row).join('')||'<p class="hint">Здесь появятся ваши планы</p>'; $('#doneTasks').innerHTML=done.map(row).join('')||'<p class="hint">Всё впереди — и это хорошо</p>';
  }
  function renderFinance() {
    let salary=0,bonus=0,expenses=0;
    db.finance.forEach((entry)=>{const amount=Number(entry.amount)||0;if(entry.type==='Зарплата')salary+=amount;else if(entry.type==='Премия')bonus+=amount;else expenses+=amount;});
    $('#salaryValue').textContent=formatMoney(salary); $('#bonusValue').textContent=formatMoney(bonus); $('#expenseValue').textContent=formatMoney(expenses); $('#totalValue').textContent=formatMoney(salary+bonus-expenses);
    $('#currencySelect').value=db.currency; $('#formCurrency').textContent=db.currency;
    $('#financeList').innerHTML=db.finance.slice().reverse().map((entry)=>`<div class="finance-row"><div><strong>${esc(entry.title)}</strong><small>${esc(entry.type)} · ${esc(entry.date||'без даты')} · ${currencyNames[db.currency]}</small></div><div class="amount">${entry.type==='Расход'?'− ':'+ '}${formatMoney(entry.amount)}</div><button type="button" class="icon-button" data-remove-finance="${esc(entry.id)}" aria-label="Удалить запись">×</button></div>`).join('')||'<p class="hint">Записей пока нет — добавьте доход или расход</p>';
  }
  function renderAll(){ensureMonth(db.current);renderArchive();renderCalendar();renderDay();renderTasks();renderFinance();$('#todayLabel').textContent=now.toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'long'});}
  function openEvent(item=null){$('#eventId').value=item?.id||'';$('#eventTitle').value=item?.title||'';$('#eventType').value=item?.type||'Смена';$('#eventDate').value=item?.date||selected;$('#eventTime').value=item?.time||'';$('#eventNote').value=item?.note||'';$('#eventDialogTitle').textContent=item?'Изменить событие':'Новое событие';$('#eventDialog').showModal();}
  function openTask(){$('#taskTitle').value='';$('#taskDate').value='';$('#taskPriority').value='Обычный';$('#taskNote').value='';$('#taskDialog').showModal();}
  function openFinance(){$('#financeTitle').value='';$('#financeType').value='Зарплата';$('#financeAmount').value='';$('#financeDate').value=dateKey(now);$('#formCurrency').textContent=db.currency;$('#financeDialog').showModal();}
  $('#calendar').addEventListener('click',(event)=>{const cell=event.target.closest('[data-date]');if(!cell)return;selected=cell.dataset.date;const key=selected.slice(0,7);if(key!==db.current){db.current=key;ensureMonth(key);save();}renderAll();});
  $('#archive').addEventListener('click',(event)=>{const button=event.target.closest('[data-month]');if(!button)return;db.current=button.dataset.month;selected=`${db.current}-01`;save();renderAll();});
  $('#dayDetails').addEventListener('click',(event)=>{const edit=event.target.closest('[data-edit-event]'),remove=event.target.closest('[data-remove-event]');const events=db.months[db.current].events;if(edit){const item=events.find((entry)=>entry.id===edit.dataset.editEvent);if(item)openEvent(item);}if(remove&&confirm('Удалить событие?')){db.months[db.current].events=events.filter((entry)=>entry.id!==remove.dataset.removeEvent);save();renderAll();}});
  $('#prevMonth').addEventListener('click',()=>{const date=fromMonth(db.current);date.setMonth(date.getMonth()-1);db.current=monthKey(date);ensureMonth(db.current);selected=`${db.current}-01`;save();renderAll();});
  $('#nextMonth').addEventListener('click',()=>{const date=fromMonth(db.current);date.setMonth(date.getMonth()+1);db.current=monthKey(date);ensureMonth(db.current);selected=`${db.current}-01`;save();renderAll();});
  $('#newMonth').addEventListener('click',()=>{const date=fromMonth(db.current);date.setMonth(date.getMonth()+1);db.current=monthKey(date);ensureMonth(db.current);selected=`${db.current}-01`;save();renderAll();});
  $('#addEvent').addEventListener('click',()=>openEvent());$('#addTask').addEventListener('click',openTask);$('#addTransaction').addEventListener('click',openFinance);
  $('#eventForm').addEventListener('submit',(event)=>{event.preventDefault();const date=$('#eventDate').value,key=date.slice(0,7),eventId=$('#eventId').value||uid();ensureMonth(key);Object.values(db.months).forEach((month)=>{month.events=month.events.filter((entry)=>entry.id!==eventId);});db.months[key].events.push({id:eventId,title:$('#eventTitle').value.trim(),type:$('#eventType').value,date,time:$('#eventTime').value,note:$('#eventNote').value.trim()});db.current=key;selected=date;save();$('#eventDialog').close();renderAll();});
  $('#taskForm').addEventListener('submit',(event)=>{event.preventDefault();db.tasks.push({id:uid(),title:$('#taskTitle').value.trim(),date:$('#taskDate').value,priority:$('#taskPriority').value,note:$('#taskNote').value.trim(),done:false});save();$('#taskDialog').close();renderTasks();});
  $('#financeForm').addEventListener('submit',(event)=>{event.preventDefault();db.finance.push({id:uid(),title:$('#financeTitle').value.trim(),type:$('#financeType').value,amount:Number($('#financeAmount').value),date:$('#financeDate').value,currency:db.currency});save();$('#financeDialog').close();renderFinance();});
  $('#currencySelect').addEventListener('change',(event)=>{db.currency=event.target.value;save();renderFinance();});
  document.addEventListener('change',(event)=>{const checkbox=event.target.closest('[data-task-check]');if(!checkbox)return;const task=db.tasks.find((item)=>item.id===checkbox.dataset.taskCheck);if(task){task.done=checkbox.checked;save();renderTasks();}});
  document.addEventListener('click',(event)=>{const task=event.target.closest('[data-remove-task]'),finance=event.target.closest('[data-remove-finance]');if(task&&confirm('Удалить задачу?')){db.tasks=db.tasks.filter((item)=>item.id!==task.dataset.removeTask);save();renderTasks();}if(finance&&confirm('Удалить финансовую запись?')){db.finance=db.finance.filter((item)=>item.id!==finance.dataset.removeFinance);save();renderFinance();}});
  $$('.nav').forEach((button)=>button.addEventListener('click',()=>{$$('.nav').forEach((item)=>item.classList.toggle('active',item===button));$$('.view').forEach((view)=>view.classList.toggle('active',view.id===`${button.dataset.view}View`));$('#title').textContent={calendar:'Календарь',tasks:'Задачи',money:'Финансы'}[button.dataset.view];$('#sidebar').classList.remove('open');}));
  $$('.cancel').forEach((button)=>button.addEventListener('click',()=>button.closest('dialog')?.close()));
  $('#mobileMenu').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
  renderAll();
})();
