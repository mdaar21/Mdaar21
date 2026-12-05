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
