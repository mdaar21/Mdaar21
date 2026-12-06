import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {per100,pickLabel,findLabel,LABEL_ORIGIN} from '../public/assets/label-lookup.mjs';

// Shaped like Open Food Facts search hits
const laban={product_name:'Almarai fresh laban full fat',product_name_ar:'لبن المراعي صغير',brands:['xx:Almarai'],serving_quantity:180,
 nutriments:{'energy-kcal_100g':62.22,proteins_100g:3.33,carbohydrates_100g:4.67,fat_100g:3.33}};
const noLabel={product_name:'Almarai laban',brands:['xx:Almarai'],nutriments:{}};
const other={product_name:'Snickers ice cream',brands:['xx:Mars'],nutriments:{'energy-kcal_100g':300,proteins_100g:5,carbohydrates_100g:30,fat_100g:18}};

test('a label counts only with all four numbers and believable values',()=>{
 assert.deepEqual(per100(laban.nutriments),{k:62.22,p:3.33,c:4.67,f:3.33});
 assert.equal(per100({}),null);
 assert.equal(per100({'energy-kcal_100g':950,proteins_100g:0,carbohydrates_100g:0,fat_100g:100}),null);
 assert.equal(per100({'energy-kcal_100g':200,proteins_100g:60,carbohydrates_100g:60,fat_100g:0}),null,'more than 100 g in 100 g');
});
test('the right product is picked: same brand, same words, a full label',()=>{
 const found=pickLabel([noLabel,other,laban],'Almarai Laban Full Fat','Almarai');
 assert.deepEqual(found,{label:{k:62.22,p:3.33,c:4.67,f:3.33},serving:180,name:'لبن المراعي صغير'});
 assert.equal(pickLabel([laban],'Nadec Laban','Nadec'),null,'another brand is not this product');
 const chips={product_name:'Lays Salted Chips',brands:['xx:lay-s'],serving_quantity:30,nutriments:{'energy-kcal_100g':549,proteins_100g:6.1,carbohydrates_100g:53,fat_100g:34}};
 assert.equal(pickLabel([chips],"Lay's Salted Crisps","Lay's")?.serving,30,'half the words is enough when the brand matches');
 assert.equal(pickLabel([{...laban,product_name:'Almarai laban 180ml'}],'Almarai Laban','Almarai')?.serving,180,'sizes in the name are not extra words');
 const bar={product_name:'Snickers',brands:['xx:snickers'],serving_quantity:50,nutriments:{'energy-kcal_100g':488,proteins_100g:8.7,carbohydrates_100g:60,fat_100g:23}};
 assert.equal(pickLabel([bar],'Mars Snickers','Mars')?.serving,50,'filed under the product line, not the company');
 assert.equal(pickLabel([bar],'Mars Bounty','Mars'),null);
 const iceCream={...other,product_name:'Mars Snickers Ice Cream pt',brands:['xx:Mars']};
 assert.equal(pickLabel([iceCream,bar],'Mars Snickers','Mars')?.serving,50,'the plain bar beats the ice cream');
 assert.equal(pickLabel([iceCream],'Mars Snickers','Mars'),null,'an ice cream is not the bar');
 assert.equal(pickLabel([laban],'Almarai croissant','Almarai'),null,'the brand alone is not enough');
 assert.ok(pickLabel([laban],'لبن المراعي',''),'Arabic names match too');
 assert.equal(pickLabel([{...laban,serving_quantity:5000}],'Almarai laban','Almarai').serving,null,'a family pack is not a serving');
});
test('the lookup sends only the product name, tries the next wording, and treats failures as no label',async()=>{
 const asked=[];
 const fetch=async url=>{asked.push(url);if(asked.length===1)throw new Error('offline');return {ok:true,json:async()=>({hits:[laban]})}};
 const found=await findLabel(['Almarai Laban Full Fat','لبن المراعي','لبن المراعي'],'Almarai',{fetch});
 assert.equal(found.serving,180);
 assert.equal(asked.length,2,'the repeated wording is not asked twice');
 assert.ok(asked.every(u=>u.startsWith(LABEL_ORIGIN+'/search?q=')));
 assert.equal(decodeURIComponent(new URL(asked[1]).searchParams.get('q')),'لبن المراعي');
 assert.equal(await findLabel(['x'],'',{fetch:async()=>({ok:false})}),null);
 assert.equal(await findLabel([],''),null);
});
test('the site policy allows the label search and nothing else new',async()=>{
 const toml=await readFile(new URL('../netlify.toml',import.meta.url),'utf8');
 assert.match(toml,/connect-src 'self' https:\/\/search\.openfoodfacts\.org;/);
});
