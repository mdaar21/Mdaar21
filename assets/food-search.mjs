// Food search that forgives how people actually type: hamza forms, ة/ه, ى/ي, diacritics, «ال» and «بال»,
// common Saudi and English synonyms (رز، أرز، عيش، rice) and one wrong letter in longer words.
const MARKS=/[ً-ٰٟـ]/g;
export function normalizeText(value){
 return String(value??'').toLowerCase().replace(MARKS,'').replace(/[أإآٱ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي')
  .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}
const stem=t=>t.length>4&&t.startsWith('بال')?t.slice(3):t.length>3&&t.startsWith('ال')?t.slice(2):t;
export const tokens=value=>normalizeText(value).split(' ').filter(Boolean).map(stem);

// Words that mean the same food. Each group is written already normalized.
const GROUPS=[
 ['رز','ارز','عيش','rice'],['دجاج','فراخ','جاج','دجاجه','chicken'],['لحم','لحمه','meat','beef'],['غنم','خروف','لحم غنم','lamb'],
 ['شاهي','شاي','tea'],['قهوه','كوفي','coffee'],['بيض','بيضه','egg','eggs'],['خبز','bread'],['توست','toast'],['حليب','milk'],
 ['زبادي','روب','yogurt','yoghurt'],['جبن','جبنه','cheese'],['تمر','تمور','رطب','dates','date'],['موز','موزه','banana'],
 ['تفاح','تفاحه','apple'],['برتقال','برتقاله','orange'],['بطاطس','بطاطا','بطاطه','potato','potatoes'],['مقليه','مقلي','fries','fried'],
 ['طماطم','طماط','بندوره','tomato'],['برجر','برغر','همبرجر','همبرغر','burger'],['شاورما','شاورمه','شورما','shawarma'],
 ['باستا','مكرونه','معكرونه','pasta','macaroni'],['سباغيتي','سباجيتي','اسباجيتي','اسباغيتي','spaghetti'],['بيتزا','pizza'],
 ['ساندويتش','سندويش','سندويتش','ساندوتش','سندوتش','sandwich'],['شوكولاته','شوكولا','شكولاته','شوكلت','chocolate'],
 ['ايس','ايسكريم','بوظه','icecream'],['كيك','كيكه','cake'],['تونه','تونا','tuna'],['سمك','سمكه','fish'],['سلمون','salmon'],
 ['جمبري','روبيان','قريدس','shrimp'],['عصير','juice'],['شوفان','اوتس','oats','oat','oatmeal'],['سلطه','salad'],
 ['شوربه','شوربا','soup'],['عدس','lentil','lentils'],['حمص','hummus','chickpeas'],['فول','foul'],['كبسه','مكبوس','kabsa'],
 ['مندي','mandi'],['ستيك','steak'],['لوز','almond','almonds'],['عسل','honey'],['سكر','sugar'],['زيت','oil'],['زبده','butter'],
 ['بروتين','protein'],['نودلز','اندومي','noodles'],['كرواسون','كروسان','croissant'],['دونات','دونتس','donut','doughnut'],
 ['فشار','popcorn'],['شيبس','شبس','chips'],['عنب','grapes','grape'],['بطيخ','حبحب','watermelon'],['فراوله','strawberry'],
 ['مانجو','منجا','mango'],['افوكادو','avocado'],['بروكلي','broccoli'],['خيار','cucumber'],['جزر','carrot'],['كرك','karak'],
 ['لاتيه','لاتي','latte'],['كابتشينو','كابوتشينو','cappuccino'],['ماء','مويه','موية','water'],['فلافل','طعميه','falafel'],
 ['مطبق','مطبك','mutabbaq'],['مناقيش','منقوشه','manakish'],['سمبوسه','سمبوسك','sambosa','samosa'],['كنافه','knafeh','kunafa'],
 ['ناغتس','ناجتس','nuggets'],['هوت','hotdog'],['بان','pancake'],['وافل','waffle'],['بسكويت','biscuit','biscuits','cookies'],
 ['كوكيز','cookie'],['مكسرات','nuts'],['فستق','pistachio'],['كاجو','cashew'],['جوز','walnut','walnuts'],['زيتون','olives','olive'],
 ['طحينه','tahini'],['مايونيز','مايونيز','mayo','mayonnaise'],['كاتشب','كتشب','ketchup'],['لبنه','labneh'],['لبن','laban'],
 ['قشطه','قيمر','cream'],['حلوم','halloumi'],['فيتا','feta'],['مربي','jam'],['برياني','برياني','biryani'],['كبده','liver'],
 // Words on product labels, so an Arabic name finds an English label and back
 ['ملح','مملح','مالح','salt','salted'],['دايت','diet'],['زيرو','zero'],['لايت','light'],['قليل','low'],['ابيض','white'],['داكن','dark'],
 ['فانيلا','فانيليا','vanilla'],['عيران','ayran'],['كولا','cola'],
];
const SYN=new Map();for(const group of GROUPS)for(const word of group)SYN.set(word,group);
/** The word and the other words that mean the same food, in Arabic and English. */
export const expand=t=>SYN.get(t)||[t];

function within1(a,b){
 if(Math.abs(a.length-b.length)>1)return false;let i=0,j=0,edits=0;
 while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++edits>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++}}
 return edits+(a.length-i)+(b.length-j)<=1;
}
function tokenScore(q,nameTokens){
 let best=0;
 for(const t of nameTokens){
  if(t===q)return 3;
  if(t.startsWith(q))best=Math.max(best,2);
  else if(q.length>=2&&t.includes(q))best=Math.max(best,1.5);
  else if(q.length>=4&&t.length>=4&&within1(q,t))best=Math.max(best,1);
 }
 return best;
}
// 0 when a query word finds nothing in the name; higher is a closer match
export function score(query,name){
 const q=tokens(query);if(!q.length)return 0;const n=tokens(name);let total=0;
 for(const word of q){let best=0;for(const alt of expand(word))best=Math.max(best,alt.includes(' ')?(normalizeText(name).includes(alt)?3:0):tokenScore(alt,n));if(!best)return 0;total+=best}
 const nq=normalizeText(query),nn=normalizeText(name);
 if(nn===nq)total+=5;else if(nn.startsWith(nq))total+=1;
 return total;
}
export const matches=(query,name)=>score(query,name)>0;
// items: any objects; name(item) gives the text to match. Best first, shorter names first on ties.
export function search(items,query,name=x=>x.n,limit=Infinity){
 return items.map(item=>[item,score(query,name(item))]).filter(([,s])=>s>0)
  .sort((a,b)=>b[1]-a[1]||name(a[0]).length-name(b[0]).length).slice(0,limit).map(([item])=>item);
}
