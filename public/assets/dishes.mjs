// «حدد الجرامات»: any food, logged by grams. A dish opens split into its parts (how much rice, how much
// chicken); any other food opens as one line with its usual serving in grams, and anything can be added.
// Values are per 100 g (100 ml for drinks), rounded from common food tables. They are estimates; the user
// sets every amount and can add or remove parts.
import {parseNumber} from "./core.mjs";
import {search} from "./food-search.mjs";

export const PARTS={
 kabsaRice:{ar:'رز كبسة مطبوخ',en:'Kabsa rice, cooked with oil',v:[165,3,28,4.5]},
 rice:{ar:'رز أبيض مطبوخ',en:'Cooked white rice',v:[130,2.7,28.2,0.3]},
 chicken:{ar:'دجاج بالجلد',en:'Chicken with skin',v:[239,27.3,0,13.6]},
 breast:{ar:'صدر دجاج مشوي',en:'Grilled chicken breast',v:[165,31,0,3.6]},
 lamb:{ar:'لحم غنم',en:'Lamb',v:[258,25.5,0,16.5]},
 shawarma:{ar:'دجاج شاورما',en:'Chicken shawarma',v:[200,24,2,11]},
 patty:{ar:'لحم برجر مشوي',en:'Grilled beef patty',v:[254,25.8,0,16.4]},
 bolognese:{ar:'صلصة لحم مفروم',en:'Meat sauce',v:[150,10,6,9.5]},
 jareesh:{ar:'جريش مطبوخ',en:'Cooked jareesh',v:[110,4,18,2.5]},
 harees:{ar:'هريس (قمح ولحم)',en:'Harees (wheat and meat)',v:[120,6,17,3]},
 dough:{ar:'عجينة مرقوق',en:'Marqooq dough',v:[130,4,26,1]},
 foul:{ar:'فول مدمس',en:'Cooked fava beans',v:[110,7.6,19.6,0.4]},
 pasta:{ar:'باستا مطبوخة',en:'Cooked pasta',v:[158,5.8,31,0.9]},
 pita:{ar:'خبز عربي',en:'Pita bread',v:[275,9.1,55.7,1.2]},
 samouli:{ar:'خبز صامولي',en:'Samouli bread',v:[270,9,50,3.5]},
 bun:{ar:'خبز برجر',en:'Burger bun',v:[279,9.5,50,4.3]},
 fries:{ar:'بطاطس مقلية',en:'French fries',v:[312,3.4,41,15]},
 veg:{ar:'خضار مطبوخة',en:'Cooked vegetables',v:[35,1.5,7,0.3]},
 salad:{ar:'سلطة خضار',en:'Vegetable salad',v:[20,1,4,0.2]},
 greens:{ar:'خس وطماط',en:'Lettuce and tomato',v:[17,0.9,3.4,0.2]},
 pickles:{ar:'مخلل',en:'Pickles',v:[12,0.3,2.3,0.2]},
 daqoos:{ar:'دقوس',en:'Daqoos tomato sauce',v:[30,1,6,0.4]},
 tomatoSauce:{ar:'صلصة طماط',en:'Tomato sauce',v:[50,1.4,8,1.5]},
 cheddar:{ar:'جبنة شيدر',en:'Cheddar',v:[403,24.9,1.3,33]},
 parmesan:{ar:'جبنة بارميزان',en:'Parmesan',v:[392,35.8,3.2,25.8]},
 toum:{ar:'ثومية',en:'Garlic sauce',v:[500,1,6,52]},
 sauce:{ar:'صوص أو مايونيز',en:'Sauce or mayo',v:[400,1,12,39]},
 ghee:{ar:'سمن',en:'Ghee',v:[876,0.3,0,99.5]},
 oil:{ar:'زيت زيتون',en:'Olive oil',v:[884,0,0,100]},
};
const BASE=Object.keys(PARTS);
// A usual plate, close to the calories the food list shows for it; the user changes the grams to match theirs
export const DISHES={
 'كبسة دجاج':[['kabsaRice',220],['chicken',110],['salad',50],['daqoos',30]],
 'كبسة لحم':[['kabsaRice',220],['lamb',130],['salad',50],['daqoos',30]],
 'مندي دجاج':[['kabsaRice',220],['chicken',140],['daqoos',30]],
 'جريش':[['jareesh',330],['ghee',5]],
 'مرقوق':[['dough',200],['lamb',60],['veg',120]],
 'هريس':[['harees',270],['ghee',3]],
 'فول':[['foul',180],['oil',6]],
 'شاورما دجاج':[['pita',70],['shawarma',90],['toum',15],['pickles',15]],
 'برجر':[['bun',60],['patty',100],['cheddar',20],['sauce',10],['greens',30]],
 'سباغيتي بولونيز':[['pasta',200],['bolognese',80],['parmesan',5]],
 'ساندويتش دجاج مشوي':[['samouli',70],['breast',90],['greens',30],['sauce',10]],
};
const UNITS={'شاورما دجاج':'ساندويتش','برجر':'ساندويتش','ساندويتش دجاج مشوي':'حبة'};
export const unitOf=name=>hasDish(name)?UNITS[name]||'صحن':'حصة';
const SMALL=new Set(['ghee','oil','sauce','toum','cheddar','parmesan','pickles']);
export const hasDish=name=>Object.hasOwn(DISHES,name);

// The food list joins in: each food becomes a part per 100 g, and remembers its usual serving.
const FOOD={},SERVING={};
export function registerFoods(list,{ml=new Set()}={}){
 for(const x of list){
  if(!(x.g>0)||!x.n)continue;
  const same=BASE.find(id=>PARTS[id].ar===x.n),id=same||'f:'+x.n;
  if(!same)PARTS[id]={ar:x.n,en:x.n,v:[x.k,x.p,x.c,x.f].map(v=>v*100/x.g)};
  if(ml.has(x.n))PARTS[id].ml=true;
  FOOD[x.n]=id;SERVING[x.n]={u:x.u,g:x.g};
 }
}
export const hasGrams=name=>hasDish(name)||Object.hasOwn(FOOD,name);
// Parts that are not on the food list themselves (دقوس، ثومية، سمن…), for search
export const extraParts=()=>BASE.filter(id=>!Object.values(FOOD).includes(id));
export const unitLabel=id=>PARTS[id]?.ml?'مل':'جم';
export function defaultParts(name){
 if(hasDish(name))return DISHES[name].map(([id,g])=>[id,g]);
 if(Object.hasOwn(FOOD,name))return [[FOOD[name],SERVING[name].g]];
 return null;
}
const servingOf=id=>{for(const [n,f] of Object.entries(FOOD))if(f===id)return SERVING[n];return null};
const stepOf=id=>{if(SMALL.has(id))return 5;const s=servingOf(id);if(!s)return 10;return s.g>=150?25:s.g>=40?10:5};
export const firstAmount=id=>{const s=servingOf(id);return s?s.g:SMALL.has(id)?10:100};

export function validParts(parts){return Array.isArray(parts)&&parts.length>0&&parts.length<=12&&parts.every(x=>Array.isArray(x)&&x.length===2&&Object.hasOwn(PARTS,x[0])&&Number.isFinite(x[1])&&x[1]>=0&&x[1]<=2000);}
export function totals(parts){const t=[0,0,0,0];for(const [id,g] of parts){const v=PARTS[id].v;for(let i=0;i<4;i++)t[i]+=v[i]*g/100;}return t;}
// "رز كبسة مطبوخ 220 جم + دجاج 110 جم"; one food alone just says its weight
export function describe(parts,name){
 const shown=parts.filter(([,g])=>g>0);
 if(shown.length===1&&PARTS[shown[0][0]].ar===name)return Math.round(shown[0][1])+' '+unitLabel(shown[0][0]);
 return shown.map(([id,g])=>PARTS[id].ar+' '+Math.round(g)+' '+unitLabel(id)).join(' + ');
}

const M=()=>window.Mdaar;
const en=()=>document.documentElement.lang==='en';
const L=(ar,english)=>en()?english:ar;
const fmt=n=>Math.round(n).toLocaleString('en-US');
const MEALS=['فطور','غداء','عشاء','سناك'],MEAL_EN={'فطور':'Breakfast','غداء':'Lunch','عشاء':'Dinner','سناك':'Snack'};
const name=id=>en()?PARTS[id].en:PARTS[id].ar;
const unitText=id=>PARTS[id]?.ml?L('مل','ml'):L('جم','g');
const day=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const node=(tag,props={},...kids)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==='dataset')Object.assign(n.dataset,v);else if(k==='ariaLabel')n.setAttribute('aria-label',v);else n[k]=v;}n.append(...kids);return n;};
const CLOSE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';

let sheet=null,state=null;
function build(){
 sheet=node('dialog',{id:'dish-sheet',className:'app-sheet'});sheet.setAttribute('aria-labelledby','dish-title');
 sheet.innerHTML=`<div class="sheet-head"><div class="sheet-id"><h2 id="dish-title"></h2><small id="dish-sub"></small></div><button type="button" class="chat-x" id="dish-close">${CLOSE}</button></div>
<div class="sheet-body"><div class="dish-total"><div class="dish-kcal"><strong id="dish-kcal"></strong><span id="dish-kcal-u"></span></div><div class="dish-macros" id="dish-macros"></div></div>
<ul class="dish-parts" id="dish-parts"></ul>
<div class="dish-add"><label for="dish-find" id="dish-add-l"></label><input id="dish-find" type="search" autocomplete="off" maxlength="60"><ul class="dish-found" id="dish-found"></ul></div>
<p class="dish-hint" id="dish-hint"></p></div>
<div class="sheet-foot"><select id="dish-meal"></select><button type="button" class="go" id="dish-save"></button></div>`;
 document.body.append(sheet);
 const $=id=>sheet.querySelector('#'+id);
 const shut=()=>{state=null;sheet.close();};
 $('dish-close').addEventListener('click',shut);
 sheet.addEventListener('click',e=>{if(e.target===sheet)shut();});
 sheet.addEventListener('cancel',()=>{state=null;});
 $('dish-parts').addEventListener('input',e=>{const input=e.target.closest('.part-g');if(!input||!state)return;const i=+input.dataset.i,v=parseNumber(input.value);state.parts[i][1]=Number.isFinite(v)?Math.min(2000,Math.max(0,v)):0;update();});
 $('dish-parts').addEventListener('click',e=>{if(!state)return;const step=e.target.closest('[data-step]'),drop=e.target.closest('[data-drop]');
  if(step){const i=+step.dataset.i,part=state.parts[i],size=stepOf(part[0]);part[1]=Math.min(2000,Math.max(0,Math.round(part[1]/size)*size+size*+step.dataset.step));sheet.querySelector(`.part-g[data-i="${i}"]`).value=String(part[1]);update();}
  else if(drop){state.parts.splice(+drop.dataset.drop,1);render();}});
 $('dish-find').addEventListener('input',found);
 $('dish-found').addEventListener('click',e=>{const b=e.target.closest('[data-pick]');const id=b?.dataset.pick;if(!state||!id||!Object.hasOwn(PARTS,id)||state.parts.length>=12)return;
  state.parts.push([id,firstAmount(id)]);$('dish-find').value='';render();sheet.querySelector(`.part-g[data-i="${state.parts.length-1}"]`)?.focus();});
 $('dish-save').addEventListener('click',save);
}
// Up to six matches for what the user types, from every food and part
function found(){
 const box=sheet.querySelector('#dish-found'),q=sheet.querySelector('#dish-find').value.trim();
 if(!state||!q){box.replaceChildren();return;}
 const used=new Set(state.parts.map(([id])=>id));
 const list=search(Object.keys(PARTS).filter(id=>!used.has(id)),q,id=>PARTS[id].ar,6);
 box.replaceChildren(...(list.length?list.map(id=>node('li',{},node('button',{type:'button',dataset:{pick:id}},node('b',{textContent:name(id)}),node('small',{textContent:fmt(PARTS[id].v[0])+' '+L('سعرة لكل 100 ','kcal per 100 ')+unitText(id)})))):[node('li',{className:'dish-none',textContent:L('ما لقيناها. جرّب كلمة ثانية.','Not found. Try another word.')})]));
}
function update(){
 const t=totals(state.parts),$=id=>sheet.querySelector('#'+id);
 $('dish-kcal').textContent=fmt(t[0]);
 $('dish-macros').replaceChildren(...[[L('بروتين','Protein'),t[1]],[L('كارب','Carbs'),t[2]],[L('دهون','Fat'),t[3]]].map(([k,v])=>node('span',{},node('b',{textContent:fmt(v)}),' '+L('جم','g')+' '+k)));
 state.parts.forEach(([id,g],i)=>{const cell=sheet.querySelector(`.part-kcal[data-i="${i}"]`);if(cell)cell.textContent=fmt(PARTS[id].v[0]*g/100)+' '+L('سعرة','kcal');});
}
function render(){
 const $=id=>sheet.querySelector('#'+id),single=!hasDish(state.name)&&state.parts.length===1&&PARTS[state.parts[0][0]].ar===state.name,serving=SERVING[state.name];
 $('dish-title').textContent=state.name;
 const ml=single&&PARTS[state.parts[0][0]].ml,u=ml?L('مل','ml'):L('جم','g'),ask=ml?L('اكتب الكمية بالمل.','Enter the amount in ml.'):L('اكتب الكمية بالجرام.','Enter the amount in grams.');
 $('dish-sub').textContent=single?(serving&&!/^\d/.test(serving.u)?ask+' '+L(`الحصة المعتادة (${serving.u}) = ${serving.g} ${u}`,`A usual serving is ${serving.g} ${u}.`):ask):L('حدد كم جرام من كل شي في صحنك','Set the grams of each part of your plate');
 $('dish-close').setAttribute('aria-label',L('إغلاق','Close'));
 $('dish-kcal-u').textContent=unitOf(state.name)==='صحن'?L('سعرة للصحن','kcal for the plate'):L('سعرة','kcal');
 $('dish-parts').replaceChildren(...state.parts.map(([id,g],i)=>node('li',{className:'part'},
  node('div',{className:'part-info'},node('b',{textContent:name(id)}),node('small',{className:'part-kcal',dataset:{i}})),
  node('div',{className:'part-amount'},
   node('button',{type:'button',className:'step',textContent:'−',dataset:{step:'-1',i},ariaLabel:L('أنقص ','Less ')+name(id)}),
   node('input',{className:'part-g',inputMode:'decimal',value:String(Math.round(g)),dataset:{i},ariaLabel:unitText(id)+' '+name(id)}),
   node('span',{className:'part-unit',textContent:unitText(id)}),
   node('button',{type:'button',className:'step',textContent:'+',dataset:{step:'1',i},ariaLabel:L('زد ','More ')+name(id)})),
  ...(state.parts.length>1?[node('button',{type:'button',className:'part-x',textContent:'✕',dataset:{drop:String(i)},ariaLabel:L('شيل ','Remove ')+name(id)})]:[]))));
 $('dish-add-l').textContent=L('＋ أضف شي ثاني معه','＋ Add something else');
 $('dish-find').placeholder=L('اكتب: رز، دجاج، زيت، جبن…','Type: rice, chicken, oil…');
 $('dish-find').disabled=state.parts.length>=12;found();
 $('dish-hint').textContent=L('الأوزان للأكل المطبوخ وبدون عظم. السعرات تقريبية، وتقدر تغير أي رقم.','Weights are for cooked food without bones. Calories are approximate; change any number.');
 $('dish-meal').setAttribute('aria-label',L('الوجبة','Meal'));
 $('dish-meal').replaceChildren(...MEALS.map(m=>node('option',{value:m,textContent:en()?MEAL_EN[m]:m,selected:m===state.meal})));
 $('dish-save').textContent=state.index===null?L('أضف لدفتري','Add to my log'):L('احفظ التعديل','Save changes');
 update();
}
function save(){
 if(!state)return;const parts=state.parts.filter(([,g])=>g>0).map(([id,g])=>[id,Math.round(g)]),meal=sheet.querySelector('#dish-meal').value;
 if(!parts.length){M().announce(L('اكتب كمية لشي واحد على الأقل.','Enter an amount for at least one part.'));return;}
 const t=totals(parts),cm=describe(parts,state.name);let saved;
 if(state.index===null)saved=M().addCustom(state.name,unitOf(state.name),t,1,meal,cm,{g:parts});
 else{const diary=M().getDiary(),list=diary[day()]||[],x=list[state.index];if(!x||x.n!==state.name){state=null;sheet.close();return;}
  list[state.index]={...x,u:unitOf(state.name),q:1,m:MEALS.includes(meal)?meal:x.m,cm,g:parts,b:t,k:t[0],p:t[1],c:t[2],f:t[3]};saved=M().save('mdaar_d',diary);}
 M().refresh();
 if(saved)M().announce(state.index===null?L(`انضاف ${state.name} لدفترك`,`${state.name} added to your log`):L('انحفظ التعديل','Changes saved'));
 state=null;sheet.close();
}
// From search: the usual serving, or the parts given. From the log (index): that entry, times how many servings it holds.
export function openDish(dish,{index=null,meal,parts:given}={}){
 if(!M())return;
 let parts=validParts(given)?given.map(([id,g])=>[id,g]):defaultParts(dish),chosen=MEALS.includes(meal)?meal:'غداء';
 if(index!==null){const x=(M().getDiary()[day()]||[])[index];if(!x||x.n!==dish)return;chosen=x.m;
  const own=validParts(x.g),base=own?x.g:parts;if(!base)return;
  const counts=own||x.u===unitOf(dish)||x.u===SERVING[dish]?.u,q=counts&&Number.isFinite(x.q)?Math.min(x.q,100):1;
  parts=base.map(([id,g])=>[id,Math.min(2000,Math.round(g*q))]);}
 if(!parts)return;if(!sheet)build();
 state={name:dish,parts,index,meal:chosen};render();sheet.showModal();
}
