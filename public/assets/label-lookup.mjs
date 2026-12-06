// Finds a ready-made product's real nutrition label on Open Food Facts, an open database of food labels.
// Only the product's name or barcode is sent; nothing from the person's records.
import {tokens,expand} from './food-search.mjs';

export const LABEL_ORIGIN='https://search.openfoodfacts.org';
const FIELDS='code,product_name,product_name_ar,product_name_en,brands,quantity,serving_quantity,nutriments';
// Words that say nothing about which product it is
const FILLER=new Set(['xx','al','el','the','and','co','company','شركه','ml','g','gm','gr','kg','l','مل','جم','جرام','غرام','لتر','حبه','عبوه','علبه','pack','piece','bar','bag','can','bottle']);
const words=value=>tokens(value).filter(w=>w.length>1&&!FILLER.has(w)&&!/\d/.test(w));
// Names written apart or together are the same name («Kit Kat», «KitKat»), so each pair of words also counts joined
const withJoined=list=>[...list,...list.slice(1).map((w,i)=>list[i]+w)];
// The words left after dropping those in keep, a joined pair counting as one word
function besides(list,keep){
 const left=[];
 for(let i=0;i<list.length;i++){if(i+1<list.length&&keep.has(list[i]+list[i+1])){i++;continue}if(!keep.has(list[i]))left.push(list[i])}
 return left;
}
// Words that make it a different kind of food from the same brand (written as tokens() writes them)
const FORMS=new Set(['ice','icecream','ايس','ايسكريم','بوظه','drink','drinks','مشروب','شراب','shake','milkshake','cereal','cereals','spread','cake','كيك','كيكه','cookie','cookies','بسكويت','biscuit','wafer','ويفر','waffle','وافل','protein','بروتين','powder','بودره','sauce','صوص','syrup']);
// Words that only say it is the usual one, so they do not make a name less plain («لبن نادك ساده» is the plain laban)
const PLAIN=new Set(['ساده','plain','original','اصلي','classic','كلاسيك','natural','طبيعي','fresh','طازج','طازه','regular','عادي','full','fat','كامل','دسم','small','صغير','large','كبير','big','family','عائلي','pack','حجم']);
const has=(set,word)=>expand(word).some(w=>set.has(w));

/** Calories, protein, carbs and fat per 100 g or ml, only when the label gives all four and they agree with each other. */
export function per100(n){
 let k=Number(n?.['energy-kcal_100g']);const kj=Number(n?.['energy-kj_100g']);
 if(!Number.isFinite(k)&&Number.isFinite(kj))k=kj/4.184;
 const v=[k,n?.proteins_100g,n?.carbohydrates_100g,n?.fat_100g].map(Number);
 if(!v.every(x=>Number.isFinite(x)&&x>=0)||v[0]>900||v[1]+v[2]+v[3]>101)return null;
 const [kk,p,c,f]=v,e=4*p+4*c+9*f;
 // Zero only for something with nothing in it (a diet drink); otherwise the calories must match
 // the protein, carbs and fat beside them, which catches typos and per-serving numbers typed as per 100
 if(kk===0?p+c+f>1:e>20&&Math.abs(kk-e)>Math.max(20,e*.25))return null;
 return {k:kk,p,c,f};
}

const UNITS=[['ml',1,'مل'],['cl',10,'مل'],['ltr',1000,'مل'],['liter',1000,'مل'],['litre',1000,'مل'],['l',1000,'مل'],['مل',1,'مل'],['لتر',1000,'مل'],
 ['kg',1000,'جم'],['كجم',1000,'جم'],['كغ',1000,'جم'],['كيلو',1000,'جم'],['grams',1,'جم'],['gram',1,'جم'],['gm',1,'جم'],['gr',1,'جم'],['g',1,'جم'],['جرام',1,'جم'],['غرام',1,'جم'],['جم',1,'جم'],['غ',1,'جم']];
const SIZE=new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${UNITS.map(u=>u[0]).join('|')})(?![a-z\\u0600-\\u06ff])`,'g');
/** One piece's amount from the pack text: "180 ml", "6 x 170 g", "1.4L", "٦٠جرام"; a bare "180" has no unit (u null). Null when it does not say. */
export function packSize(quantity){
 const text=String(quantity??'').toLowerCase().replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/(\d),(\d)/g,'$1.$2').trim();
 if(/^\d{1,4}$/.test(text)){const a=Number(text);return a>=5?{a,u:null}:null}
 const all=[...text.matchAll(SIZE)];if(!all.length)return null;
 const [,amount,unit]=all[all.length-1],[,times,u]=UNITS.find(x=>x[0]===unit),a=Math.round(Number(amount)*times);
 return a>=1&&a<=100000?{a,u}:null;
}

const names=hit=>[hit?.product_name_ar,hit?.product_name,hit?.product_name_en].filter(n=>typeof n==='string'&&n.trim());
// Drinks are measured in ml when the pack text gives only a number
const DRINKS=new Set(['لبن','حليب','عصير','مشروب','شراب','ماء','مويه','كولا','عيران','قهوه','شاي','laban','milk','juice','drink','cola','water','soda','ayran','coffee','tea','pepsi','بيبسي']);
const SOLIDS=new Set(['chocolate','شوكولاته','cheese','جبن','جبنه','powder','بودره','biscuit','بسكويت','cake','كيك','wafer','ويفر','candy','cereal','spread']);
const drinkUnit=hit=>{const w=names(hit).flatMap(words);return w.some(x=>DRINKS.has(x))&&!w.some(x=>SOLIDS.has(x))?'مل':null};
const brandsOf=hit=>[].concat(hit?.brands??[]).join(' ');
const clean=text=>String(text||'').replace(/\s+/g,' ').trim().slice(0,80);

// How well one label fits what was asked: same brand, the product's words, nothing that makes it another food.
// named: each wording's words besides the brand; brandOnly: the person typed just the brand (Pepsi, كيت كات), so the brand is the product.
function judge(hit,{asked,named,typedNamed,brandWords,brandOnly,keep}){
 const label=per100(hit?.nutriments);if(!label)return null;
 const all=new Set([...names(hit),brandsOf(hit)].flatMap(n=>withJoined(words(n))));
 // The label may file it under the product line instead of the company (Snickers rather than Mars)
 if(brandWords.length&&!brandWords.some(w=>all.has(w))&&!withJoined(words(brandsOf(hit))).some(w=>asked.some(q=>q.includes(w))))return null;
 const fit=n=>n.filter(w=>has(all,w)).length/n.length;
 const score=brandOnly||!named.length?1:Math.max(...named.map(fit));
 if(score<.5)return null;
 // What the person typed outranks the other wordings, which only translate it and can get it wrong (لبن is laban, not milk)
 const typed=brandOnly||!typedNamed.length?1:fit(typedNamed);
 // Words in its name nobody asked for, on whichever of its names is closest. One that turns it into another kind of food
 // rules it out («Snickers Ice Cream» is not «Snickers»); otherwise the plainer name wins among equal matches.
 const read=names(hit).map(n=>({n,extras:besides(words(n),keep)})).sort((a,b)=>a.extras.length-b.extras.length),extras=read[0]?.extras||[];
 if(extras.some(w=>FORMS.has(w)))return null;
 const own=new Set(names(hit).flatMap(n=>besides(words(n),new Set(brandWords))));
 const serving=Number(hit.serving_quantity);
 return {hit,label,typed,score,extra:extras.filter(w=>!PLAIN.has(w)).length,own,size:packSize(hit.quantity),serving:Number.isFinite(serving)&&serving>=5&&serving<=1500?serving:null,
  name:clean(read[0]?.n),code:typeof hit.code==='string'&&/^\d{6,14}$/.test(hit.code)?hit.code:'',gulf:/^62[789]/.test(String(hit.code||''))};
}
const close=(a,b)=>Math.abs(a.k-b.k)<=Math.max(2,.04*Math.max(a.k,b.k))&&['p','c','f'].every(x=>Math.abs(a[x]-b[x])<=Math.max(.4,.08*Math.max(a[x],b[x])));
const median=list=>{const s=[...list].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};
// Closest to what was typed first, then to any wording, then the plainest, then one sold in the Gulf, then the one most entries agree on
const rank=(a,b)=>b.typed-a.typed||b.score-a.score||a.extra-b.extra||b.gulf-a.gulf||(b.count||1)-(a.count||1);

/**
 * The real labels that fit, best first, at most four. queries[0] is what the person typed; the others are other wordings of it.
 * Entries of the same product (same numbers) are counted together, and a lone entry that contradicts
 * several matching ones of the same product is dropped as a typo.
 */
export function labelOptions(hits,queries,brands=[]){
 const asked=queries.map(words).filter(w=>w.length),brandWords=[...new Set([].concat(brands).flatMap(b=>{const w=words(b);return w.length>1?[...w,w.join('')]:w}))];
 if(!asked.length||!Array.isArray(hits))return [];
 const typed=words(queries[0]),named=asked.map(want=>besides(want,new Set(brandWords))).filter(n=>n.length),typedNamed=besides(typed,new Set(brandWords));
 const context={asked:asked.map(withJoined),brandWords,named,typedNamed,brandOnly:typed.length>0&&!typedNamed.length,
  keep:new Set([...asked.flatMap(withJoined).flatMap(expand),...brandWords])};
 const judged=hits.map(h=>judge(h,context)).filter(Boolean).sort(rank);
 const groups=[];
 for(const j of judged){const g=groups.find(g=>close(g.members[0].label,j.label));if(g)g.members.push(j);else groups.push({members:[j]})}
 for(const g of groups){g.own=new Set(g.members.flatMap(m=>[...m.own]))}
 const kept=groups.filter(g=>!(g.members.length===1&&g.own.size&&groups.some(o=>o!==g&&o.members.length>=2&&[...g.own].every(w=>o.own.has(w)))));
 return kept.map(g=>{
  const best=g.members[0],L=g.members.map(m=>m.label),sizes=g.members.map(m=>m.size).filter(Boolean);
  // The smallest pack is the single one; the unit comes from whichever entry says it
  const unit=sizes.find(s=>s.u)?.u||drinkUnit(best.hit),piece=sizes.filter(s=>s.a>=5&&s.a<=600).sort((a,b)=>a.a-b.a)[0],servings=g.members.map(m=>m.serving).filter(s=>s&&s<=600);
  return {name:best.name,code:best.code,label:{k:median(L.map(x=>x.k)),p:median(L.map(x=>x.p)),c:median(L.map(x=>x.c)),f:median(L.map(x=>x.f))},
   count:g.members.length,size:piece?{a:piece.a,u:piece.u||unit}:null,serving:servings.length?Math.min(...servings):best.serving,unit,
   typed:best.typed,score:best.score,extra:Math.min(...g.members.map(m=>m.extra)),gulf:g.members.some(m=>m.gulf)};
 }).sort(rank).slice(0,4).map(({typed,score,extra,gulf,...option})=>option);
}

// Characters the search reads as instructions rather than words
const plain=q=>String(q||'').replace(/[:"()[\]{}^~*?\\/!]+/g,' ').replace(/(^|\s)[+-]+/g,' ').replace(/\s+/g,' ').trim().slice(0,120);
async function search(q,{fetch,timeout}){
 const response=await fetch(`${LABEL_ORIGIN}/search?q=${encodeURIComponent(q)}&page_size=20&fields=${FIELDS}`,{signal:AbortSignal.timeout(timeout),credentials:'omit',referrerPolicy:'no-referrer'});
 if(!response.ok)return [];
 const hits=(await response.json())?.hits;return Array.isArray(hits)?hits:[];
}

/** Searches every wording at once (the name as typed, its English name, its brand) and returns the labels that fit. Network trouble only means "no label". */
export async function findLabels(queries,brands=[],{fetch=globalThis.fetch,timeout=5000}={}){
 const list=[...new Set(queries.map(plain).filter(Boolean))].slice(0,4);
 const found=await Promise.all(list.map(q=>search(q,{fetch,timeout}).catch(()=>[])));
 const seen=new Set(),hits=[];
 for(const hit of found.flat()){const id=hit?.code||JSON.stringify(names(hit));if(!seen.has(id)){seen.add(id);hits.push(hit)}}
 return labelOptions(hits,list,brands);
}

/** The digits of a barcode typed as the name (Arabic digits and spaces allowed), or '' when it is not one. */
export function barcodeOf(text){
 const digits=String(text??'').replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[\s-]+/g,'');
 return /^\d{8,14}$/.test(digits)?digits:'';
}
/** The product with this barcode: {name, option} where option is null when its label is missing; null when unknown. */
export async function findBarcode(text,{fetch=globalThis.fetch,timeout=5000}={}){
 const code=barcodeOf(text);if(!code)return null;
 const codes=[...new Set([code,code.padStart(13,'0')])];
 try{
  const hit=(await search(codes.map(c=>'code:'+c).join(' OR '),{fetch,timeout})).find(h=>codes.includes(String(h?.code)));
  if(!hit)return null;
  const label=per100(hit.nutriments),size=packSize(hit.quantity),serving=Number(hit.serving_quantity),name=clean(names(hit)[0]||brandsOf(hit).replace(/xx:/g,''))||'منتج';
  const unit=size?.u||drinkUnit(hit);
  return {name,option:label?{name,code:String(hit.code),label,count:1,size:size&&size.a>=5&&size.a<=600?{a:size.a,u:unit}:null,
   serving:Number.isFinite(serving)&&serving>=5&&serving<=1500?serving:null,unit}:null};
 }catch{return null}
}
