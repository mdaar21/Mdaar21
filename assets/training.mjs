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
/** The book's movement for an exercise first, then its printed alternatives, each with the video and picture the book gives it. */
export function movements(ex) {
  return [{name:ex.en,video:ex.video,crop:ex.image?.crop},...ex.alternatives.map(a=>({name:a.name,video:a.video,crop:a.crop}))];
}
/** Only plain YouTube links are opened. */
/** An exercise picture from the app's own folder. The published site lives under /Mdaar21/, so that prefix is allowed. */
export const safePicture = src => typeof src==='string'&&/^(?:\/[A-Za-z0-9_-]+)?\/assets\/exercises\/[a-z0-9-]+\.png$/.test(src)?src:null;
export const safeVideo = url => typeof url==='string'&&/^https:\/\/(www\.)?(youtu\.be|youtube\.com)\/[\w\-/?=&.%]+$/.test(url)?url:null;
/** The YouTube video id in a book link, or null. */
export function videoId(url) {
  if (!safeVideo(url)) return null;
  const match=url.match(/^https:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/(?:shorts\/|watch\?v=|embed\/))([\w-]{11})(?:[?&#/]|$)/);
  return match?match[1]:null;
}
/** The video plays inside the app through YouTube's privacy-enhanced player. Shorts are tall. */
export function videoPlayer(url) {
  const id=videoId(url);
  return id?{id,tall:/\/shorts\//.test(url),src:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}:null;
}
/** What one set aims for: 12, then 10, then 8 reps (or the plank's seconds). */
export function setTarget(ex, index) {
  const list=ex.seconds||ex.setReps;
  return list?.[index]??list?.at(-1)??ex.repRange?.[1];
}
/** Where one picture sits on its book card, in percent, cut a little inside the printed frame. */
export function cropBox(rect, inset = .03, width = 1038, height = 550) {
  if (!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)) return null;
  const [x,y,w,h]=rect,dx=w*inset,dy=h*inset,box={x:x+dx,y:y+dy,w:w-2*dx,h:h-2*dy};
  return {...box,ratio:box.w*width/(box.h*height)};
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
const playIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5.8v12.4L18.5 12z"/></svg>';
const listIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/></svg>';
const nextIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>';
const closeIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

async function mountTraining() {
  const bridge=window.Mdaar,host=document.getElementById('t-training'),progress=document.getElementById('t-progress');
  if(!bridge||!host||!progress||host.dataset.trainingReady)return;
  host.dataset.trainingReady='loading';
  let data;
  try {const response=await fetch('/Mdaar21/data/training-programs.json');if(!response.ok)throw new Error();data=await response.json();}
  catch {host.textContent='تعذر تحميل البرنامج. أعد المحاولة بعد التحقق من الاتصال.';delete host.dataset.trainingReady;return;}
  let state=cleanState(bridge.load(TRAINING_KEY,null),data);
  // view: today or the log. mode: the day's list, or one exercise at a time (current is its place in the day)
  let pendingDraft=null,view='today',mode='list',current=0,finished=null,restWasRunning=false;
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
  const theDay=()=>data.programs[state.program].days[selectedDay];
  const isLive=()=>Boolean(state.active&&state.active.program===state.program&&state.active.dayIndex===selectedDay);
  const doneSets=id=>dayLogs(dayKey(),state.program,selectedDay).filter(x=>x.exercise===id).length;
  // Open the first exercise that still has sets left
  const firstOpen=()=>{const i=theDay().exercises.findIndex(id=>doneSets(id)<data.exercises[id].sets);return i<0?0:i;};
  if(isLive()){mode='focus';current=firstOpen();}
  // The rest bar sits on the page itself: the tab's entry animation would otherwise pin it inside the tab
  const restBar=document.createElement('div');restBar.className='wk-rest';restBar.hidden=true;document.body.append(restBar);
  // The exercise video plays in a window over the app; closing it removes the player so it stops
  const player=document.createElement('dialog');player.className='wk-player';document.body.append(player);
  let playerReturn=null;
  function openPlayer(id) {
    const ex=data.exercises[id],move=movementOf(id),video=videoPlayer(move.video);
    if(!video||typeof player.showModal!=='function')return false;
    playerReturn=document.activeElement;
    const title=english()?move.name:ex.name;
    player.setAttribute('aria-label',L(`طريقة أداء ${title}`,`How to do ${title}`));
    player.innerHTML=`<div class="wk-player-box${video.tall?' is-tall':''}">
      <div class="wk-player-head"><div><b>${escape(title)}</b>${english()?'':`<bdi lang="en">${escape(move.name)}</bdi>`}</div>
        <button type="button" class="wk-icon" data-player-close aria-label="${L('أغلق المقطع','Close the video')}">${closeIcon}</button></div>
      <div class="wk-player-frame"><iframe src="${escape(video.src)}" title="${escape(L(`مقطع طريقة أداء ${move.name}`,`Video: how to do ${move.name}`))}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <a class="wk-player-out" href="${escape(safeVideo(move.video))}" target="_blank" rel="noopener noreferrer">${L('المقطع ما اشتغل؟ افتحه في يوتيوب','Video not playing? Open it on YouTube')}</a>
    </div>`;
    player.showModal();
    return true;
  }
  const closePlayer=()=>{if(player.open)player.close();};
  player.addEventListener('close',()=>{player.replaceChildren();playerReturn?.focus?.({preventScroll:true});playerReturn=null;});
  player.addEventListener('click',event=>{if(event.target===player||event.target.closest('[data-player-close]'))closePlayer();});

  // Both screens are drawn in the current language, so switching language redraws them
  window.addEventListener('mdaar:language',()=>{render();renderProgress();});
  const dateName=date=>new Intl.DateTimeFormat(english()?'en-GB':'ar-u-nu-latn-ca-gregory',{weekday:'long',day:'numeric',month:'long'}).format(new Date(`${date}T12:00:00`));

  function render(direction='') {
    const focus=view==='today'&&mode==='focus';
    host.innerHTML=`<div class="wk${focus?' is-focus':''}">${focus?focusView(direction):`
      <div class="wk-top"><h1>${L('التمارين','Training')}</h1>
        <div class="wk-seg" role="group" aria-label="${L('العرض','View')}"><button type="button" data-wk-view="today" aria-pressed="${view==='today'}">${L('تمرين اليوم','Today')}</button><button type="button" data-wk-view="history" aria-pressed="${view==='history'}">${L('السجل','Log')}</button></div></div>
      <p id="training-status" class="wk-status" role="status" aria-live="polite"></p>
      ${view==='today'?listView():historyView()}`}
    </div>`;
    restBar.innerHTML=`<span>${L('راحة','Rest')}</span><strong id="wk-rest-time" role="timer">00:00</strong><button type="button" data-rest-add="-15" aria-label="${L('أنقص 15 ثانية','15 seconds less')}">−15</button><button type="button" data-rest-add="15" aria-label="${L('زد 15 ثانية','15 seconds more')}">+15</button><button type="button" data-rest-skip>${L('تخطَّ','Skip')}</button>`;
    restBar.classList.remove('is-over');
    if(pendingDraft)storageFailure();
    tick();
  }
  // The day's list: pick the day, see its exercises, start
  function planBar() {
    const days=trainingDays(data.programs[state.program]),today=dayKey();
    return `<div class="wk-plan">
      ${programSwitch()}
      <div class="wk-days" role="group" aria-label="${L('اختر تمرينك','Choose your workout')}">${days.map(({day,index})=>{
        const done=dayLogs(today,state.program,index).length>0,locked=state.active&&state.active.dayIndex!==index;
        return `<button type="button" data-wk-day="${index}" aria-pressed="${index===selectedDay}" ${locked?'aria-disabled="true"':''}><b>${escape(short(day))}</b><small>${done?L('مسجّل اليوم','Logged today'):L(countAr(day.exercises.length,words.exercises),countEn(day.exercises.length,'exercise'))}</small></button>`;}).join('')}</div>
    </div>`;
  }
  // 4 or 5 training days a week, above the days it decides
  function programSwitch() {
    if(state.active)return '';
    return `<div class="wk-program-row"><span>${L('البرنامج','Programme')}</span><div class="wk-programs" role="group" aria-label="${L('البرنامج','Programme')}">${['4','5'].map(p=>`<button type="button" data-wk-program="${p}" aria-pressed="${state.program===p}">${L(`${p} أيام`,`${p} days`)}</button>`).join('')}</div></div>`;
  }
  function listView() {
    const day=theDay(),live=isLive(),started=dayLogs(dayKey(),state.program,selectedDay).length>0;
    const sets=day.exercises.reduce((sum,id)=>sum+data.exercises[id].sets,0),title=escape(english()?day.en:day.name);
    return `${planBar()}
      <section class="wk-day" aria-label="${title}">
        <div class="wk-day-head">
          <div><h2>${title}</h2><p>${L(`${countAr(day.exercises.length,words.exercises)} · ${countAr(sets,words.sets)}`,`${countEn(day.exercises.length,'exercise')} · ${countEn(sets,'set')}`)}</p></div>
          ${live?`<span class="wk-clock-time" id="wk-clock" role="timer" aria-label="${L('مدة التمرين','Workout time')}">00:00</span>`:''}
        </div>
        ${finished?finishedBox(finished):''}
        <button type="button" class="wk-btn wk-btn-main wk-go" data-wk-go>${live||started?L('كمّل التمرين','Continue workout'):L('ابدأ التمرين','Start workout')}</button>
        <ol class="wk-lineup">${day.exercises.map((id,i)=>item(id,i)).join('')}</ol>
      </section>
      <details class="wk-guide"><summary>${L('قبل تبدأ: التسخين والوزن المناسب','Before you start: warm-up and load')}</summary>
        <p>${L('سخّن 5 دقائق مشي سريع أو دراجة خفيفة، حرّك كتوفك، وبعدها مجموعة أو ثنتين خفيفة قبل أول تمرين ثقيل. مجموعات التسخين ما تنسجل.','Warm up for 5 minutes of brisk walking or light cycling, move your shoulders, then do one or two light sets before the first heavy exercise. Warm-up sets are not logged.')}</p>
        <p>${L('كل تمرين 3 مجموعات: الأولى 12 تكرار، والثانية 10، والثالثة 8. اختر وزن تكمل فيه العدد بحركة نظيفة ويبقى عندك تكرار إلى 3. إذا كملت العدد في كل المجموعات، زد الوزن أقل زيادة ممكنة المرة الجاية.','Each exercise has 3 sets: 12 reps, then 10, then 8. Pick a weight you can lift for that many clean reps with 1 to 3 left in you. When you reach the number on every set, add the smallest step next time.')}</p>
        <p>${L('الرقم الباهت في الخانة هو وزن آخر مرة والتكرار المطلوب. إذا ضغطت ✓ والخانة فاضية ينحفظ نفس الرقم.','The faint number in a box is last time’s weight or the reps to aim for. Tap ✓ with an empty box to log that number.')}</p></details>
      <p class="wk-safe">${L('البرنامج من الكتاب وليس وصفة لك أنت. تعلّم الحركة مع مدرب، ووقّف فورًا إذا حسيت بألم حاد أو دوخة.','The programme comes from the book and is not personal advice. Learn each movement with a coach, and stop at once if you feel sharp pain or dizziness.')}</p>`;
  }
  function finishedBox(f) {
    const figure=(value,label)=>`<div><b>${value.toLocaleString('en')}</b><span>${label}</span></div>`;
    return `<div class="wk-done" role="status"><p>${L('انحفظ تمرينك','Workout saved')}</p>
      <div class="wk-done-figures">${figure(f.minutes,L('الدقائق','Minutes'))}${figure(f.sets,L('المجموعات','Sets'))}${f.volume?figure(f.volume,L('الكيلوات','Kilos')):''}</div>
      <button type="button" class="wk-link" data-wk-view="history">${L('افتح السجل','Open the log')}</button></div>`;
  }
  function variantOf(id) {
    const ex=data.exercises[id],names=[ex.en,...ex.alternatives.map(v=>v.name)];
    return names.includes(state.choice[id])?state.choice[id]:ex.en;
  }
  const movementOf=id=>{const moves=movements(data.exercises[id]),name=variantOf(id);return moves.find(m=>m.name===name)||moves[0];};
  // One drawing cut from the book card. The card stays as it is; only the frame around it changes.
  function tile(ex,move,className,alt='',inset=.03) {
    const src=ex.image?.src,box=cropBox(move?.crop,inset,ex.image?.width,ex.image?.height);
    if(!box||!safePicture(src))return `<span class="wk-tile ${className} is-empty" aria-hidden="true"></span>`;
    const f=value=>value.toFixed(3);
    return `<span class="wk-tile ${className}" style="--x:${f(box.x)};--y:${f(box.y)};--w:${f(box.w)};--h:${f(box.h)};aspect-ratio:${box.ratio.toFixed(4)}"><img src="${escape(src)}" width="${ex.image.width}" height="${ex.image.height}" alt="${escape(alt)}" decoding="async"></span>`;
  }
  function item(id,i) {
    const ex=data.exercises[id],variant=variantOf(id),done=doneSets(id),complete=done>=ex.sets;
    return `<li><button type="button" class="wk-item${complete?' is-done':''}" data-wk-open="${i}">
      <span class="wk-item-n" aria-hidden="true">${i+1}</span>${tile(ex,movementOf(id),'wk-thumb')}
      <span class="wk-item-text"><b>${escape(english()?variant:ex.name)}</b><small>${english()?countEn(ex.sets,'set'):`<bdi lang="en">${escape(variant)}</bdi>`}</small></span>
      <span class="wk-item-state">${complete?`${tickIcon}<span class="wk-sr">${L('مكتمل','Done')}</span>`:done?`<span dir="ltr">${done}/${ex.sets}</span><span class="wk-sr">${L('مجموعات مسجلة','sets logged')}</span>`:''}</span></button></li>`;
  }
  // One exercise at a time
  function focusView(direction) {
    return `${focusHead()}${steps()}<p id="training-status" class="wk-status" role="status" aria-live="polite"></p>${stage(direction)}${moveBar()}`;
  }
  function focusHead() {
    const live=isLive();
    return `<div class="wk-fhead">
      <button type="button" class="wk-icon" data-wk-list aria-label="${L('كل تمارين اليوم','All of today’s exercises')}">${listIcon}</button>
      <div class="wk-fhead-title"><b>${escape(short(theDay()))}</b>${live?`<span class="wk-clock-time" id="wk-clock" role="timer" aria-label="${L('مدة التمرين','Workout time')}">00:00</span>`:`<small>${L('الوقت يبدأ مع أول مجموعة','The clock starts with your first set')}</small>`}</div>
      ${live?`<button type="button" class="wk-btn wk-finish" data-wk-finish>${L('إنهاء','Finish')}</button>`:''}
    </div>`;
  }
  function steps() {
    return `<div class="wk-steps" role="group" aria-label="${L('تمارين اليوم','Today’s exercises')}">${theDay().exercises.map((id,i)=>{
      const ex=data.exercises[id],done=doneSets(id);
      return `<button type="button" data-wk-open="${i}" class="${done>=ex.sets?'is-done':done?'is-part':''}"${i===current?' aria-current="step"':''} aria-label="${escape(`${i+1}. ${english()?variantOf(id):ex.name}`)}"><i></i></button>`;}).join('')}</div>`;
  }
  function stage(direction='') {
    const day=theDay(),id=day.exercises[current],ex=data.exercises[id],variant=variantOf(id),moves=movements(ex),move=movementOf(id),video=videoPlayer(move.video);
    // The big picture keeps nearly the whole drawing; its edges fade into the paper instead
    const picture=tile(ex,move,'wk-hero-tile','',.012);
    const hero=video?`<button type="button" class="wk-hero" data-wk-play="${id}" aria-label="${escape(L(`شغّل مقطع طريقة أداء ${move.name}`,`Play the video: how to do ${move.name}`))}">${picture}<span class="wk-play" aria-hidden="true">${playIcon}<span>${L('شاهد الطريقة','Watch how')}</span></span></button>`:`<div class="wk-hero">${picture}</div>`;
    // The book prints the movement "or" its alternative; the choice changes the picture, the video and the log
    const choice=moves.length>1?`<div class="wk-swap" role="group" aria-label="${L('الحركة اللي بتسويها','The movement you will do')}">${moves.map(m=>`<button type="button" data-wk-swap="${id}" data-name="${escape(m.name)}" aria-pressed="${m.name===variant}"><bdi lang="en">${escape(m.name)}</bdi></button>`).join(`<span class="wk-or" aria-hidden="true">${L('أو','or')}</span>`)}</div>`
      :english()?'':`<p class="wk-en"><bdi lang="en">${escape(variant)}</bdi></p>`;
    return `<article class="wk-stage${direction?` from-${direction}`:''}" data-wk-ex="${id}">
      ${hero}
      <div class="wk-name"><p class="wk-count">${L(`التمرين ${current+1} من ${day.exercises.length}`,`Exercise ${current+1} of ${day.exercises.length}`)}</p><h2 tabindex="-1">${escape(english()?variant:ex.name)}</h2>${choice}</div>
      ${setsBlock(id)}
    </article>`;
  }
  const dateShort=date=>new Intl.DateTimeFormat(english()?'en-GB':'ar-u-nu-latn-ca-gregory',{day:'numeric',month:'long'}).format(new Date(`${date}T12:00:00`));
  function setsBlock(id) {
    const ex=data.exercises[id],timed=Boolean(ex.seconds),variant=variantOf(id),today=dayKey(),rest=ex.restSeconds||90;
    const logged=dayLogs(today,state.program,selectedDay).filter(x=>x.exercise===id),before=previousSets(state.logs,id,variant,today);
    const rows=Array.from({length:ex.sets},(_,i)=>{
      const log=logged.find(x=>x.setIndex===i),last=before[i],target=setTarget(ex,i);
      // An empty box takes its faint number: last time's weight (else this workout's set before) and the set's target
      const earlier=logged.find(x=>x.setIndex===i-1),weightHint=last?kilos(last.weight):earlier?kilos(earlier.weight):'';
      const goal=timed?L(`${target} ثانية`,`${target} s`):L(`${target} تكرار`,`${target} reps`);
      return `<div class="wk-row${log?' is-done':''}" data-wk-row="${id}" data-set="${i}">
        <span class="wk-set"><b>${i+1}</b><span>${goal}</span></span>
        ${timed?'':`<input class="wk-in" name="weight" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${log?kilos(log.weight):''}" placeholder="${weightHint}" aria-label="${L(`الوزن بالكيلو، المجموعة ${i+1}`,`Weight in kg, set ${i+1}`)}">`}
        <input class="wk-in${timed?' wk-wide':''}" name="${timed?'seconds':'reps'}" inputmode="numeric" autocomplete="off" enterkeyhint="done" value="${log?(timed?log.seconds:log.reps):''}" placeholder="${escape(target??'')}" aria-label="${timed?L(`الثواني، المجموعة ${i+1}`,`Seconds, set ${i+1}`):L(`التكرار، المجموعة ${i+1}، المطلوب ${target}`,`Reps, set ${i+1}, aim for ${target}`)}">
        <button type="button" class="wk-tick" data-wk-tick aria-pressed="${Boolean(log)}" aria-label="${log?L(`ألغِ تسجيل المجموعة ${i+1}`,`Unlog set ${i+1}`):L(`سجّل المجموعة ${i+1}`,`Log set ${i+1}`)}">${tickIcon}</button></div>`;
    }).join('');
    const previous=Array.from({length:ex.sets},(_,i)=>before[i]),lastDate=previous.find(Boolean)?.date;
    const lastLine=lastDate?`<p class="wk-note wk-note-last"><span>${L('آخر مرة','Last time')} · ${escape(dateShort(lastDate))}</span><span class="wk-last-sets">${previous.map(s=>`<bdi dir="ltr">${s?(timed?`${s.seconds}s`:`${kilos(s.weight)} × ${s.reps}`):'—'}</bdi>`).join('')}</span></p>`:'';
    return `<div class="wk-sets" data-wk-sets="${id}">
      <div class="wk-table">
        <div class="wk-row wk-head" aria-hidden="true"><span>${L('المجموعة','Set')}</span>${timed?`<span class="wk-wide">${L('الثواني','Seconds')}</span>`:`<span>${L('الوزن، كجم','Weight, kg')}</span><span>${L('التكرار','Reps')}</span>`}<span></span></div>
        ${rows}
      </div>${lastLine}
      <p class="wk-note">${L(`راحة ${rest} ثانية بعد كل مجموعة، والعداد يبدأ لحاله.`,`Rest ${rest} s after each set; the timer starts by itself.`)}</p>
    </div>`;
  }
  function moveBar() {
    const day=theDay(),id=day.exercises[current],ready=doneSets(id)>=data.exercises[id].sets,nextId=day.exercises[current+1];
    const forward=nextId
      ?`<button type="button" class="wk-btn wk-next${ready?' is-ready':''}" data-wk-step="1"><span><b>${L('التالي','Next')}</b><small>${escape(english()?variantOf(nextId):data.exercises[nextId].name)}</small></span>${nextIcon}</button>`
      :isLive()?`<button type="button" class="wk-btn wk-next${ready?' is-ready':''}" data-wk-finish><span><b>${L('إنهاء التمرين','Finish workout')}</b></span></button>`
      :`<button type="button" class="wk-btn wk-next" data-wk-list><span><b>${L('كل التمارين','All exercises')}</b></span></button>`;
    return `<div class="wk-move"><button type="button" class="wk-btn wk-prev" data-wk-step="-1"${current===0?' disabled':''}>${L('السابق','Back')}</button>${forward}</div>`;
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
  // After a set changes only the parts that show it are drawn again, so the keyboard stays where it is
  function redraw(selector,html) { const el=host.querySelector(selector);if(el)el.outerHTML=html; }
  function refreshSets(id) { redraw(`[data-wk-sets="${id}"]`,setsBlock(id)); }
  function refreshChrome() {
    if(view==='today'&&mode==='focus'){redraw('.wk-fhead',focusHead());redraw('.wk-steps',steps());redraw('.wk-move',moveBar());}
    else redraw('.wk-plan',planBar());
    tick();
  }
  const focusTick=(id,index)=>host.querySelector(`[data-wk-row="${id}"][data-set="${index}"] [data-wk-tick]`)?.focus({preventScroll:true});
  // Show one exercise; moving forward slides in from the reading side
  function open(index,animate=true) {
    const count=theDay().exercises.length,next=Math.max(0,Math.min(count-1,index));
    const direction=animate&&view==='today'&&mode==='focus'&&next!==current?(next>current?'next':'back'):'';
    current=next;mode='focus';view='today';finished=null;render(direction);
    window.scrollTo({top:0});
    host.querySelector('.wk-stage h2')?.focus({preventScroll:true});
  }
  // iPhones cannot vibrate from a web page, so the end of rest also plays a short two-note chime.
  // Browsers allow sound only after a tap; logging a set is that tap.
  let audio=null;
  function unlockSound() {
    try{const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;audio??=new Context();if(audio.state==='suspended')audio.resume();}catch{audio=null;}
  }
  function chime() {
    if(!audio||audio.state!=='running')return;
    const now=audio.currentTime;
    for(const [pitch,at] of [[880,0],[1175,.2]]){
      const tone=audio.createOscillator(),level=audio.createGain();
      tone.type='sine';tone.frequency.value=pitch;
      level.gain.setValueAtTime(.0001,now+at);level.gain.exponentialRampToValueAtTime(.3,now+at+.02);level.gain.exponentialRampToValueAtTime(.0001,now+at+.45);
      tone.connect(level).connect(audio.destination);tone.start(now+at);tone.stop(now+at+.5);
    }
  }
  function startRest(seconds) { unlockSound(); if(bridge.save(REST_KEY,Date.now()+seconds*1000)===true){restWasRunning=true;tick();} }
  function logSet(row) {
    const id=row.dataset.wkRow,index=Number(row.dataset.set),ex=data.exercises[id],timed=Boolean(ex.seconds),today=dayKey();
    const same=x=>x.date===today&&x.program===state.program&&x.dayIndex===selectedDay&&x.exercise===id&&x.setIndex===index;
    const base=pendingDraft||state;
    if(row.classList.contains('is-done')) {
      if(save({...base,logs:base.logs.filter(x=>!same(x))})){refreshSets(id);refreshChrome();renderProgress();focusTick(id,index);}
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
      finished=null;refreshSets(id);refreshChrome();renderProgress();startRest(ex.restSeconds||90);
      // With every set done, the way on to the next exercise lights up
      const onward=doneSets(id)>=ex.sets&&host.querySelector('.wk-next');
      if(onward){onward.focus({preventScroll:true});onward.scrollIntoView({block:'nearest',behavior:'smooth'});}
      else focusTick(id,index);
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
    mode='list';view='today';render();renderProgress();
    if(!logs.length)bridge.announce(L('ما سجلت ولا مجموعة، فما انحفظ تمرين.','No sets were logged, so nothing was saved.'));
    window.scrollTo({top:0,behavior:'smooth'});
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
      restWasRunning=false;navigator.vibrate?.([180,90,180]);chime();
      bar.hidden=host.hidden;bar.classList.add('is-over');time.textContent=L('خلصت الراحة','Rest is over');
      bridge.announce(L('خلصت الراحة، يلا المجموعة الجاية.','Rest is over. Next set.'));
      setTimeout(()=>{if(!restWasRunning){bar.hidden=true;bar.classList.remove('is-over');}},4000);
    } else if(!bar.classList.contains('is-over')||host.hidden) bar.hidden=true;
  }
  // Progress: three numbers on top, the weight line inside the weight card, then the details.
  // The weight card itself is static in index.html and run by app.js; this fills only the three boxes around it.
  let strengthPick=null;
  const shortDate=date=>new Intl.DateTimeFormat(english()?'en-GB':'ar-u-nu-latn-ca-gregory',{weekday:'short',day:'numeric',month:'short'}).format(new Date(`${date}T12:00:00`));
  function renderProgress() {
    const today=dayKey(),summary=diarySummary(bridge.getDiary(),today),week=adherence(data,state,today),target=bridge.getTarget?.();
    const weights=(bridge.getWeights()||[]).filter(x=>x&&validDay(x.d)&&Number.isFinite(x.w)&&x.w>=30&&x.w<=300).sort((a,b)=>a.d.localeCompare(b.d));
    const latest=weights.at(-1),first=weights[0],change=latest&&weights.length>1?Math.round((latest.w-first.w)*10)/10:null;
    const signed=v=>`${v>0?'+':v<0?'−':''}${Math.abs(v)}`;
    const fill=(id,html)=>{const box=document.getElementById(id);if(box)box.innerHTML=html;};
    const days=summary.loggedDays;
    fill('progress-summary',`<div class="progress-big">
      <div class="big-card"><span>${L('وزنك','Weight')}</span><strong>${latest?latest.w:'—'}<small>${L('كجم','kg')}</small></strong><p>${change===null?L('سجّل وزنك كل أسبوع ويطلع الفرق هنا','Log weekly to see the change'):L(`${signed(change)} كجم من أول قياس`,`${signed(change)} kg since your first entry`)}</p></div>
      <div class="big-card"><span>${L('تمارين الأسبوع','Workouts this week')}</span><strong>${week.completed}<small>/ ${week.scheduled}</small></strong><p>${week.partial?L(`كاملة، و${week.partial} ناقصة`,`complete, ${week.partial} partial`):L('جلسات كاملة آخر 7 أيام','complete sessions, last 7 days')}</p></div>
      <div class="big-card"><span>${L('معدل أكلك','Average intake')}</span><strong>${summary.averageKcal===null?'—':Math.round(summary.averageKcal).toLocaleString('en')}<small>${L('سعرة','kcal')}</small></strong><p>${days?L(`من ${countAr(days,['يوم واحد مسجّل','يومين مسجّلين','أيام مسجلة','يوم مسجّل'])}${target?` · هدفك ${Math.round(target.kcal).toLocaleString('en')}`:''}`,`over ${countEn(days,'logged day')}${target?` · target ${Math.round(target.kcal).toLocaleString('en')}`:''}`):L('سجّل أكلك بالدفتر ويطلع معدلك هنا','Log food to see your average')}</p></div>
    </div>`);
    fill('progress-weight-chart',weightChart(weights));
    // The lifts list shows only exercises with logged sets, opening on the last one trained
    const logged=Object.values(data.exercises).filter(ex=>state.logs.some(x=>x.exercise===ex.id));
    if(!logged.some(ex=>ex.id===strengthPick))strengthPick=state.logs.reduce((last,x)=>!last||x.date>last.date||(x.date===last.date&&(x.at||0)>=(last.at||0))?x:last,null)?.exercise??null;
    const waist=state.measurements.slice().sort((a,b)=>b.date.localeCompare(a.date));
    fill('progress-more',`
      <div class="card strength-card"><div class="hd"><h3>${L('أوزانك بالتمارين','Your lifts')}</h3></div>${logged.length?`<label class="f">${L('التمرين','Exercise')}<select id="progress-exercise">${logged.map(ex=>`<option value="${ex.id}"${ex.id===strengthPick?' selected':''}>${escape(english()?ex.en:ex.name)}</option>`).join('')}</select></label><div id="progress-strength"></div>`:`<p class="msg">${L('أول ما تسجّل مجموعاتك بالتمارين، تطلع أوزانك هنا وتشوف تطورك.','Once you log sets in Training, your lifts show here.')}</p>`}</div>
      <div class="card waist-card"><div class="hd"><h3>${L('محيط الخصر','Waist')}</h3><span class="unit">${waist[0]?L(`آخر قياس ${waist[0].waist} سم`,`Latest ${waist[0].waist} cm`):''}</span></div>
        <form id="measurement-form" class="sr weight-entry"><input name="waist" type="text" inputmode="decimal" required placeholder="${L('محيط خصرك بالسم','Waist in cm')}" aria-label="${L('محيط الخصر بالسم','Waist in cm')}"><input name="date" type="hidden" value="${today}"><button class="mini" type="submit">${L('سجّل','Log')}</button></form>
        <p id="measurement-status" class="note" role="status"></p>
        ${waist.length?`<details class="weight-history"><summary>${L('كل القياسات','All entries')}</summary><ul class="plain-list">${waist.slice(0,24).map(x=>`<li><span>${shortDate(x.date)}</span><b>${x.waist} ${L('سم','cm')}</b></li>`).join('')}</ul></details>`:''}
      </div>
      <details class="card food-week"><summary>${L('أكلك آخر 7 أيام','Your food, last 7 days')}</summary><div class="table-scroll"><table><thead><tr><th scope="col">${L('اليوم','Day')}</th><th scope="col">${L('السعرات','Calories')}</th><th scope="col">${L('البروتين، جم','Protein, g')}</th></tr></thead><tbody>${summary.rows.map(x=>`<tr><th scope="row">${shortDate(x.date)}</th><td>${x.logged?Math.round(x.kcal).toLocaleString('en'):'—'}</td><td>${x.logged?Math.round(x.protein):'—'}</td></tr>`).join('')}</tbody></table></div></details>
      <details class="card how-we-count"><summary>${L('كيف نحسب؟','How we calculate')}</summary><ul>
        <li>${L('معدل الأكل من الأيام اللي سجلت فيها بس، والأيام الفاضية ما تنحسب صفر.','Average intake uses logged days only; empty days are not counted as zero.')}</li>
        <li>${L('التمرين ينحسب كامل لما تسجّل كل مجموعاته بيومه. لو ما سجلت، ما يعني إنك ما تمرنت.','A workout counts as complete when every set is logged on its day. A missing log does not mean you skipped it.')}</li>
        <li>${L('الوزن يتغير من يوم ليوم بالماء والأكل والتوقيت. شوف الاتجاه على كم أسبوع، ولا تغيّر سعراتك على قياس واحد.','Weight moves day to day with water, food and timing. Watch the trend over weeks and don’t change your calories on one reading.')}</li>
        <li>${L('أعلى وزن ومجموع التكرارات يتقارنون للحركة نفسها بس، مو بين أجهزة أو حركات مختلفة. البلانك بالثواني.','Top weight and total reps compare the same movement only, not different machines or movements. Planks count seconds.')}</li>
        <li>${L('قِس خصرك بنفس الظروف كل مرة. هذي متابعة شخصية، مو تقييم طبي.','Measure your waist under the same conditions each time. This is personal tracking, not a medical assessment.')}</li>
        <li>${L('بياناتك محفوظة بهذا المتصفح بس وما تتزامن مع أجهزة ثانية. احفظ نسخة من الإعدادات.','Your data stays in this browser and does not sync. Save a copy from Settings.')}</li>
      </ul></details>`);
    renderStrength();
  }
  function weightChart(weights) {
    const list=weights.slice(-30);if(!list.length)return '';
    if(list.length<2)return `<p class="msg">${L('سجّل وزنين على الأقل ويطلع لك الخط.','Log two weights to draw the line.')}</p>`;
    const lo=Math.floor(Math.min(...list.map(x=>x.w))-1),hi=Math.ceil(Math.max(...list.map(x=>x.w))+1);
    const minDate=list[0].d,maxDate=list.at(-1).d,span=Math.max(1,dayDistance(minDate,maxDate));
    const points=list.map(x=>[58+dayDistance(minDate,x.d)/span*470,180-(x.w-lo)/(hi-lo)*145]);
    const axisDate=date=>new Intl.DateTimeFormat(english()?'en-GB':'ar-u-nu-latn-ca-gregory',{day:'numeric',month:'short'}).format(new Date(`${date}T12:00:00`));
    // Time runs left to right in both languages; direction:ltr keeps the labels anchored where they are drawn
    return `<svg class="progress-chart" viewBox="0 0 580 225" direction="ltr" role="img" aria-label="${escape(L(`خط الوزن من ${minDate} إلى ${maxDate}، من ${lo} إلى ${hi} كجم. الأرقام في «كل القياسات».`,`Weight from ${minDate} to ${maxDate}, ${lo} to ${hi} kg. Values are under “All entries”.`))}"><path d="M58 30v150h470" stroke="#8e8067" fill="none"/><text x="48" y="38" text-anchor="end" fill="currentColor">${hi}</text><text x="48" y="182" text-anchor="end" fill="currentColor">${lo}</text><text x="58" y="210" text-anchor="start" fill="currentColor">${axisDate(minDate)}</text><text x="528" y="210" text-anchor="end" fill="currentColor">${axisDate(maxDate)}</text><polyline fill="none" stroke="#e0c89e" stroke-width="3" points="${points.map(p=>p.join(',')).join(' ')}"/>${points.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#e0c89e"/>`).join('')}</svg>`;
  }
  function renderStrength() {
    const select=progress.querySelector('#progress-exercise'),out=progress.querySelector('#progress-strength');if(!select||!out)return;
    strengthPick=select.value;
    const ex=data.exercises[select.value],history=exerciseHistory(state.logs,select.value),mixed=new Set(history.map(x=>x.variant)).size>1;
    out.innerHTML=history.length?`<div class="table-scroll"><table><thead><tr><th scope="col">${L('اليوم','Day')}</th><th scope="col">${L('أعلى وزن، كجم','Top weight, kg')}</th><th scope="col">${ex.seconds?L('مجموع الثواني','Total seconds'):L('مجموع التكرارات','Total reps')}</th></tr></thead><tbody>${history.slice(-12).reverse().map(x=>`<tr><th scope="row">${shortDate(x.date)}${mixed?`<small>${escape(x.variant)}</small>`:''}</th><td>${x.maxWeight}</td><td>${ex.seconds?x.seconds:x.reps}</td></tr>`).join('')}</tbody></table></div>`:'';
  }
  // Home's «ابدأ التمرين»: the running workout, or the suggested day started now, opened at its first exercise with sets left
  function startToday() {
    closeStale();
    if(state.active)selectedDay=state.active.dayIndex;
    else{selectedDay=suggestedDay(data,state);if(!save({...(pendingDraft||state),active:{date:dayKey(),program:state.program,dayIndex:selectedDay,start:Date.now()}})){mode='list';view='today';render();return;}}
    open(firstOpen(),false);
  }
  function setProgram(program) {
    if(!['4','5'].includes(program)||state.active)return;
    if(program!==state.program&&!save({...(pendingDraft||state),program}))return;
    selectedDay=suggestedDay(data,state);current=firstOpen();mode='list';finished=null;view='today';render();renderProgress();
  }
  window.MdaarTraining={setProgram,startToday};
  host.addEventListener('click',event=>{
    const target=event.target.closest('button');if(!target)return;
    if(target.dataset.trainingRetry!==undefined){retryPending();return;}
    if(target.dataset.wkView){view=target.dataset.wkView;mode='list';if(view==='history')finished=null;render();window.scrollTo({top:0});return;}
    if(target.dataset.wkProgram){setProgram(target.dataset.wkProgram);return;}
    if(target.dataset.wkDay!==undefined){
      const index=Number(target.dataset.wkDay);
      if(state.active&&state.active.dayIndex!==index){bridge.announce(L('عندك تمرين شغّال. اضغط «إنهاء التمرين» أول.','A workout is running. Finish it first.'));return;}
      selectedDay=index;current=firstOpen();finished=null;render();return;
    }
    // Start the clock (once) and open the first exercise with sets left
    if(target.dataset.wkGo!==undefined){
      if(!state.active&&!save({...(pendingDraft||state),active:{date:dayKey(),program:state.program,dayIndex:selectedDay,start:Date.now()}}))return;
      open(firstOpen(),false);return;
    }
    if(target.dataset.wkOpen!==undefined){open(Number(target.dataset.wkOpen));return;}
    if(target.dataset.wkStep){open(current+Number(target.dataset.wkStep));return;}
    if(target.dataset.wkList!==undefined){mode='list';render();window.scrollTo({top:0});return;}
    if(target.dataset.wkFinish!==undefined){finish();return;}
    // The book's clip plays here; a new tab only if the browser has no dialog support
    if(target.dataset.wkPlay){
      if(!openPlayer(target.dataset.wkPlay)){const url=safeVideo(movementOf(target.dataset.wkPlay).video);if(url)window.open(url,'_blank','noopener');}
      return;
    }
    // The picture, its video and the logged movement follow the choice
    if(target.dataset.wkSwap){
      const id=target.dataset.wkSwap;
      if(save({...(pendingDraft||state),choice:{...state.choice,[id]:target.dataset.name}})){redraw('.wk-stage',stage());host.querySelector(`[data-wk-swap="${id}"][aria-pressed="true"]`)?.focus();}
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
    if(!validDay(values.date)||values.date>dayKey()||!Number.isFinite(waist)||waist<30||waist>250){progress.querySelector('#measurement-status').textContent=L('اكتب محيط خصرك بالسم، رقم من 30 إلى 250.','Enter your waist in cm, between 30 and 250.');return;}
    const base=pendingDraft||state,draft={...base,measurements:[...base.measurements.filter(x=>x.date!==values.date),{date:values.date,waist}]};
    if(save(draft)){renderProgress();progress.querySelector('#measurement-status').textContent=L('انحفظ القياس ✓','Saved ✓');}
    else storageFailure(progress.querySelector('#measurement-status'));
  });
  window.addEventListener('mdaar:change',event=>{
    const key=event.detail?.key;
    if(key===TRAINING_KEY||key===REST_KEY)return;
    state=cleanState(bridge.load(TRAINING_KEY,null),data);
    if(key==='all'){pendingDraft=null;finished=null;selectedDay=suggestedDay(data,state);mode=isLive()?'focus':'list';current=firstOpen();render();}
    renderProgress();
  });
  // Coming back to the tab on a new day opens that day's workout
  window.addEventListener('mdaar:tab',event=>{closePlayer();tick();if(event.detail==='training'&&!state.active){closeStale();const day=suggestedDay(data,state);if(day!==selectedDay){selectedDay=day;mode='list';current=firstOpen();finished=null;render();}}});
  render();renderProgress();host.dataset.trainingReady='true';setInterval(tick,1000);
}
if (typeof document !== 'undefined') {
  if(window.Mdaar)mountTraining();
  else window.addEventListener('mdaar:ready',mountTraining,{once:true});
}
