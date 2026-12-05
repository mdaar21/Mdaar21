// The book's two programmes with an app-style set logger, saved in this browser, and the progress tab.
export const TRAINING_KEY = 'mdaar_training_v1';
export const REST_KEY = 'mdaar_rest_deadline';
const n = value => value == null || String(value).trim() === '' ? NaN : Number(String(value).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/٫/g,'.'));
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
export function dayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function validDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}
export function dayDistance(from, to) {
  if (!validDay(from) || !validDay(to)) throw new RangeError('Invalid calendar date');
  return Math.round((Date.parse(`${to}T12:00:00Z`)-Date.parse(`${from}T12:00:00Z`))/86400000);
}
export function programmeDay(start, date) { return ((dayDistance(start,date)%7)+7)%7; }
/** One set. RIR is optional: the logger asks only for the weight and the reps (or seconds). */
export function validateSet(input, timed = false) {
  const weight = n(input.weight), reps = n(input.reps), seconds = n(input.seconds);
  const rir = input.rir == null || String(input.rir).trim() === '' ? null : n(input.rir);
  if (!Number.isFinite(weight) || weight < 0 || weight > 500) throw new RangeError('الوزن من 0 إلى 500 كجم.');
  if (rir !== null && (!Number.isFinite(rir) || !Number.isInteger(rir) || rir < 0 || rir > 10)) throw new RangeError('RIR عدد صحيح من 0 إلى 10.');
  if (timed) {
    if (!Number.isFinite(seconds) || !Number.isInteger(seconds) || seconds < 1 || seconds > 600) throw new RangeError('المدة من 1 إلى 600 ثانية.');
    return {weight, reps:0, rir, seconds};
  }
  if (!Number.isFinite(reps) || !Number.isInteger(reps) || reps < 1 || reps > 100) throw new RangeError('التكرارات عدد صحيح من 1 إلى 100.');
  return {weight,reps,rir,seconds:0};
}
export function diarySummary(diary, end = dayKey(), days = 7) {
  const rows = [];
  for (let ago = days-1; ago >= 0; ago--) {
    const date = new Date(`${end}T12:00:00Z`); date.setUTCDate(date.getUTCDate()-ago);
    const key = date.toISOString().slice(0,10);
    const raw = Array.isArray(diary?.[key]) ? diary[key] : [];
    const entries = raw.filter(x => x && ['k','p','c','f'].every(k=>Number.isFinite(x[k])&&x[k]>=0));
    rows.push({date:key,logged:entries.length>0,kcal:entries.reduce((s,x)=>s+x.k,0),protein:entries.reduce((s,x)=>s+x.p,0)});
  }
  const logged = rows.filter(r=>r.logged);
  return {rows,loggedDays:logged.length,averageKcal:logged.length?logged.reduce((s,r)=>s+r.kcal,0)/logged.length:null,averageProtein:logged.length?logged.reduce((s,r)=>s+r.protein,0)/logged.length:null};
}
export function exerciseHistory(logs, exercise) {
  const grouped = new Map();
  for (const log of logs.filter(x=>x.exercise===exercise)) {
    const key = `${log.date}|${log.variant}`;
    const current = grouped.get(key) || {date:log.date,variant:log.variant,sets:0,volume:0,maxWeight:0,reps:0,seconds:0};
    current.sets++; current.volume+=log.weight*log.reps; current.maxWeight=Math.max(current.maxWeight,log.weight); current.reps+=log.reps; current.seconds+=log.seconds;
    grouped.set(key,current);
  }
  return [...grouped.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function adherence(data, state, end = dayKey()) {
  const programme=data.programs[state.program];
  if (!programme || !validDay(state.startDate)) return {scheduled:0,completed:0,partial:0};
  let scheduled=0,completed=0,partial=0;
  for (let ago=6;ago>=0;ago--) {
    const d=new Date(`${end}T12:00:00Z`);d.setUTCDate(d.getUTCDate()-ago);const date=d.toISOString().slice(0,10);
    if (date<state.startDate) continue;
    const index=programmeDay(state.startDate,date),day=programme.days[index];if(day.rest)continue;scheduled++;
    const logs=state.logs.filter(x=>x.date===date&&x.program===state.program&&x.dayIndex===index);
    const complete=day.exercises.every(id=>Array.from({length:data.exercises[id].sets},(_,i)=>i).every(setIndex=>logs.some(x=>x.exercise===id&&x.setIndex===setIndex)));
    if(complete)completed++;else if(logs.length)partial++;
  }
  return {scheduled,completed,partial};
}
const validProgramDay = (data, program, dayIndex) => ['4','5'].includes(program) && Number.isInteger(dayIndex) && dayIndex >= 0 && dayIndex <= 6 && !data.programs[program].days[dayIndex].rest;
export function cleanState(raw, data, today = dayKey()) {
  const safe = {program:'4',startDate:today,logs:[],measurements:[],equipment:'all',experience:'beginner',sessions:[],active:null,choice:{}};
  if (!raw || typeof raw !== 'object') return safe;
  if (['4','5'].includes(raw.program)) safe.program=raw.program;
  if (validDay(raw.startDate)) safe.startDate=raw.startDate;
  if (['all','machine','dumbbell','barbell','cable','bodyweight'].includes(raw.equipment)) safe.equipment=raw.equipment;
  if (['beginner','experienced'].includes(raw.experience)) safe.experience=raw.experience;
  if (Array.isArray(raw.logs)) safe.logs=raw.logs.slice(-10000).filter(x=> {
    if(!x||!validDay(x.date)||!['4','5'].includes(x.program)||!Number.isInteger(x.dayIndex)||x.dayIndex<0||x.dayIndex>6||typeof x.exercise!=='string'||!own(data.exercises,x.exercise)||typeof x.variant!=='string'||x.variant.length>100||!Number.isInteger(x.setIndex)||x.setIndex<0||x.setIndex>=data.exercises[x.exercise].sets)return false;
    try {validateSet(x,Boolean(data.exercises[x.exercise].seconds));return true;}catch{return false;}
  }).map(x=>{
    const log={date:x.date,program:x.program,dayIndex:x.dayIndex,exercise:x.exercise,setIndex:x.setIndex,variant:x.variant,...validateSet(x,Boolean(data.exercises[x.exercise].seconds))};
    if(Number.isFinite(x.at))log.at=x.at;
    return log;
  });
  if (Array.isArray(raw.measurements)) safe.measurements=raw.measurements.slice(-1000).filter(x=>x&&validDay(x.date)&&Number.isFinite(x.waist)&&x.waist>=30&&x.waist<=250).map(x=>({date:x.date,waist:x.waist}));
  // A finished workout: which day, and when it started and ended (at most 12 hours)
  if (Array.isArray(raw.sessions)) safe.sessions=raw.sessions.slice(-2000).filter(s=>s&&validDay(s.date)&&validProgramDay(data,s.program,s.dayIndex)&&Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.end>=s.start&&s.end-s.start<=12*3600000).map(s=>({date:s.date,program:s.program,dayIndex:s.dayIndex,start:s.start,end:s.end}));
  const a=raw.active;
  if (a&&validDay(a.date)&&validProgramDay(data,a.program,a.dayIndex)&&Number.isFinite(a.start)) safe.active={date:a.date,program:a.program,dayIndex:a.dayIndex,start:a.start};
  // The movement picked for each exercise: the book's own or its printed alternative
  if (raw.choice&&typeof raw.choice==='object') for (const [id,name] of Object.entries(raw.choice)) {
    if (!own(data.exercises,id)||typeof name!=='string') continue;
    const ex=data.exercises[id];
    if ([ex.en,...ex.alternatives.map(v=>v.name)].includes(name)) safe.choice[id]=name;
  }
  return safe;
}
/** The programme's training days, without the rest days. */
export function trainingDays(programme) { return programme.days.map((day,index)=>({day,index})).filter(x=>!x.day.rest); }
/** The day to open: the running workout, today's if something was logged today, else the one after the last workout. */
export function suggestedDay(data, state, today = dayKey()) {
  const days=trainingDays(data.programs[state.program]);
  if (state.active&&state.active.program===state.program) return state.active.dayIndex;
  let last=null;
  for (const x of state.logs) if (x.program===state.program&&(!last||x.date>=last.date)) last=x;
  for (const s of state.sessions) if (s.program===state.program&&(!last||s.date>last.date)) last=s;
  if (!last) return days[0].index;
  if (last.date===today) return last.dayIndex;
  const at=days.findIndex(x=>x.index===last.dayIndex);
  return days[(at+1)%days.length].index;
}
/** The last earlier workout of this exercise in this movement, set by set. */
export function previousSets(logs, exercise, variant, before) {
  const earlier=logs.filter(x=>x.exercise===exercise&&x.variant===variant&&x.date<before);
  if (!earlier.length) return [];
  const date=earlier.reduce((latest,x)=>x.date>latest?x.date:latest,'');
  const sets=[];for (const x of earlier) if (x.date===date) sets[x.setIndex]=x;
  return sets;
}
/** Minutes, sets and lifted kilos of one workout. */
export function workoutTotals(logs, sessions = []) {
  return {
    minutes:Math.round(sessions.reduce((sum,s)=>sum+(s.end-s.start),0)/60000),
    sets:logs.length,
    volume:Math.round(logs.reduce((sum,x)=>sum+x.weight*x.reps,0)),
  };
}
const escape = value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kilos = value => String(Math.round(value*100)/100);
const clock = seconds => { const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60,two=x=>String(x).padStart(2,'0'); return h?`${h}:${two(m)}:${two(s)}`:`${two(m)}:${two(s)}`; };
// Short day names for the day buttons; the book's full names stay in the data
const shortNames={'Upper A':['علوي 1','Upper 1'],'Lower A':['سفلي 1','Lower 1'],'Upper B':['علوي 2','Upper 2'],'Lower B':['سفلي 2','Lower 2'],Push:['دفع','Push'],Pull:['سحب','Pull'],Legs:['أرجل','Legs'],Upper:['علوي','Upper'],Lower:['سفلي','Lower']};
/** Arabic counted nouns: مجموعة واحدة، مجموعتين، 3–10 مجموعات، 11 مجموعة فأكثر. */
export function countAr(count, [one, two, few, many]) {
  if (count === 1) return one;
  if (count === 2) return two;
  const tail = count % 100;
  return `${count.toLocaleString('en')} ${tail >= 3 && tail <= 10 ? few : many}`;
}
const words={sets:['مجموعة واحدة','مجموعتين','مجموعات','مجموعة'],minutes:['دقيقة واحدة','دقيقتين','دقائق','دقيقة'],exercises:['تمرين واحد','تمرينين','تمارين','تمرين']};
const countEn=(count,word)=>`${count.toLocaleString('en')} ${word}${count===1?'':'s'}`;
const tickIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

async function mountTraining() {
  const bridge=window.Mdaar,host=document.getElementById('t-training'),progress=document.getElementById('t-progress');
  if(!bridge||!host||!progress||host.dataset.trainingReady)return;
  host.dataset.trainingReady='loading';
  let data;
  try {const response=await fetch('/data/training-programs.json');if(!response.ok)throw new Error();data=await response.json();}
  catch {host.textContent='تعذر تحميل البرنامج. أعد المحاولة بعد التحقق من الاتصال.';delete host.dataset.trainingReady;return;}
  let state=cleanState(bridge.load(TRAINING_KEY,null),data);
  let pendingDraft=null,view='today',finished=null,restWasRunning=false;
  const pictures=new Set();
  const english=()=>bridge.getLanguage?.()==='en';
  const L=(ar,en)=>english()?en:ar;
  const short=day=>(shortNames[day.en]||[day.name,day.en])[english()?1:0];
  const dayLogs=(date,program,dayIndex)=>state.logs.filter(x=>x.date===date&&x.program===program&&x.dayIndex===dayIndex);
  function save(draft) {
    let saved=false;
    try { saved=bridge.save(TRAINING_KEY,draft)===true; } catch { saved=false; }
    if(saved){state=draft;pendingDraft=null;return true;}
    pendingDraft=draft;storageFailure();return false;
  }
  function storageFailure(element=host.querySelector('#training-status')) {
    if(!element)return;
    element.textContent=L('ما انحفظ التغيير. مساحة المتصفح ممتلئة أو مقفلة؛ لا تقفل الصفحة قبل ما تعيد المحاولة.','Not saved. Browser storage is full or blocked; retry before closing the page.');
    element.setAttribute('role','alert');
    const button=document.createElement('button');button.type='button';button.className='wk-link';button.dataset.trainingRetry='';button.textContent=L('أعد الحفظ','Retry saving');element.append(' ',button);
  }
  function retryPending() {
    if(!pendingDraft)return;
    if(save(pendingDraft)){render();renderProgress();bridge.announce(L('انحفظ.','Saved.'));}
    else{const measurement=progress.querySelector('#measurement-status');if(measurement)storageFailure(measurement);}
  }
  // A workout left open on an earlier day closes at its last logged set
  function closeStale() {
    const a=state.active;if(!a||a.date===dayKey())return;
    const logs=dayLogs(a.date,a.program,a.dayIndex),last=Math.max(a.start,...logs.map(x=>x.at||0));
    const end=Math.min(last,a.start+4*3600000);
    save({...state,active:null,sessions:logs.length?[...state.sessions,{date:a.date,program:a.program,dayIndex:a.dayIndex,start:a.start,end}]:state.sessions});
  }
  closeStale();
  let selectedDay=suggestedDay(data,state);
  // The rest bar sits on the page itself: the tab's entry animation would otherwise pin it inside the tab
  const restBar=document.createElement('div');restBar.className='wk-rest';restBar.hidden=true;document.body.append(restBar);

  // The progress tab keeps its tables; its English comes from this list
  const originalText=new WeakMap();
  const translations={
    'أرقامك، في سياقها':'Your numbers, in context','متوسط السعرات':'Average calories','متوسط البروتين':'Average protein','جلسات مكتملة':'Completed sessions','آخر وزن مسجل':'Latest weight',
    'اتجاه الوزن':'Weight trend','جدول الوزن القابل للقراءة':'Accessible weight table','التاريخ':'Date','الوزن':'Weight',
    'الغذاء خلال الأسبوع':'This week’s food log','الأيام غير المسجلة تظهر —، ولا تُحسب صفراً':'Missing days show — and are not counted as zero',
    'اليوم':'Date','السعرات':'Calories','البروتين، جم':'Protein, g','تاريخ أداء التمرين':'Exercise history','الحركة':'Exercise',
    'المجموعات':'Sets','أعلى كجم':'Maximum kg','التكرارات / ثوانٍ':'Repetitions / seconds','الحجم، كجم×تكرار':'Volume, kg × reps','محيط الخصر':'Waist measurements','الخصر، سم':'Waist, cm','حفظ القياس':'Save measurement',
    'لا توجد قياسات بعد.':'No measurements yet.','لا توجد مجموعات مسجلة لهذه الحركة.':'No logged sets for this exercise.',
    'سجّل وزنين على الأقل لرسم الاتجاه.':'Log at least two weights to show a trend.',
    'قِس في ظروف متشابهة. القياس للمتابعة الشخصية ولا يقدم تقييماً طبياً.':'Measure under similar conditions. These measurements track personal progress, not medical status.',
  };
  for(const ex of Object.values(data.exercises))translations[ex.name]=ex.en;
  function applyLanguage() {
    const en=english(),walker=document.createTreeWalker(progress,NodeFilter.SHOW_TEXT);let node;
    while((node=walker.nextNode())) {
      if(['SCRIPT','STYLE'].includes(node.parentElement?.tagName))continue;
      const original=originalText.get(node)??node.nodeValue;originalText.set(node,original);
      const clean=original.trim(),translated=translations[clean];
      node.nodeValue=en&&translated?original.replace(clean,translated):original;
    }
  }
  window.addEventListener('mdaar:language',()=>{render();applyLanguage();});
  const dateName=date=>new Intl.DateTimeFormat(english()?'en-GB':'ar-u-nu-latn-ca-gregory',{weekday:'long',day:'numeric',month:'long'}).format(new Date(`${date}T12:00:00`));

  function render() {
    host.innerHTML=`<div class="wk">
      <div class="wk-top"><h1>${L('التمارين','Training')}</h1>
        <div class="wk-seg" role="group" aria-label="${L('العرض','View')}"><button type="button" data-wk-view="today" aria-pressed="${view==='today'}">${L('تمرين اليوم','Today')}</button><button type="button" data-wk-view="history" aria-pressed="${view==='history'}">${L('السجل','Log')}</button></div></div>
      <p id="training-status" class="wk-status" role="status" aria-live="polite"></p>
      ${view==='today'?todayView():historyView()}
    </div>`;
    restBar.innerHTML=`<span>${L('راحة','Rest')}</span><strong id="wk-rest-time" role="timer">00:00</strong><button type="button" data-rest-add="-15" aria-label="${L('أنقص 15 ثانية','15 seconds less')}">−15</button><button type="button" data-rest-add="15" aria-label="${L('زد 15 ثانية','15 seconds more')}">+15</button><button type="button" data-rest-skip>${L('تخطَّ','Skip')}</button>`;
    restBar.classList.remove('is-over');
    if(pendingDraft)storageFailure();
    tick();
  }
  function planBar() {
    const active=state.active,days=trainingDays(data.programs[state.program]),today=dayKey();
    return `<div class="wk-plan">
      ${active?'':`<div class="wk-programs" role="group" aria-label="${L('البرنامج','Programme')}">${['4','5'].map(p=>`<button type="button" data-wk-program="${p}" aria-pressed="${state.program===p}">${L(`${p} أيام`,`${p} days`)}</button>`).join('')}</div>`}
      <div class="wk-days" role="group" aria-label="${L('اختر تمرينك','Choose your workout')}">${days.map(({day,index})=>{
        const done=dayLogs(today,state.program,index).length>0,locked=active&&active.dayIndex!==index;
        return `<button type="button" data-wk-day="${index}" aria-pressed="${index===selectedDay}" ${locked?'aria-disabled="true"':''}><b>${escape(short(day))}</b><small>${done?L('مسجّل اليوم','Logged today'):L(countAr(day.exercises.length,words.exercises),countEn(day.exercises.length,'exercise'))}</small></button>`;}).join('')}</div>
    </div>`;
  }
  function sessionBar() {
    const day=data.programs[state.program].days[selectedDay],active=state.active&&state.active.dayIndex===selectedDay&&state.active.program===state.program;
    const started=dayLogs(dayKey(),state.program,selectedDay).length>0,count=day.exercises.length;
    return `<div class="wk-bar${active?' is-live':''}"><div><h2>${escape(english()?day.en:day.name)}</h2><p>${L(`${countAr(count,words.exercises)} · 3 مجموعات لكل تمرين · راحة 90 ثانية`,`${countEn(count,'exercise')} · 3 sets each · 90 s rest`)}</p></div>
      ${active?`<div class="wk-clock"><span class="wk-clock-time" id="wk-clock" role="timer" aria-label="${L('مدة التمرين','Workout time')}">00:00</span><button type="button" class="wk-btn" data-wk-finish>${L('إنهاء التمرين','Finish workout')}</button></div>`
        :`<button type="button" class="wk-btn wk-btn-main" data-wk-start>${started?L('كمّل التمرين','Continue workout'):L('ابدأ التمرين','Start workout')}</button>`}</div>`;
  }
  function todayView() {
    const day=data.programs[state.program].days[selectedDay],today=dayKey();
    return `${planBar()}
      <section class="wk-session" aria-label="${escape(day.name)}">${sessionBar()}
        ${finished?`<div class="wk-done" role="status"><b>${L('انحفظ تمرينك','Workout saved')}</b><span>${finishedLine(finished)}</span><button type="button" class="wk-link" data-wk-view="history">${L('افتح السجل','Open the log')}</button></div>`:''}
        <div class="wk-list">${day.exercises.map(id=>card(id,today)).join('')}</div>
      </section>
      <details class="wk-guide"><summary>${L('قبل تبدأ: التسخين والوزن المناسب','Before you start: warm-up and load')}</summary>
        <p>${L('سخّن 5 دقائق مشي سريع أو دراجة خفيفة، حرّك كتوفك، وبعدها مجموعة أو ثنتين خفيفة قبل أول تمرين ثقيل. مجموعات التسخين ما تنسجل.','Warm up for 5 minutes of brisk walking or light cycling, move your shoulders, then do one or two light sets before the first heavy exercise. Warm-up sets are not logged.')}</p>
        <p>${L('اختر وزن تقدر تكمل فيه 8 إلى 12 تكرار بحركة نظيفة، ويبقى عندك تكرار إلى 3 تقدر تسويها. إذا كملت 12 في كل المجموعات، زد الوزن أقل زيادة ممكنة المرة الجاية.','Pick a weight you can lift for 8 to 12 clean reps with 1 to 3 reps left in you. When you reach 12 on every set, add the smallest step next time.')}</p>
        <p>${L('تحت «آخر مرة» تشوف أرقامك من آخر تمرين، وإذا ضغطت ✓ والخانة فاضية ينحفظ نفس الرقم.','“Last time” shows your numbers from your last workout. Tap ✓ with an empty box to log the same number again.')}</p></details>
      <p class="wk-safe">${L('البرنامج من الكتاب وليس وصفة لك أنت. تعلّم الحركة مع مدرب، ووقّف فورًا إذا حسيت بألم حاد أو دوخة.','The programme comes from the book and is not personal advice. Learn each movement with a coach, and stop at once if you feel sharp pain or dizziness.')}</p>`;
  }
  function finishedLine(f) {
    const parts=[L(countAr(f.minutes,words.minutes),`${f.minutes} min`),L(countAr(f.sets,words.sets),countEn(f.sets,'set'))];
    if(f.volume)parts.push(L(`${f.volume.toLocaleString('en')} كجم رفعتها`,`${f.volume.toLocaleString('en')} kg lifted`));
    return parts.join(' · ');
  }
  function variantOf(id) {
    const ex=data.exercises[id],names=[ex.en,...ex.alternatives.map(v=>v.name)];
    return names.includes(state.choice[id])?state.choice[id]:ex.en;
  }
  function card(id,today) {
    const ex=data.exercises[id],timed=Boolean(ex.seconds),variant=variantOf(id),names=[ex.en,...ex.alternatives.map(v=>v.name)];
    const logged=dayLogs(today,state.program,selectedDay).filter(x=>x.exercise===id),before=previousSets(state.logs,id,variant,today);
    const target=`<span dir="ltr">${ex.sets} × ${timed?`${ex.seconds[0]}–${ex.seconds.at(-1)}`:`${ex.repRange[0]}–${ex.repRange[1]}`}</span>${timed?` ${L('ثانية','s')}`:''}`;
    const rows=Array.from({length:ex.sets},(_,i)=>{
      const log=logged.find(x=>x.setIndex===i),last=before[i];
      const lastText=last?(timed?`${last.seconds} ${L('ث','s')}`:`${kilos(last.weight)} × ${last.reps}`):'—';
      const second=timed?{name:'seconds',value:log?.seconds,hint:last?.seconds??ex.seconds[i]??''}:{name:'reps',value:log?.reps,hint:last?.reps??ex.printedReps?.[i]??''};
      return `<div class="wk-row${log?' is-done':''}" data-wk-row="${id}" data-set="${i}"><span class="wk-n">${i+1}</span><span class="wk-last">${lastText}</span>
        ${timed?'':`<input class="wk-in" name="weight" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${log?kilos(log.weight):''}" placeholder="${last?kilos(last.weight):''}" aria-label="${L(`الوزن بالكيلو، مجموعة ${i+1}`,`Weight in kg, set ${i+1}`)}">`}
        <input class="wk-in${timed?' wk-wide':''}" name="${second.name}" inputmode="numeric" autocomplete="off" enterkeyhint="done" value="${second.value??''}" placeholder="${escape(second.hint)}" aria-label="${timed?L(`الثواني، مجموعة ${i+1}`,`Seconds, set ${i+1}`):L(`التكرارات، مجموعة ${i+1}`,`Reps, set ${i+1}`)}">
        <button type="button" class="wk-tick" data-wk-tick aria-pressed="${Boolean(log)}" aria-label="${log?L(`ألغِ تسجيل المجموعة ${i+1}`,`Unlog set ${i+1}`):L(`سجّل المجموعة ${i+1}`,`Log set ${i+1}`)}">${tickIcon}</button></div>`;
    }).join('');
    const shown=pictures.has(id)&&ex.image&&/^\/assets\/exercises\/[a-z0-9-]+\.png$/.test(ex.image.src);
    return `<article class="wk-ex${logged.length>=ex.sets?' is-done':''}" data-wk-ex="${id}">
      <div class="wk-ex-head"><div>${english()?`<h3>${escape(variant)}</h3><p>${target}</p>`:`<h3>${escape(ex.name)}</h3><p><bdi lang="en">${escape(variant)}</bdi> · ${target}</p>`}</div>${ex.image?`<button type="button" class="wk-link" data-wk-pic="${id}" aria-expanded="${Boolean(shown)}">${shown?L('أخفِ الصورة','Hide picture'):L('الصورة','Picture')}</button>`:''}</div>
      ${names.length>1?`<div class="wk-swap" role="group" aria-label="${L('الحركة اللي بتسويها','The movement you will do')}">${names.map(name=>`<button type="button" data-wk-swap="${id}" data-name="${escape(name)}" aria-pressed="${name===variant}"><bdi lang="en">${escape(name)}</bdi></button>`).join('')}</div>`:''}
      ${shown?`<figure class="wk-pic"><img src="${escape(ex.image.src)}" width="${ex.image.width}" height="${ex.image.height}" loading="lazy" decoding="async" alt="${L(`بطاقة ${escape(ex.en)} من الكتاب`,`The ${escape(ex.en)} card from the book`)}"><figcaption>${L(`من الكتاب · صفحة ${ex.image.sourcePage}`,`From the book · page ${ex.image.sourcePage}`)}</figcaption></figure>`:''}
      <div class="wk-sets"><div class="wk-row wk-head" aria-hidden="true"><span>#</span><span>${L('آخر مرة','Last time')}</span>${timed?`<span class="wk-wide">${L('ثانية','Sec')}</span>`:`<span>${L('كجم','kg')}</span><span>${L('تكرار','Reps')}</span>`}<span></span></div>${rows}</div>
    </article>`;
  }
  function historyView() {
    const groups=new Map();
    for (const x of state.logs) {
      const key=`${x.date}|${x.program}|${x.dayIndex}`;
      if(!groups.has(key))groups.set(key,{date:x.date,program:x.program,dayIndex:x.dayIndex,logs:[]});
      groups.get(key).logs.push(x);
    }
    const list=[...groups.values()].sort((a,b)=>b.date.localeCompare(a.date)||(b.logs.at(-1).at||0)-(a.logs.at(-1).at||0)).slice(0,60);
    if(!list.length)return `<div class="wk-empty"><b>${L('السجل فاضي','Your log is empty')}</b><p>${L('أول ما تضغط ✓ على مجموعة، تلقاها هنا بتاريخها.','Tap ✓ on your first set and it appears here with its date.')}</p><button type="button" class="wk-btn wk-btn-main" data-wk-view="today">${L('روح لتمرين اليوم','Go to today')}</button></div>`;
    const best=new Map();
    for (const x of state.logs) {
      if(x.seconds)continue;
      const key=`${x.exercise}|${x.variant}`,top=best.get(key);
      if(!top||x.weight>top.weight||(x.weight===top.weight&&x.reps>top.reps))best.set(key,x);
    }
    return `<section class="wk-history" aria-label="${L('تمارينك السابقة','Your past workouts')}">${list.map(g=>{
      const day=data.programs[g.program].days[g.dayIndex],sessions=state.sessions.filter(s=>s.date===g.date&&s.program===g.program&&s.dayIndex===g.dayIndex),totals=workoutTotals(g.logs,sessions);
      const order=[...new Set([...day.exercises,...g.logs.map(x=>x.exercise)])].filter(id=>g.logs.some(x=>x.exercise===id));
      const parts=[L(countAr(totals.sets,words.sets),countEn(totals.sets,'set'))];if(sessions.length)parts.unshift(L(countAr(totals.minutes,words.minutes),`${totals.minutes} min`));if(totals.volume)parts.push(L(`${totals.volume.toLocaleString('en')} كجم`,`${totals.volume.toLocaleString('en')} kg`));
      return `<details class="wk-entry"><summary><span class="wk-entry-date">${escape(dateName(g.date))}</span><b>${escape(short(day))}</b><small>${parts.join(' · ')}</small></summary><ul>${order.map(id=>{
        const ex=data.exercises[id],sets=g.logs.filter(x=>x.exercise===id).sort((a,b)=>a.setIndex-b.setIndex);
        return `<li><span>${english()?escape(sets[0].variant):`${escape(ex.name)}${sets[0].variant!==ex.en?` <bdi lang="en">(${escape(sets[0].variant)})</bdi>`:''}`}</span><bdi lang="en" class="wk-entry-sets">${sets.map(s=>s.seconds?`${s.seconds}s`:`${kilos(s.weight)}×${s.reps}`).join('  ·  ')}</bdi></li>`;}).join('')}</ul></details>`;}).join('')}
      ${best.size?`<h2 class="wk-best-title">${L('أعلى وزن لكل تمرين','Heaviest set per exercise')}</h2><ul class="wk-best">${[...best.values()].map(x=>`<li><span>${english()?'':`${escape(data.exercises[x.exercise].name)} `}<bdi lang="en">${escape(x.variant)}</bdi></span><b><bdi lang="en">${kilos(x.weight)} × ${x.reps}</bdi></b><small>${escape(dateName(x.date))}</small></li>`).join('')}</ul>`:''}
      <p class="wk-safe">${L('سجلك محفوظ في هذا المتصفح بس. تقدر تنزّل نسخة منه من الإعدادات.','Your log is saved in this browser only. You can download a copy from Settings.')}</p></section>`;
  }
  function refreshCard(id) { const el=host.querySelector(`[data-wk-ex="${id}"]`);if(el)el.outerHTML=card(id,dayKey()); }
  function refreshChrome() {
    const plan=host.querySelector('.wk-plan'),bar=host.querySelector('.wk-bar');
    if(plan)plan.outerHTML=planBar();if(bar)bar.outerHTML=sessionBar();tick();
  }
  function startRest(seconds) { if(bridge.save(REST_KEY,Date.now()+seconds*1000)===true){restWasRunning=true;tick();} }
  function logSet(row) {
    const id=row.dataset.wkRow,index=Number(row.dataset.set),ex=data.exercises[id],timed=Boolean(ex.seconds),today=dayKey();
    const same=x=>x.date===today&&x.program===state.program&&x.dayIndex===selectedDay&&x.exercise===id&&x.setIndex===index;
    const base=pendingDraft||state;
    if(row.classList.contains('is-done')) {
      if(save({...base,logs:base.logs.filter(x=>!same(x))})){refreshCard(id);refreshChrome();renderProgress();}
      return;
    }
    // An empty box takes last time's number, like the placeholder shows
    const read=name=>{const input=row.querySelector(`[name="${name}"]`);if(!input)return undefined;if(!input.value.trim()&&input.placeholder)input.value=input.placeholder;return input.value;};
    let set;
    try { set=validateSet({weight:timed?0:read('weight'),reps:read('reps'),seconds:read('seconds')},timed); }
    catch(error) {
      const empty=[...row.querySelectorAll('.wk-in')].find(input=>!input.value.trim());
      bridge.announce(empty?(empty.name==='weight'?L('اكتب الوزن أول، ولو بدون وزن اكتب 0.','Enter the weight first; use 0 for bodyweight.'):L('اكتب عدد التكرارات.','Enter the reps.')):error.message);
      (empty||row.querySelector('.wk-in')).focus();return;
    }
    const log={...set,date:today,program:state.program,dayIndex:selectedDay,exercise:id,setIndex:index,variant:variantOf(id),at:Date.now()};
    const active=base.active||{date:today,program:state.program,dayIndex:selectedDay,start:Date.now()};
    if(save({...base,active,logs:[...base.logs.filter(x=>!same(x)),log]})) {
      finished=null;refreshCard(id);refreshChrome();renderProgress();startRest(ex.restSeconds||90);
      const next=host.querySelector(`[data-wk-row="${id}"][data-set="${index}"]`);next?.querySelector('[data-wk-tick]')?.focus({preventScroll:true});
    }
  }
  // Changing a number on a logged set saves it again
  function updateSet(row) {
    const id=row.dataset.wkRow,index=Number(row.dataset.set),ex=data.exercises[id],timed=Boolean(ex.seconds),today=dayKey(),base=pendingDraft||state;
    const old=base.logs.find(x=>x.date===today&&x.program===state.program&&x.dayIndex===selectedDay&&x.exercise===id&&x.setIndex===index);if(!old)return;
    let set;
    try { set=validateSet({weight:timed?0:row.querySelector('[name="weight"]').value,reps:row.querySelector('[name="reps"]')?.value,seconds:row.querySelector('[name="seconds"]')?.value},timed); }
    catch(error){bridge.announce(error.message);return;}
    if(save({...base,logs:base.logs.map(x=>x===old?{...old,...set}:x)})){renderProgress();bridge.announce(L('انحفظ التعديل.','Change saved.'));}
  }
  function finish() {
    const a=state.active;if(!a)return;
    const logs=dayLogs(a.date,a.program,a.dayIndex),end=Date.now();
    const draft={...(pendingDraft||state),active:null,sessions:logs.length?[...state.sessions,{date:a.date,program:a.program,dayIndex:a.dayIndex,start:a.start,end:Math.min(end,a.start+12*3600000)}]:state.sessions};
    if(!save(draft))return;
    bridge.save(REST_KEY,0);restWasRunning=false;
    const sessions=state.sessions.filter(s=>s.date===a.date&&s.program===a.program&&s.dayIndex===a.dayIndex);
    finished=logs.length?workoutTotals(logs,sessions):null;
    render();renderProgress();
    if(!logs.length)bridge.announce(L('ما سجلت ولا مجموعة، فما انحفظ تمرين.','No sets were logged, so nothing was saved.'));
    host.querySelector('.wk-bar')?.scrollIntoView({block:'start',behavior:'smooth'});
  }
  function tick() {
    const clockEl=host.querySelector('#wk-clock');
    if(clockEl&&state.active)clockEl.textContent=clock(Math.max(0,Math.floor((Date.now()-state.active.start)/1000)));
    const bar=restBar,time=bar.querySelector('#wk-rest-time');if(!time)return;
    const deadline=Number(bridge.load(REST_KEY,0)),left=Number.isFinite(deadline)?Math.max(0,Math.ceil((deadline-Date.now())/1000)):0;
    if(left){
      const nav=document.getElementById('tabs'),box=nav?.getBoundingClientRect();
      bar.style.setProperty('--wk-under',box&&getComputedStyle(nav).position==='fixed'&&box.top>innerHeight/2?`${innerHeight-box.top}px`:'0px');
      bar.hidden=host.hidden;bar.classList.remove('is-over');time.textContent=clock(left);restWasRunning=true;
    } else if(restWasRunning) {
      restWasRunning=false;navigator.vibrate?.([180,90,180]);
      bar.hidden=host.hidden;bar.classList.add('is-over');time.textContent=L('خلصت الراحة','Rest is over');
      bridge.announce(L('خلصت الراحة، يلا المجموعة الجاية.','Rest is over. Next set.'));
      setTimeout(()=>{if(!restWasRunning){bar.hidden=true;bar.classList.remove('is-over');}},4000);
    } else if(!bar.classList.contains('is-over')||host.hidden) bar.hidden=true;
  }
  function renderProgress() {
    const today=dayKey(),summary=diarySummary(bridge.getDiary(),today),week=adherence(data,state,today);
    const weights=(bridge.getWeights()||[]).filter(x=>x&&validDay(x.d)&&Number.isFinite(x.w)&&x.w>=30&&x.w<=300).sort((a,b)=>a.d.localeCompare(b.d));
    const latest=weights.at(-1),first=weights[0],change=latest&&first&&weights.length>1?latest.w-first.w:null;
    progress.innerHTML=`<div class="head"><p class="eyebrow">YOUR PROGRESS</p><h2>أرقامك، في سياقها</h2><p>ملخص آخر 7 أيام حتى ${today}. سجلك خاص بهذا المتصفح ولا تتم مزامنته سحابياً.</p></div><div class="grid progress-metrics"><div class="card"><span>متوسط السعرات</span><strong class="progress-number">${summary.averageKcal===null?'—':Math.round(summary.averageKcal)}</strong><small>من ${summary.loggedDays} أيام مسجلة / 7، وليست تقديراً للأيام المفقودة</small></div><div class="card"><span>متوسط البروتين</span><strong class="progress-number">${summary.averageProtein===null?'—':Math.round(summary.averageProtein)+' جم'}</strong><small>من الأيام التي سُجّل فيها طعام فقط</small></div><div class="card"><span>جلسات مكتملة</span><strong class="progress-number">${week.completed} / ${week.scheduled}</strong><small>${week.partial} جلسات جزئية · تكتمل الجلسة بتسجيل جميع مجموعاتها في يومها المجدول. غياب السجل لا يثبت عدم التمرين.</small></div><div class="card"><span>آخر وزن مسجل</span><strong class="progress-number">${latest?latest.w+' كجم':'—'}</strong><small>${change===null?'سجّل وزنين لرؤية التغير':`${change>0?'+':''}${Math.round(change*10)/10} كجم من ${escape(first.d)} إلى ${escape(latest.d)}`}</small></div></div>
      <div class="card"><h3>اتجاه الوزن</h3>${weightChart(weights)}<details><summary>جدول الوزن القابل للقراءة</summary>${weights.length?`<div class="table-scroll"><table><caption>قيم الوزن المسجلة، كجم</caption><thead><tr><th scope="col">التاريخ</th><th scope="col">الوزن</th></tr></thead><tbody>${weights.slice(-30).map(x=>`<tr><th scope="row">${escape(x.d)}</th><td>${x.w}</td></tr>`).join('')}</tbody></table></div>`:'<p>لا يوجد وزن مسجل. استخدم تبويب الوزن لإضافة قياس.</p>'}</details><p class="note">التغير اليومي يتأثر بالسوائل والتوقيت. لا تعدّل السعرات تلقائياً بناءً على وزن منفرد.</p></div>
      <div class="card"><h3>الغذاء خلال الأسبوع</h3><div class="table-scroll"><table><caption>الأيام غير المسجلة تظهر —، ولا تُحسب صفراً</caption><thead><tr><th scope="col">اليوم</th><th scope="col">السعرات</th><th scope="col">البروتين، جم</th></tr></thead><tbody>${summary.rows.map(x=>`<tr><th scope="row">${x.date}</th><td>${x.logged?Math.round(x.kcal):'—'}</td><td>${x.logged?Math.round(x.protein):'—'}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><h3>تاريخ أداء التمرين</h3><label>الحركة<select id="progress-exercise">${Object.values(data.exercises).map(ex=>`<option value="${ex.id}">${escape(ex.name)} · ${escape(ex.en)}</option>`).join('')}</select></label><div id="progress-strength"></div><p class="note">الحجم = مجموع (الوزن × التكرارات)، ولا يُقارن بين أجهزة أو حركات مختلفة. البلانك يُسجل بالمدة. لا نحسب أقصى تكرار واحد أو نوصي بزيادات آلية.</p></div>
      <div class="card"><h3>محيط الخصر</h3><form id="measurement-form" class="training-controls"><label>التاريخ<input name="date" type="date" value="${today}" max="${today}" required></label><label>الخصر، سم<input name="waist" type="text" inputmode="decimal" required placeholder="مثال: 80"></label><button class="mini" type="submit">حفظ القياس</button><span id="measurement-status" role="status"></span></form><p class="note">قِس في ظروف متشابهة. القياس للمتابعة الشخصية ولا يقدم تقييماً طبياً.</p><ul>${state.measurements.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,12).map(x=>`<li>${x.date}: ${x.waist} سم</li>`).join('')||'<li>لا توجد قياسات بعد.</li>'}</ul></div>`;
    renderStrength();applyLanguage();
  }
  function weightChart(weights) {
    const list=weights.slice(-30);if(list.length<2)return '<p class="msg">سجّل وزنين على الأقل لرسم الاتجاه.</p>';
    const lo=Math.floor(Math.min(...list.map(x=>x.w))-1),hi=Math.ceil(Math.max(...list.map(x=>x.w))+1);
    const minDate=list[0].d,maxDate=list.at(-1).d,span=Math.max(1,dayDistance(minDate,maxDate));
    const points=list.map(x=>[58+dayDistance(minDate,x.d)/span*470,180-(x.w-lo)/(hi-lo)*145]);
    return `<svg class="progress-chart" viewBox="0 0 580 225" role="img" aria-label="اتجاه الوزن من ${escape(minDate)} إلى ${escape(maxDate)}، المحور الرأسي من ${lo} إلى ${hi} كجم، البيانات متاحة في الجدول"><path d="M58 30v150h470" stroke="#8e8067" fill="none"/><text x="48" y="38" text-anchor="end" fill="currentColor">${hi}</text><text x="48" y="182" text-anchor="end" fill="currentColor">${lo}</text><text x="58" y="210" text-anchor="start" fill="currentColor">${minDate}</text><text x="528" y="210" text-anchor="end" fill="currentColor">${maxDate}</text><polyline fill="none" stroke="#e0c89e" stroke-width="3" points="${points.map(p=>p.join(',')).join(' ')}"/>${points.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#e0c89e"/>`).join('')}</svg>`;
  }
  function renderStrength() {
    const select=progress.querySelector('#progress-exercise'),out=progress.querySelector('#progress-strength');if(!select||!out)return;
    const history=exerciseHistory(state.logs,select.value);
    out.innerHTML=history.length?`<div class="table-scroll"><table><caption>الأداء المسجل لكل حركة؛ البدائل تعرض باسمها</caption><thead><tr><th scope="col">اليوم</th><th scope="col">الحركة</th><th scope="col">المجموعات</th><th scope="col">أعلى كجم</th><th scope="col">التكرارات / ثوانٍ</th><th scope="col">الحجم، كجم×تكرار</th></tr></thead><tbody>${history.slice(-15).map(x=>`<tr><th scope="row">${x.date}</th><td>${escape(x.variant)}</td><td>${x.sets}</td><td>${x.maxWeight}</td><td>${x.seconds?x.seconds+' ث':x.reps}</td><td>${Math.round(x.volume)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="msg">لا توجد مجموعات مسجلة لهذه الحركة.</p>';
    applyLanguage();
  }
  function setProgram(program) {
    if(!['4','5'].includes(program)||state.active)return;
    if(program!==state.program&&!save({...(pendingDraft||state),program}))return;
    selectedDay=suggestedDay(data,state);finished=null;view='today';render();renderProgress();
  }
  window.MdaarTraining={setProgram};
  host.addEventListener('click',event=>{
    const target=event.target.closest('button');if(!target)return;
    if(target.dataset.trainingRetry!==undefined){retryPending();return;}
    if(target.dataset.wkView){view=target.dataset.wkView;if(view==='history')finished=null;render();window.scrollTo({top:0});return;}
    if(target.dataset.wkProgram){setProgram(target.dataset.wkProgram);return;}
    if(target.dataset.wkDay!==undefined){
      const index=Number(target.dataset.wkDay);
      if(state.active&&state.active.dayIndex!==index){bridge.announce(L('عندك تمرين شغّال. اضغط «إنهاء التمرين» أول.','A workout is running. Finish it first.'));return;}
      selectedDay=index;finished=null;render();return;
    }
    if(target.dataset.wkStart!==undefined){
      if(save({...(pendingDraft||state),active:{date:dayKey(),program:state.program,dayIndex:selectedDay,start:Date.now()}})){finished=null;refreshChrome();}
      return;
    }
    if(target.dataset.wkFinish!==undefined){finish();return;}
    if(target.dataset.wkPic){const id=target.dataset.wkPic;pictures.has(id)?pictures.delete(id):pictures.add(id);refreshCard(id);host.querySelector(`[data-wk-pic="${id}"]`)?.focus();return;}
    if(target.dataset.wkSwap){
      const id=target.dataset.wkSwap;
      if(save({...(pendingDraft||state),choice:{...state.choice,[id]:target.dataset.name}})){refreshCard(id);host.querySelector(`[data-wk-swap="${id}"][aria-pressed="true"]`)?.focus();}
      return;
    }
    if(target.dataset.wkTick!==undefined){logSet(target.closest('[data-wk-row]'));return;}
  });
  restBar.addEventListener('click',event=>{
    const target=event.target.closest('button');if(!target)return;
    if(target.dataset.restAdd){const deadline=Number(bridge.load(REST_KEY,0)),base=Math.max(Date.now(),Number.isFinite(deadline)?deadline:0);bridge.save(REST_KEY,Math.max(Date.now()+1000,base+Number(target.dataset.restAdd)*1000));tick();return;}
    if(target.dataset.restSkip!==undefined){bridge.save(REST_KEY,0);restWasRunning=false;restBar.hidden=true;}
  });
  host.addEventListener('change',event=>{const row=event.target.closest('.wk-row.is-done');if(row&&event.target.matches('.wk-in'))updateSet(row);});
  // Enter moves to the next box; on the last box of a set it logs the set
  host.addEventListener('keydown',event=>{
    if(event.key!=='Enter'||!event.target.matches('.wk-in'))return;
    event.preventDefault();
    const row=event.target.closest('[data-wk-row]'),inputs=[...row.querySelectorAll('.wk-in')],at=inputs.indexOf(event.target);
    if(at<inputs.length-1)inputs[at+1].focus();else if(!row.classList.contains('is-done'))logSet(row);else event.target.blur();
  });
  progress.addEventListener('click',event=>{if(event.target.closest('[data-training-retry]'))retryPending();});
  progress.addEventListener('change',event=>{if(event.target.id==='progress-exercise')renderStrength();});
  progress.addEventListener('submit',event=>{
    if(event.target.id!=='measurement-form')return;event.preventDefault();
    const form=event.target,values=Object.fromEntries(new FormData(form)),waist=n(values.waist);
    if(!validDay(values.date)||values.date>dayKey()||!Number.isFinite(waist)||waist<30||waist>250){progress.querySelector('#measurement-status').textContent='أدخل تاريخاً صالحاً وقياساً من 30 إلى 250 سم.';return;}
    const base=pendingDraft||state,draft={...base,measurements:[...base.measurements.filter(x=>x.date!==values.date),{date:values.date,waist}]};
    if(save(draft)){renderProgress();progress.querySelector('#measurement-status').textContent='حُفظ القياس.';}
    else storageFailure(progress.querySelector('#measurement-status'));
  });
  window.addEventListener('mdaar:change',event=>{
    const key=event.detail?.key;
    if(key===TRAINING_KEY||key===REST_KEY)return;
    state=cleanState(bridge.load(TRAINING_KEY,null),data);
    if(key==='all'){pendingDraft=null;finished=null;selectedDay=suggestedDay(data,state);render();}
    renderProgress();
  });
  // Coming back to the tab on a new day opens that day's workout
  window.addEventListener('mdaar:tab',event=>{tick();if(event.detail==='training'&&!state.active){closeStale();const day=suggestedDay(data,state);if(day!==selectedDay){selectedDay=day;finished=null;render();}}});
  render();renderProgress();host.dataset.trainingReady='true';setInterval(tick,1000);
}
if (typeof document !== 'undefined') {
  if(window.Mdaar)mountTraining();
  else window.addEventListener('mdaar:ready',mountTraining,{once:true});
}
