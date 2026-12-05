import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PARTS,DISHES,hasDish,unitOf,validParts,totals,describe} from '../public/assets/dishes.mjs';

// The food list in app.js: name|unit|kcal|p|c|f
const source=readFileSync(new URL('../public/assets/app.js',import.meta.url),'utf8');
const foods=Object.fromEntries(source.slice(source.indexOf('const FOODS=`')+13,source.indexOf('`.split')).split('\n').map(l=>l.split('|')).map(a=>[a[0],{u:a[1],k:+a[2]}]));

test('every part has calories that match its protein, carbs and fat',()=>{
 for(const [id,{v:[k,p,c,f]}] of Object.entries(PARTS)){
  assert.ok(k>0,id);
  assert.ok(Math.abs(4*p+4*c+9*f-k)<=Math.max(6,k*.08),`${id}: ${k} vs ${4*p+4*c+9*f}`);
 }
});
test('each dish is in the food list, uses known parts, and its usual plate is close to the listed calories',()=>{
 for(const [name,parts] of Object.entries(DISHES)){
  assert.ok(foods[name],`${name} is not in the food list`);
  assert.equal(unitOf(name),foods[name].u,`${name} unit`);
  assert.ok(validParts(parts),name);
  const kcal=totals(parts)[0];
  assert.ok(Math.abs(kcal-foods[name].k)<=foods[name].k*.06,`${name}: ${Math.round(kcal)} vs ${foods[name].k}`);
 }
 assert.equal(hasDish('كبسة دجاج'),true);
 assert.equal(hasDish('تمر'),false);
 assert.equal(hasDish('toString'),false);
});
test('grams add up and the log note lists each part',()=>{
 const t=totals([['rice',200],['breast',100]]);
 assert.deepEqual(t.map(x=>Math.round(x*10)/10),[425,36.4,56.4,4.2]);
 assert.equal(describe([['rice',200],['breast',100],['oil',0]]),'رز أبيض مطبوخ 200 جم + صدر دجاج مشوي 100 جم');
});
test('stored parts are checked before use',()=>{
 assert.equal(validParts([['rice',100]]),true);
 for(const bad of [null,[],'rice',[['rice']],[['nope',100]],[['rice',-1]],[['rice',2001]],[['rice',NaN]],[['__proto__',10]],Array(13).fill(['rice',10])])
  assert.equal(validParts(bad),false,JSON.stringify(bad));
});

// Every food: name|serving|kcal|p|c|f|grams in that serving. Read the way the browser reads a template
// literal, where a carriage return also ends a line.
const rows=source.slice(source.indexOf('const FOODS=`')+13,source.indexOf('`.split')).replace(/\r\n?/g,'\n').split('\n').map(l=>l.split('|'));
const list=rows.map(a=>({n:a[0],u:a[1],k:+a[2],p:+a[3],c:+a[4],f:+a[5],g:+a[6]}));
test('every food has its grams per serving and sensible values',()=>{
 assert.ok(list.length>=190);
 assert.equal(new Set(list.map(x=>x.n)).size,list.length,'no food twice');
 for(const [i,a] of rows.entries()){
  const x=list[i];
  assert.equal(a.length,7,a.join('|'));
  assert.ok(x.g>0&&x.g<=1000,`${x.n} grams`);
  assert.ok([x.k,x.p,x.c,x.f].every(v=>Number.isFinite(v)&&v>=0),x.n);
  assert.ok(x.k*100/x.g<=900,`${x.n} is denser than pure fat`);
  if(x.k>=60)assert.ok(Math.abs(4*x.p+4*x.c+9*x.f-x.k)<=x.k*.25,`${x.n}: ${x.k} vs ${4*x.p+4*x.c+9*x.f}`);
 }
});
test('any food opens by grams: its usual serving, drinks in ml, dishes in parts',async()=>{
 const {registerFoods,hasGrams,defaultParts,unitLabel,extraParts,firstAmount}=await import('../public/assets/dishes.mjs');
 registerFoods(list,{ml:new Set(['لبن'])});
 assert.equal(hasGrams('تمر'),true);assert.equal(hasGrams('شي ما هو موجود'),false);
 assert.deepEqual(defaultParts('تمر'),[['f:تمر',8]]);
 assert.equal(Math.round(totals(defaultParts('تمر'))[0]),23);
 assert.deepEqual(defaultParts('رز أبيض مطبوخ'),[['rice',158]],'a food that is also a dish part shares it');
 assert.equal(defaultParts('كبسة دجاج').length,4);
 assert.equal(unitLabel('f:لبن'),'مل');assert.equal(unitLabel('rice'),'جم');
 assert.equal(firstAmount('f:تمر'),8);assert.equal(firstAmount('daqoos'),100);
 assert.equal(describe([['f:تمر',72]],'تمر'),'72 جم');
 assert.equal(describe([['f:تمر',72],['f:لبن',200]],'تمر'),'تمر 72 جم + لبن 200 مل');
 assert.ok(extraParts().includes('daqoos')&&!extraParts().includes('rice'));
 assert.equal(validParts([['f:تمر',40]]),true);
 for(const x of list)assert.ok(Math.abs(totals(defaultParts(x.n))[0]-x.k)<=Math.max(2,x.k*.06),`${x.n}: usual serving vs listed calories`);
});
