// «يومك»: today's food, today's workout and the latest weight, each with one next step. Only the user's own local data.
import {cleanState,suggestedDay,TRAINING_KEY} from './training.mjs';
const M=window.Mdaar;
let trainingData=null;
fetch('/Mdaar21/data/training-programs.json').then(response=>{if(!response.ok)throw Error('unavailable');return response.json();}).then(data=>{trainingData=data;renderOverview();}).catch(()=>{});
const $=id=>document.getElementById(id);
const english=()=>M.getLanguage()==='en';
const text=(ar,en)=>english()?en:ar;
const esc=value=>M.esc(String(value));
const number=(n,d=0)=>new Intl.NumberFormat('en-US',{maximumFractionDigits:d}).format(Number.isFinite(n)?n:0);
const pct=(part,whole)=>whole>0?Math.max(0,Math.min(100,part/whole*100)):0;
function dayKey(date=new Date()){return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
const daysSince=date=>Math.round((Date.parse(dayKey())-Date.parse(date))/864e5);
const plural=(n,[one,two,few,many])=>n===1?one:n===2?two:`${number(n)} ${n%100>=3&&n%100<=10?few:many}`;

function foodCard(target,rows,latest){
 const eaten=rows.reduce((sum,row)=>{for(const key of ['k','p','c','f'])sum[key]+=Number.isFinite(row[key])?row[key]:0;return sum;},{k:0,p:0,c:0,f:0});
 const count=`<span class="today-tag" id="home-food-state" data-value="${rows.length}">${rows.length?text(plural(rows.length,['أكلة وحدة','أكلتين','أكلات','أكلة']),`${rows.length} logged`):text('ما سجلت شي','Nothing logged')}</span>`;
 if(!target)return `<article class="today-card food-card is-start"><div class="today-card-head"><h2>${text('أول خطوة','First step')}</h2>${count}</div>
  <p class="today-big">${text('احسب سعراتك','Find your daily target')}</p>
  <p class="today-sub">${text('عمرك وطولك ووزنك ونشاطك، ويطلع لك كم سعرة تحتاج باليوم وكم بروتين.','Age, height, weight and activity give you a daily calorie and protein target.')}</p>
  ${rows.length?`<p class="today-sub">${text(`أكلت اليوم <b id="home-calories" data-value="${eaten.k}">${number(eaten.k)}</b> سعرة`,`Today so far: <b id="home-calories" data-value="${eaten.k}">${number(eaten.k)}</b> kcal`)}</p>`:''}
  <button class="go" type="button" data-ex-jump="calc">${text('احسب سعراتي','Calculate my target')}</button></article>`;
 const left=target.kcal-eaten.k,over=left<0;
 const bar=(id,label,got,goal)=>`<div class="macro-bar"><span>${label}</span><b id="${id}">${number(got)} <small>/ ${number(goal)} ${text('جم','g')}</small></b><i style="--w:${pct(got,goal).toFixed(1)}%"></i></div>`;
 const moved=latest&&Number.isFinite(target.w)?Math.round((latest.w-target.w)*10)/10:0;
 return `<article class="today-card food-card"><div class="today-card-head"><h2>${text('أكلك اليوم','Food today')}</h2>${count}</div>
  <div class="food-ring${over?' is-over':''}" style="--p:${pct(eaten.k,target.kcal).toFixed(1)}%"><div><strong id="home-calories" data-value="${eaten.k}">${number(eaten.k)}</strong><small>${text('من','of')} <span id="home-target" data-value="${target.kcal}">${number(target.kcal)}</span> ${text('سعرة','kcal')}</small></div></div>
  <p class="food-left">${over?text(`زدت <b>${number(-left)}</b> سعرة عن هدفك`,`<b>${number(-left)}</b> kcal over your target`):text(`باقي لك <b>${number(left)}</b> سعرة`,`<b>${number(left)}</b> kcal left`)}</p>
  <div class="macro-bars">${bar('home-protein',text('بروتين','Protein'),eaten.p,target.p)}${bar('home-carbs',text('كارب','Carbs'),eaten.c,target.c)}${bar('home-fat',text('دهون','Fat'),eaten.f,target.f)}</div>
  <button class="go" type="button" data-ex-jump="diary" data-home-add>${text('＋ سجّل أكلة','＋ Log food')}</button>
  ${Math.abs(moved)>=3?`<p class="today-hint">${text(`وزنك تغيّر ${moved>0?'+':'−'}${Math.abs(moved)} كجم من آخر حساب، فهدفك يحتاج تحديث.`,`Your weight changed ${moved>0?'+':'−'}${Math.abs(moved)} kg since your last calculation.`)} <button class="link-button" type="button" data-ex-jump="calc">${text('احسب من جديد','Recalculate')}</button></p>`:''}</article>`;
}

function trainingCard(){
 if(!trainingData)return `<article class="today-card training-card"><div class="today-card-head"><h2>${text('تمرينك','Your workout')}</h2></div><p class="today-sub" role="status">${text('جاري تحميل البرنامج…','Loading the programme…')}</p><button class="go g" type="button" data-ex-jump="training">${text('افتح التمارين','Open training')}</button></article>`;
 const state=cleanState(M.load(TRAINING_KEY,null),trainingData),today=dayKey();
 const index=suggestedDay(trainingData,state),day=trainingData.programs[state.program].days[index];
 const sets=day.exercises.reduce((sum,id)=>sum+trainingData.exercises[id].sets,0);
 const done=state.logs.filter(x=>x.date===today&&x.program===state.program&&x.dayIndex===index).length;
 const live=Boolean(state.active&&state.active.date===today);
 const finished=!state.active&&state.sessions.some(s=>s.date===today&&s.program===state.program&&s.dayIndex===index);
 const name=esc(english()?day.en:day.name);
 const tag=`<span class="today-tag" id="home-training-count" data-value="${state.logs.length}">${text(`برنامج ${state.program} أيام`,`${state.program}-day programme`)}</span>`;
 if(finished)return `<article class="today-card training-card is-done"><div class="today-card-head"><h2>${text('تمرينك','Your workout')}</h2>${tag}</div>
  <p class="today-big">${text('خلصت تمرين اليوم ✓','Today’s workout is done ✓')}</p><p class="today-sub">${name} · ${text(`${plural(done,['مجموعة وحدة','مجموعتين','مجموعات','مجموعة'])} مسجلة`,`${done} sets logged`)}</p>
  <button class="go g" type="button" data-ex-jump="training">${text('شوف التمارين','See training')}</button></article>`;
 return `<article class="today-card training-card"><div class="today-card-head"><h2>${live?text('تمرينك شغّال','Workout running'):text('تمرينك الجاي','Next workout')}</h2>${tag}</div>
  <p class="today-big">${name}</p>
  <p class="today-sub">${text(`${plural(day.exercises.length,['تمرين واحد','تمرينين','تمارين','تمرين'])} · ${plural(sets,['مجموعة وحدة','مجموعتين','مجموعات','مجموعة'])}`,`${day.exercises.length} exercises · ${sets} sets`)}</p>
  ${done?`<div class="macro-bar is-sets"><span>${text('سجلت','Logged')}</span><b>${number(done)} <small>/ ${number(sets)}</small></b><i style="--w:${pct(done,sets).toFixed(1)}%"></i></div>`:''}
  <button class="go" type="button" data-home-start>${live||done?text('كمّل التمرين','Continue workout'):text('ابدأ التمرين','Start workout')}</button></article>`;
}

function weightCard(weights){
 const list=weights.filter(x=>x&&typeof x.d==='string'&&Number.isFinite(x.w)).sort((a,b)=>a.d.localeCompare(b.d)),last=list.at(-1),before=list.at(-2);
 const ago=last?daysSince(last.d):null,due=ago===null||ago>=7;
 const when=ago===null?'':ago<=0?text('اليوم','today'):ago===1?text('أمس','yesterday'):ago===2?text('قبل يومين','2 days ago'):text(`قبل ${number(ago)} ${ago<=10?'أيام':'يوم'}`,`${ago} days ago`);
 const change=last&&before?Math.round((last.w-before.w)*10)/10:null;
 return `<article class="today-card weight-today${due?' is-due':''}"><div class="today-card-head"><h2>${text('وزنك','Your weight')}</h2>${last?`<span class="today-tag" id="home-weight-state">${when}</span>`:''}</div>
  ${last?`<p class="today-big">${number(last.w,1)} <small>${text('كجم','kg')}</small></p>`:''}
  <p class="today-sub">${!last?text('سجّل وزنك مرة بالأسبوع، نفس اليوم ونفس الوقت، وتشوف اتجاهك.','Log once a week, same day and time, to see your trend.'):due?text('صار لك أسبوع، وقته تسجّل وزنك.','It’s been a week. Time to log your weight.'):change===null?text('سجّل الأسبوع الجاي وتشوف الفرق.','Log again next week to see the change.'):change===0?text('نفس القياس اللي قبله.','Same as last time.'):text(`${change>0?'+':'−'}${Math.abs(change)} كجم عن القياس اللي قبله`,`${change>0?'+':'−'}${Math.abs(change)} kg since the previous entry`)}</p>
  ${due?`<form class="sr weight-entry" data-home-weight novalidate><input type="text" inputmode="decimal" placeholder="${text('وزنك اليوم بالكجم','Today’s weight in kg')}" aria-label="${text('وزنك اليوم بالكجم','Today’s weight in kg')}"><button class="mini" type="submit">${text('سجّل','Log')}</button></form><p class="note" role="status" data-home-weight-status></p>`:`<button class="go g" type="button" data-ex-jump="progress">${text('شوف تقدمك','See your progress')}</button>`}</article>`;
}

function renderOverview(){
 const box=$('home-today');if(!box)return;
 // Keep what is being typed in the weight box across redraws
 const typing=box.querySelector('[data-home-weight] input'),kept=typing?.value||'',focused=typing&&document.activeElement===typing;
 $('home-date').textContent=new Intl.DateTimeFormat(english()?'en-GB':'ar-u-nu-latn-ca-gregory',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
 const target=M.getTarget(),rows=M.getDiary()?.[dayKey()]||[],weights=M.getWeights()||[];
 const latest=weights.filter(x=>x&&typeof x.d==='string'&&Number.isFinite(x.w)).sort((a,b)=>a.d.localeCompare(b.d)).at(-1);
 box.innerHTML=foodCard(target,rows,latest)+trainingCard()+weightCard(weights);
 const input=box.querySelector('[data-home-weight] input');
 if(input&&kept){input.value=kept;if(focused)input.focus({preventScroll:true});}
}
function language(){document.querySelectorAll('[data-ex-ar]').forEach(node=>node.textContent=node.dataset[english()?'exEn':'exAr']);renderOverview();}
document.addEventListener('click',event=>{
 if(event.target.closest('[data-home-start]')){M.show('training');window.MdaarTraining?.startToday();return;}
 const jump=event.target.closest('[data-ex-jump]');
 if(jump){M.show(jump.dataset.exJump);if(jump.hasAttribute('data-home-add')&&$('add-panel')?.hidden)$('add-open')?.click();return;}
 const program=event.target.closest('[data-ex-program]');
 if(program){M.show('training');window.MdaarTraining?.setProgram(program.dataset.exProgram);}
});
document.addEventListener('submit',event=>{
 const form=event.target.closest('[data-home-weight]');if(!form)return;
 event.preventDefault();
 const status=form.parentElement.querySelector('[data-home-weight-status]');
 if(!M.addWeight(form.querySelector('input').value)&&status)status.textContent=text('اكتب وزنك بالكجم، رقم من 30 إلى 300.','Enter your weight in kg, between 30 and 300.');
});
window.addEventListener('mdaar:change',event=>{if(event.detail?.key!=='mdaar_rest_deadline')renderOverview();});
window.addEventListener('mdaar:language',language);
window.addEventListener('mdaar:tab',event=>{document.body.dataset.view=event.detail;if(event.detail==='home')renderOverview();});
function lineIcon(paths){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','20');svg.setAttribute('height','20');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.5');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');for(const d of paths){const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',d);svg.append(path);}return svg;}
const navIcons={training:['m5 4-1 1 15 15 1-1M2 8l6-6M16 22l6-6M4 11l7-7M13 20l7-7'],progress:['M4 4v16h17M8 15l4-5 4 2 5-7']};
for(const [tab,paths]of Object.entries(navIcons)){const node=document.querySelector(`#tabs [data-t="${tab}"]>[aria-hidden]`);if(node)node.replaceWith(lineIcon(paths));}

// The app opens on «يومك»
document.body.dataset.view='home';
document.querySelectorAll('#tabs button[data-t]').forEach(button=>button.setAttribute('aria-current',button.dataset.t==='home'?'page':'false'));
language();
