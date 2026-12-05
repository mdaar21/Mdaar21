import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeText,tokens,score,matches,search} from '../public/assets/food-search.mjs';

const names=['رز أبيض مطبوخ','أرز بني مطبوخ','كبسة دجاج','صدر دجاج مشوي','دجاج مقلي','شاهي بحليب','آيس كريم','خبز توست أسمر','شوربة عدس','سباغيتي بولونيز','بيض مسلوق','جبنة شيدر','تمر'];
const find=q=>search(names,q,x=>x);

test('spelling differences do not matter',()=>{
 assert.equal(normalizeText('أَرْزٌ'),'ارز');
 assert.equal(normalizeText('جبنة'),'جبنه');
 assert.equal(normalizeText('مقلى'),'مقلي');
 assert.deepEqual(tokens('الرز بالحليب'),['رز','حليب']);
 assert.ok(matches('شوربه','شوربة عدس'));
 assert.ok(matches('اسمر','خبز توست أسمر'));
});
test('synonyms and English words find the Arabic food',()=>{
 assert.deepEqual(find('عيش').slice(0,2).sort(),['أرز بني مطبوخ','رز أبيض مطبوخ'].sort());
 assert.ok(find('ارز').includes('رز أبيض مطبوخ'));
 assert.ok(find('شاي').includes('شاهي بحليب'));
 assert.ok(find('ايسكريم').includes('آيس كريم'));
 assert.ok(find('chicken').includes('كبسة دجاج'));
 assert.ok(find('spaghetti').includes('سباغيتي بولونيز'));
 assert.ok(find('egg').includes('بيض مسلوق'));
});
test('one wrong letter in a longer word still matches',()=>{
 assert.ok(find('دجاح').includes('كبسة دجاج'));
 assert.ok(find('سباغيتى').includes('سباغيتي بولونيز'));
 assert.deepEqual(find('رح'),[],'short words need a real match');
});
test('every word must match, and the closest names come first',()=>{
 assert.deepEqual(find('دجاج مشوي'),['صدر دجاج مشوي']);
 assert.equal(find('دجاج')[0],'دجاج مقلي');
 assert.equal(find('تمر')[0],'تمر');
 assert.equal(score('بيتزا','كبسة دجاج'),0);
 assert.equal(score('','تمر'),0);
 assert.equal(search(names,'دجاج',x=>x,2).length,2);
});
