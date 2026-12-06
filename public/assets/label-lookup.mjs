// Looks up a ready-made product's nutrition label on Open Food Facts, an open database of food labels.
// Only the product's name is sent; nothing from the person's records.
import {tokens} from './food-search.mjs';

export const LABEL_ORIGIN='https://search.openfoodfacts.org';
const FIELDS='product_name,product_name_ar,product_name_en,brands,serving_quantity,nutriments';
// Words that say nothing about which product it is
const FILLER=new Set(['xx','ml','g','gm','gr','kg','l','مل','جم','جرام','غرام','لتر','حبه','عبوه','علبه','pack','piece','bar','bag','can','bottle']);
const words=value=>tokens(value).filter(w=>w.length>1&&!FILLER.has(w)&&!/\d/.test(w));
// Words that make it a different kind of food from the same brand (written as tokens() writes them)
const FORMS=new Set(['ice','icecream','ايس','ايسكريم','بوظه','drink','drinks','مشروب','شراب','shake','milkshake','cereal','cereals','spread','cake','كيك','كيكه','cookie','cookies','بسكويت','biscuit','wafer','ويفر','protein','بروتين','powder','بودره','sauce','صوص','syrup']);

/** Calories, protein, carbs and fat per 100 g or ml, only when the label gives all four and they are believable. */
export function per100(n){
 const v=[n?.['energy-kcal_100g'],n?.proteins_100g,n?.carbohydrates_100g,n?.fat_100g].map(Number);
 if(!v.every(x=>Number.isFinite(x)&&x>=0)||v[0]<=0||v[0]>900||v[1]+v[2]+v[3]>101)return null;
 const [k,p,c,f]=v;return {k,p,c,f};
}
const text=hit=>[hit.product_name,hit.product_name_ar,hit.product_name_en,[].concat(hit.brands??[]).join(' ')].join(' ');

/** The hit that is really this product: same brand when one is known, at least half the product's words, and a full label. */
export function pickLabel(hits,query,brand=''){
 const want=words(query),brandWords=words(brand);
 if(!want.length||!Array.isArray(hits))return null;
 let best=null;
 for(const hit of hits){
  const label=per100(hit?.nutriments);if(!label)continue;
  const have=new Set(words(text(hit)));
  // The label may file it under the product line instead of the company (Snickers rather than Mars)
  if(brandWords.length&&!brandWords.some(w=>have.has(w))&&!words([].concat(hit.brands??[]).join(' ')).some(w=>w!=='xx'&&want.includes(w)))continue;
  const named=want.filter(w=>!brandWords.includes(w)),score=named.length?named.filter(w=>have.has(w)).length/named.length:1;
  // Words in its name we did not ask for, on whichever of its Arabic or English names is closest to the query.
  // One that turns it into another kind of food rules it out («Snickers Ice Cream» is not «Snickers»);
  // otherwise the plainer name wins among equal matches.
  const extras=[hit.product_name,hit.product_name_ar,hit.product_name_en].filter(Boolean).map(n=>words(n).filter(w=>!want.includes(w)&&!brandWords.includes(w)))
   .sort((a,b)=>a.length-b.length)[0]||[],extra=extras.length;
  if(score<.5||extras.some(w=>FORMS.has(w))||best&&(score<best.score||score===best.score&&extra>=best.extra))continue;
  const serving=Number(hit.serving_quantity);
  best={score,extra,label,serving:Number.isFinite(serving)&&serving>=5&&serving<=1500?serving:null,name:String(hit.product_name_ar||hit.product_name||hit.product_name_en||'').slice(0,120)};
 }
 return best&&{label:best.label,serving:best.serving,name:best.name};
}

/** Tries each search wording in turn and stops at the first real label. Network trouble only means "no label". */
export async function findLabel(queries,brand='',{fetch=globalThis.fetch,timeout=5000}={}){
 for(const query of [...new Set(queries.map(q=>String(q||'').trim()).filter(Boolean))].slice(0,3)){
  try{
   const response=await fetch(`${LABEL_ORIGIN}/search?q=${encodeURIComponent(query.slice(0,120))}&page_size=12&fields=${FIELDS}`,{signal:AbortSignal.timeout(timeout),credentials:'omit',referrerPolicy:'no-referrer'});
   if(!response.ok)continue;
   const found=pickLabel((await response.json())?.hits,query,brand);
   if(found)return found;
  }catch{}
 }
 return null;
}
