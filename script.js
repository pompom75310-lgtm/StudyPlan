const pages = [...document.querySelectorAll('.page')];
const navLinks = [...document.querySelectorAll('[data-nav]')];
const mainNav = document.getElementById('mainNav');
const menuToggle = document.getElementById('menuToggle');

function showPage() {
  const id = (location.hash || '#home').slice(1);
  const target = document.getElementById(id);
  const page = target && target.classList.contains('page') ? target : document.getElementById('home');
  pages.forEach(p => p.classList.toggle('active', p === page));
  navLinks.forEach(a => a.classList.toggle('active', a.dataset.nav === page.id));
  mainNav.classList.remove('open');
  menuToggle.setAttribute('aria-expanded','false');
  window.scrollTo({top:0, behavior:'smooth'});
  observeReveals();
}
window.addEventListener('hashchange', showPage);
menuToggle.addEventListener('click', () => { const open=mainNav.classList.toggle('open'); menuToggle.setAttribute('aria-expanded',String(open)); });
document.addEventListener('click', e => {
  if (!mainNav.contains(e.target) && !menuToggle.contains(e.target)) { mainNav.classList.remove('open'); menuToggle.setAttribute('aria-expanded','false'); }
});

let revealObserver;
function observeReveals() {
  if (revealObserver) revealObserver.disconnect();
  revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { entry.target.classList.add('visible'); revealObserver.unobserve(entry.target); }
  }), {threshold:.08});
  document.querySelectorAll('.page.active .reveal').forEach(el => revealObserver.observe(el));
}
showPage();

const plannerOutput = document.getElementById('plannerOutput');
const wizard = document.getElementById('plannerWizard');
const wizardPanels = [...document.querySelectorAll('.wizard-panel')];
const wizardIndicators = [...document.querySelectorAll('[data-step-indicator]')];
let wizardStep = 1;
const examDateInput = document.getElementById('examDate');
const todayLocal = new Date();
const dateToInput = date => { const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return d.toISOString().slice(0,10); };
const defaultExam = new Date(todayLocal); defaultExam.setDate(defaultExam.getDate() + 10);
examDateInput.min = dateToInput(todayLocal);
examDateInput.value = dateToInput(defaultExam);
const hoursRange = document.getElementById('dailyHours');
const hoursValue = document.getElementById('hoursValue');
function formatHours(value) { return `${value} ${Number(value) === 1 ? 'час' : Number(value) < 5 ? 'часа' : 'часов'}`; }
hoursRange.addEventListener('input', () => { hoursValue.textContent = formatHours(hoursRange.value); });
function showWizardStep(step) {
  wizardStep = Math.max(1, Math.min(3, step));
  wizardPanels.forEach(panel => panel.classList.toggle('active', Number(panel.dataset.step) === wizardStep));
  wizardIndicators.forEach(indicator => {
    const n = Number(indicator.dataset.stepIndicator);
    indicator.classList.toggle('active', n === wizardStep);
    indicator.classList.toggle('complete', n < wizardStep);
  });
  document.getElementById('wizardBack').disabled = wizardStep === 1;
  document.getElementById('wizardNext').hidden = wizardStep === 3;
  document.getElementById('wizardGenerate').hidden = wizardStep !== 3;
}
function validateWizardStep(step) {
  const ids = step === 1 ? ['planSubject','examDate'] : step === 3 ? ['planTopics'] : [];
  for (const id of ids) {
    const field = document.getElementById(id);
    if (!field.value.trim() || !field.checkValidity()) { field.reportValidity(); field.focus(); return false; }
  }
  if (step === 1) {
    const chosen = new Date(`${examDateInput.value}T12:00:00`);
    const today = new Date(); today.setHours(0,0,0,0);
    if (chosen < today) { examDateInput.setCustomValidity('Выбери сегодняшнюю или будущую дату.'); examDateInput.reportValidity(); examDateInput.setCustomValidity(''); return false; }
  }
  if (step === 3) {
    const topics = parseTopics(document.getElementById('planTopics').value);
    if (topics.length < 2) { document.getElementById('planTopics').setCustomValidity('Добавь хотя бы две темы.'); document.getElementById('planTopics').reportValidity(); document.getElementById('planTopics').setCustomValidity(''); return false; }
    if (topics.length > 12) { document.getElementById('planTopics').setCustomValidity('Для демо добавь не больше 12 тем.'); document.getElementById('planTopics').reportValidity(); document.getElementById('planTopics').setCustomValidity(''); return false; }
  }
  return true;
}
function parseTopics(raw) { return raw.split(/[\n,;]+/).map(t => t.trim()).filter(Boolean).slice(0,20); }
document.getElementById('wizardNext').addEventListener('click', () => { if (validateWizardStep(wizardStep)) showWizardStep(wizardStep + 1); });
document.getElementById('wizardBack').addEventListener('click', () => showWizardStep(wizardStep - 1));
function escapeHTML(value) { return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
function dateLabel(date) { return new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'}).format(date); }
function generateStudyPlan() {
  const subject = document.getElementById('planSubject').value;
  const exam = new Date(`${examDateInput.value}T12:00:00`);
  const hours = Number(hoursRange.value);
  const difficulty = document.getElementById('difficulty').value;
  const topics = parseTopics(document.getElementById('planTopics').value);
  const start = new Date(); start.setHours(12,0,0,0);
  const daysUntil = Math.max(1, Math.ceil((exam - start) / 86400000));
  const scheduleDays = Math.min(daysUntil, 14);
  const studyTopics = difficulty === 'hard' ? [...topics, ...topics.slice(0, Math.ceil(topics.length/2))] : topics;
  const dailyTasks = [];
  for (let i=0;i<scheduleDays;i++) {
    const date = new Date(start); date.setDate(start.getDate()+i);
    const topicStart = Math.floor(i * studyTopics.length / scheduleDays);
    const topicEnd = Math.max(topicStart + 1, Math.floor((i + 1) * studyTopics.length / scheduleDays));
    const topic = studyTopics.slice(topicStart, topicEnd).join(', ');
    const tasks = [];
    if (i === 0) tasks.push({kind:'study',title:'Старт и диагностика',desc:`Быстро оцени знания по предмету «${subject}» и отметь самые трудные вопросы.`,time:'10 мин'});
    if (i < studyTopics.length || i === 0) tasks.push({kind:'study',title:`Изучить: ${topic}`,desc: difficulty==='hard' ? 'Разбери теорию небольшими частями и выпиши вопросы.' : 'Прочитай конспект, выдели ключевые идеи и сделай короткую заметку.',time:`${Math.max(18,Math.round(hours*18))} мин`});
    if (i > 0) tasks.push({kind:'review',title:`Повторить: ${topics[(i-1)%topics.length]}`,desc:'Вспомни материал без конспекта, затем сверь ответы. Это интервальное повторение.',time:'8 мин'});
    if (i % 2 === 1 || i === scheduleDays-1) tasks.push({kind:'practice',title:`Практика по теме «${topics[i%topics.length]}»`,desc:'Реши задачи или ответь на вопросы. Ошибки добавь в список повторения.',time:`${Math.round(hours*10)} мин`});
    if (i % 3 === 2) tasks.push({kind:'review',title:'Короткая проверка пройденного',desc:'Пройди мини-тест по двум предыдущим темам и обнови список сложных вопросов.',time:'8 мин'});
    tasks.push({kind:'rest',title:'Перерыв и восстановление',desc:'Сделай паузу между учебными блоками, поешь, прогуляйся или займись любимым делом.',time:`${Math.min(30,15+Math.round(hours*2))} мин`});
    if (i === scheduleDays-1 && daysUntil <= 14) tasks.unshift({kind:'review',title:'Спокойное итоговое повторение',desc:'Посмотри только на опорные заметки и формулы. Не пытайся учить всё заново.',time:'20 мин'});
    dailyTasks.push({date,tasks});
  }
  const allTasks = dailyTasks.flatMap(day=>day.tasks);
  const dayMarkup = dailyTasks.map((day,index)=>`<article class="study-day"><div class="study-day-date"><span>ДЕНЬ ${index+1}</span><b>${escapeHTML(dateLabel(day.date))}</b></div><div class="study-day-tasks">${day.tasks.map(task=>`<label class="study-task task-${task.kind}"><input type="checkbox" class="study-task-check"><span class="task-checkmark"></span><span class="study-task-copy"><b>${escapeHTML(task.title)}</b><small>${escapeHTML(task.desc)}</small></span><em>${escapeHTML(task.time)}</em></label>`).join('')}</div></article>`).join('');
  const levelText = {easy:'уверенный',medium:'средний',hard:'начальный'}[difficulty];
  const extra = daysUntil > 14 ? `<p class="plan-window-note">До экзамена ${daysUntil} дней. Сейчас показаны первые 14 дней; оставшееся время можно использовать для повторения и пробных вариантов.</p>` : '';
  plannerOutput.innerHTML = `<div class="plan-result"><div class="plan-result-head"><span class="ai-spark">✦</span><div><h3>Твой план готов</h3><p>${escapeHTML(subject)} · экзамен ${escapeHTML(new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(exam))} · ${formatHours(hours)} в день</p></div></div><div class="plan-meta"><span>Уровень: ${levelText}</span><span>${topics.length} тем</span><span>${scheduleDays} дней в плане</span></div><div class="plan-progress"><div class="plan-progress-top"><span>Прогресс подготовки</span><strong id="planProgressText">0 из ${allTasks.length} · 0%</strong></div><div class="progress-track"><i id="planProgressBar" style="width:0%"></i></div></div>${extra}<div class="study-plan-days">${dayMarkup}</div><div class="plan-tip"><b>Подсказка StudyPlan:</b> сначала выполняй важные учебные блоки, между ними делай перерывы. Если день перегружен, перенеси практику на свободный день — не сокращай время на сон и отдых.</div><button type="button" class="button button-ghost full" id="resetPlanProgress">Сбросить отметки</button></div>`;
  updatePlanProgress();
  plannerOutput.querySelectorAll('.study-task-check').forEach(box=>box.addEventListener('change',updatePlanProgress));
  document.getElementById('resetPlanProgress').addEventListener('click',()=>{plannerOutput.querySelectorAll('.study-task-check').forEach(box=>box.checked=false);updatePlanProgress();});
}
function updatePlanProgress() {
  const checks = [...plannerOutput.querySelectorAll('.study-task-check')];
  if (!checks.length) return;
  const done = checks.filter(c=>c.checked).length;
  const percent = Math.round(done/checks.length*100);
  const text = document.getElementById('planProgressText');
  const bar = document.getElementById('planProgressBar');
  if (text) text.textContent = `${done} из ${checks.length} · ${percent}%`;
  if (bar) bar.style.width = `${percent}%`;
}
wizard.addEventListener('submit',event=>{event.preventDefault();if(wizardStep<3){if(validateWizardStep(wizardStep))showWizardStep(wizardStep+1);return;}if(validateWizardStep(3))generateStudyPlan();});
showWizardStep(1);

const modal = document.getElementById('eventModal');
const eventForm = document.getElementById('eventForm');
const toast = document.getElementById('toast');
function showToast(message) {
  toast.textContent = message; toast.classList.add('show');
  clearTimeout(showToast.timer); showToast.timer = setTimeout(()=>toast.classList.remove('show'),2600);
}
function openModal() {
  modal.classList.add('open'); modal.setAttribute('aria-hidden','false');
  const today = new Date(); const local = new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);
  document.getElementById('eventDate').value = local;
  document.getElementById('eventName').focus();
}
function openModalForDay(day) {
  openModal();
  const dates={ПН:'2026-11-18',ВТ:'2026-11-19',СР:'2026-11-20',ЧТ:'2026-11-21',ПТ:'2026-11-22',СБ:'2026-11-23',ВС:'2026-11-24'};
  document.getElementById('eventDate').value=dates[day] || document.getElementById('eventDate').value;
}
function closeModal() { modal.classList.remove('open'); modal.setAttribute('aria-hidden','true'); }
document.getElementById('addEventBtn').addEventListener('click',openModal);
document.getElementById('closeModal').addEventListener('click',closeModal);
modal.addEventListener('click',e=>{if(e.target===modal)closeModal()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});

const categoryMap = {
  class:{cls:'class-event',label:'Пары'}, deadline:{cls:'deadline-event',label:'Дедлайн'},
  exam:{cls:'exam-event',label:'Экзамен'}, sport:{cls:'sport-event',label:'Спорт'},
  personal:{cls:'personal-event',label:'Личное'}
};
let customEvents = [];
try { customEvents = JSON.parse(localStorage.getItem('studyplan-events') || '[]'); } catch(e) { customEvents=[]; }
customEvents.forEach((ev,i)=>{ if(!ev.id) ev.id=`legacy-${i}-${ev.date||'event'}`; });
function renderCustomEvents() {
  document.querySelectorAll('.calendar-day').forEach(day=>{
    day.querySelectorAll('.custom-event').forEach(el=>el.remove());
    const dayEvents = customEvents.filter(ev=>ev.day===day.dataset.day);
    dayEvents.forEach(ev=>{
      const meta = categoryMap[ev.category] || categoryMap.personal;
      const el=document.createElement('div');
      el.className=`cal-event ${meta.cls} custom-event`;
      const title=document.createElement('b'); title.textContent=(ev.done?'✓ ':'')+ev.name;
      if(ev.done) el.classList.add('event-completed');
      const small=document.createElement('small'); small.textContent=`${ev.time || 'Время не указано'} · ${ev.subject || meta.label}`;
      el.append(title,small); day.querySelector('.day-events').append(el);
    });
    const count=day.querySelectorAll('.cal-event').length;
    const level=count>=3?'Высокая':count===2?'Средняя':'Низкая';
    day.title=`${count} события · ${level} загруженность`;
    day.setAttribute('aria-label',day.title);
    const meter=day.querySelector('.day-load small');
    if(meter) meter.textContent=`${level} · ${count}`;
    const add=day.querySelector('.quick-add-cell');
    if(add) add.remove();
    const quick=document.createElement('button');
    quick.type='button'; quick.className='quick-add-cell'; quick.textContent='+ Добавить';
    quick.addEventListener('click',()=>openModalForDay(day.dataset.day));
    day.querySelector('.day-events').append(quick);
  });
  const count=12+customEvents.length;
  document.getElementById('taskCount').textContent=count;
  const load=Math.min(95,68+customEvents.length*4);
  document.getElementById('loadValue').textContent=load+'%';
  document.getElementById('loadBar').style.width=load+'%';
}
function dayForDate(dateStr) {
  const d=new Date(dateStr+'T12:00:00');
  const map=['ВС','ПН','ВТ','СР','ЧТ','ПТ','СБ'];
  return map[d.getDay()];
}
eventForm.addEventListener('submit',e=>{
  e.preventDefault();
  const date=document.getElementById('eventDate').value;
  const ev={
    name:document.getElementById('eventName').value.trim(),
    subject:document.getElementById('eventSubject').value.trim(),
    date, day:dayForDate(date), time:document.getElementById('eventTime').value,
    category:document.getElementById('eventCategory').value,
    priority:document.getElementById('eventPriority').value,
    description:document.getElementById('eventDescription').value.trim(), done:false
  };
  const repeat = document.getElementById('eventRepeat').checked;
  const occurrences = repeat ? 4 : 1;
  for(let i=0;i<occurrences;i++){ const dateObj=new Date(date+'T12:00:00'); dateObj.setDate(dateObj.getDate()+i*7); const nextDate=dateObj.toISOString().slice(0,10); customEvents.push({...ev,date:nextDate,day:dayForDate(nextDate),id:`ev-${Date.now()}-${i}`}); }
  document.getElementById('eventRepeat').checked=false;
  try { localStorage.setItem('studyplan-events',JSON.stringify(customEvents)); } catch(err) {}
  renderCustomEvents(); renderTaskHub(); closeModal(); eventForm.reset(); showToast(repeat ? 'Добавлено 4 повторяющихся занятия' : 'Событие добавлено в календарь');
});
renderCustomEvents();

// Task hub: completion, filters, search, weekly productivity and CSV export.
const demoTasks = [
  {id:'demo-math',name:'Подготовить конспект',subject:'Математика',date:'2026-12-02',time:'13:00',priority:'Срочно',done:false},
  {id:'demo-econ',name:'Повторить лекцию 4',subject:'Экономика',date:'2026-12-02',time:'17:00',priority:'Важно',done:true},
  {id:'demo-history',name:'Собрать материалы к реферату',subject:'История Казахстана',date:'2026-12-03',time:'12:00',priority:'Важно',done:false}
];
let demoDone = {};
try { demoDone = JSON.parse(localStorage.getItem('studyplan-demo-done') || '{}'); } catch(e) { demoDone={}; }
const taskList = document.getElementById('taskList');
const taskSearch = document.getElementById('taskSearch');
const subjectFilter = document.getElementById('subjectFilter');
const priorityFilter = document.getElementById('priorityFilter');
function allTasksForHub(){
  return [...demoTasks.map(t=>({...t,done:!!demoDone[t.id],demo:true})),...customEvents.map((e,i)=>({...e,id:e.id||`custom-${i}`,demo:false}))];
}
function renderTaskHub(){
  if(!taskList) return;
  const all=allTasksForHub();
  const q=(taskSearch.value||'').trim().toLocaleLowerCase('ru');
  const filtered=all.filter(t=>{
    const subjectOk=subjectFilter.value==='all'||(t.subject||'').toLocaleLowerCase('ru').includes(subjectFilter.value.toLocaleLowerCase('ru'));
    const priorityOk=priorityFilter.value==='all'||t.priority===priorityFilter.value;
    const searchOk=!q||`${t.name} ${t.subject||''} ${t.description||''}`.toLocaleLowerCase('ru').includes(q);
    return subjectOk&&priorityOk&&searchOk;
  }).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.time||'').localeCompare(b.time||''));
  taskList.innerHTML='';
  if(!filtered.length){const empty=document.createElement('p');empty.className='task-empty';empty.textContent='Задачи не найдены. Измени фильтры или добавь событие.';taskList.append(empty);}
  filtered.forEach(t=>{
    const row=document.createElement('label');row.className='task-row'+(t.done?' is-done':'');
    const check=document.createElement('input');check.type='checkbox';check.checked=!!t.done;check.setAttribute('aria-label',`Отметить: ${t.name}`);
    check.addEventListener('change',()=>{
      if(t.demo){demoDone[t.id]=check.checked;try{localStorage.setItem('studyplan-demo-done',JSON.stringify(demoDone));}catch(e){}}
      else {const item=customEvents.find(x=>x.id===t.id);if(item)item.done=check.checked;try{localStorage.setItem('studyplan-events',JSON.stringify(customEvents));}catch(e){}renderCustomEvents();}
      renderTaskHub();
    });
    const copy=document.createElement('span');copy.className='task-row-copy';
    const title=document.createElement('b');title.textContent=t.name;
    const meta=document.createElement('small');
    const date=t.date?new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'}).format(new Date(t.date+'T12:00:00')):'';
    meta.textContent=[t.subject||'Без предмета',date,t.time].filter(Boolean).join(' · ');
    copy.append(title,meta);
    const priority=document.createElement('em');priority.className='task-priority '+(t.priority==='Срочно'?'urgent':t.priority==='Важно'?'important':'movable');priority.textContent=t.priority||'Обычная';
    row.append(check,copy,priority);taskList.append(row);
  });
  const weekTasks=all.filter(t=>t.date>='2026-11-30'&&t.date<='2026-12-06');
  const done=weekTasks.filter(t=>t.done).length, total=weekTasks.length, percent=total?Math.round(done/total*100):0;
  document.getElementById('weeklyDone').textContent=`${done} / ${total}`;
  document.getElementById('weeklyPercent').textContent=percent+'%';
  document.getElementById('productivityRing').style.setProperty('--progress',percent+'%');
  const days=['ПН','ВТ','СР','ЧТ','ПТ','СБ','ВС'];
  const bars=document.getElementById('weeklyBars');
  bars.innerHTML=days.map((day,i)=>{const date=new Date('2026-11-30T12:00:00');date.setDate(date.getDate()+i);const key=date.toISOString().slice(0,10);const todays=all.filter(t=>t.date===key);const ratio=todays.length?Math.round(todays.filter(t=>t.done).length/todays.length*100):0;return `<span style="--bar:${Math.max(8,ratio)}%"><i></i><small>${day}</small></span>`;}).join('');
}
[taskSearch,subjectFilter,priorityFilter].forEach(el=>el.addEventListener(el===taskSearch?'input':'change',renderTaskHub));
document.getElementById('exportScheduleBtn').addEventListener('click',()=>{
  const taskRows=allTasksForHub().map(t=>[t.name,t.subject||'',t.date||'',t.time||'',t.priority||'',t.done?'Да':'Нет',t.description||'']);
  const calendarRows=[...document.querySelectorAll('.calendar-day .cal-event:not(.custom-event)')].map(el=>{
    const day=el.closest('.calendar-day');
    const dayNumber=day?.querySelector('.day-heading strong')?.textContent||'';
    const dateLabel=dayNumber==='30'?'30.11.2026':`${dayNumber.padStart(2,'0')}.12.2026`;
    return [el.querySelector('b')?.childNodes[0]?.textContent?.trim()||el.querySelector('b')?.textContent?.trim()||'Событие','',dateLabel,el.querySelector('small')?.textContent?.split('·')[0]?.trim()||'', '', '', ''];
  });
  const rows=[['Задача / событие','Предмет','Дата','Время','Приоритет','Выполнено','Описание'],...calendarRows,...taskRows];
  const csv='\ufeff'+rows.map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n');
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='studyplan-raspisanie.csv';document.body.append(a);a.click();a.remove();URL.revokeObjectURL(url);showToast('Расписание экспортировано в CSV');
});
renderTaskHub();

document.querySelectorAll('.side-link').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('.side-link').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  const name=btn.dataset.dash;
  if(name==='ИИ-план'){location.hash='#planner';return;}
  const title=document.getElementById('dashTitle');
  const descriptions={
    'Календарь':'Хорошего дня, Алёна! ✦',
    'Задачи':'Твои задачи на контроле ✓',
    'Экзамены':'Подготовка идёт по плану ✦',
    'Статистика':'Посмотрим на твой прогресс ↗',
    'Настройки':'Настрой StudyPlan под себя ⚙'
  };
  title.textContent=descriptions[name]||name;
  const destinations={'Календарь':'.calendar-panel','Задачи':'#taskHubTitle','Экзамены':'.upcoming-panel','Статистика':'.productivity-card'};
  if(destinations[name]) document.querySelector(destinations[name]).scrollIntoView({behavior:'smooth',block:'center'});
  else showToast('Настройки профиля появятся в следующей версии.');
}));
let selectedDay='СР';
const calendar=document.getElementById('weekCalendar');
function setCalendarView(view){
  calendar.classList.remove('view-day','view-month');
  if(view==='day') calendar.classList.add('view-day');
  if(view==='month') calendar.classList.add('view-month');
  document.querySelectorAll('.view-switch button').forEach(btn=>{
    const active=btn.dataset.view===view;
    btn.classList.toggle('selected',active);
    btn.setAttribute('aria-pressed',String(active));
  });
  document.querySelectorAll('.calendar-day').forEach(day=>day.classList.toggle('is-selected',day.dataset.day===selectedDay));
}
document.querySelectorAll('.calendar-day').forEach(day=>day.addEventListener('click',e=>{
  if(e.target.closest('button')) return;
  selectedDay=day.dataset.day;
  document.querySelectorAll('.calendar-day').forEach(d=>d.classList.toggle('is-selected',d.dataset.day===selectedDay));
}));
document.querySelectorAll('.view-switch button').forEach(btn=>btn.addEventListener('click',()=>setCalendarView(btn.dataset.view)));
setCalendarView(window.matchMedia('(max-width:560px)').matches ? 'day' : 'week');
document.getElementById('moveTaskBtn').addEventListener('click',()=>{
  const wed=document.querySelector('.calendar-day[data-day="СР"]');
  const task=[...wed.querySelectorAll('.cal-event')].find(el=>el.textContent.includes('Презентация'));
  if(task){
    task.remove();
    const thu=document.querySelector('.calendar-day[data-day="ЧТ"] .day-events');
    const moved=document.createElement('div'); moved.className='cal-event deadline-event';
    moved.innerHTML='<b>Презентация</b><small>16:00 · Перенесено с среды</small>';
    thu.insertBefore(moved,thu.querySelector('.quick-add-cell'));
    renderCustomEvents();
    document.getElementById('overloadCallout').innerHTML='<div class="overload-icon">✓</div><div class="overload-copy"><strong>Нагрузка стала равномернее</strong><p>Презентация перенесена на четверг, 16:00. В среду осталось два дедлайна.</p></div>';
    showToast('Презентация перенесена на четверг');
  }
});

document.getElementById('contactForm').addEventListener('submit',e=>{
  e.preventDefault();
  const email=document.getElementById('contactEmail');
  if(!email.checkValidity()){email.reportValidity();return;}
  document.getElementById('contactFeedback').textContent='Спасибо! Форма успешно проверена в демо-режиме.';
  e.target.reset();
});
