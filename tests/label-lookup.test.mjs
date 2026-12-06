import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {per100,packSize,labelOptions,findLabels,barcodeOf,findBarcode,LABEL_ORIGIN} from '../public/assets/label-lookup.mjs';

// Shaped like Open Food Facts search hits, numbers as they are there
const n=(k,p,c,f)=>({'energy-kcal_100g':k,proteins_100g:p,carbohydrates_100g:c,fat_100g:f});
const laban=[
 {code:'6281007023122',product_name:'Almarai fresh laban full fat',brands:['xx:Almarai'],quantity:'180',serving_quantity:180,nutriments:n(62.22,3.16,4.61,3.44)},
 {code:'6281007110402',product_name:'المراعي لبن',brands:['xx:Almarai'],quantity:'2L',nutriments:n(62.4,3.2,4.64,3.44)},
 {code:'6281007023498',product_name:'لبن المراعي',brands:['xx:Almarai'],quantity:'360 ml',nutriments:n(62.22,3.19,4.63,3.44)},
 // A per-pack number typed as per 100: it contradicts every other entry of the same laban
 {code:'6281007034067',product_name:'Laban',brands:['xx:Almarai','xx:المراعي'],quantity:'L 2.85',nutriments:n(200,8,12,9)},
 {code:'6281007074711',product_name:'المراعي لبن عيران',brands:['xx:Almarai'],quantity:'1.4l',nutriments:n(34.8,2.52,3.64,1.12)},
 {code:'6281057011704',product_name:'لبن نادك صغير',quantity:'180 ml',nutriments:n(58,3.1,4.7,3)},
 {product_name:'Almarai laban',brands:['xx:Almarai'],nutriments:{}},
];

test('a label counts only with all four numbers that agree with each other',()=>{
 assert.deepEqual(per100(laban[0].nutriments),{k:62.22,p:3.16,c:4.61,f:3.44});
 assert.equal(per100({}),null);
 assert.equal(per100(n(950,0,0,100)),null);
 assert.equal(per100(n(200,60,60,0)),null,'more than 100 g in 100 g');
 assert.equal(per100(n(620,3,4,3)),null,'calories that do not match the protein, carbs and fat');
 assert.deepEqual(per100(n(0,0,0,0)),{k:0,p:0,c:0,f:0},'a diet drink has nothing in it');
 assert.equal(per100(n(0,5,40,10)),null,'zero calories with food in it is a missing number');
 assert.equal(Math.round(per100({'energy-kj_100g':2092,proteins_100g:6,carbohydrates_100g:63,fat_100g:26}).k),500,'kilojoules only');
});

test('the pack size is read from the pack text',()=>{
 assert.deepEqual(packSize('180 ml'),{a:180,u:'مل'});
 assert.deepEqual(packSize('6 x 170 g'),{a:170,u:'جم'},'one piece of a multipack');
 assert.deepEqual(packSize('1.4l'),{a:1400,u:'مل'});
 assert.deepEqual(packSize('٦٠جرام'),{a:60,u:'جم'});
 assert.deepEqual(packSize('37,5 g'),{a:38,u:'جم'});
 assert.deepEqual(packSize('180'),{a:180,u:null},'a bare number has no unit');
 assert.equal(packSize('L 2.85'),null);
 assert.equal(packSize(''),null);
});

test('the real labels that fit come back, the same product counted once and a typo dropped',()=>{
 const options=labelOptions(laban,['لبن المراعي','Almarai Laban Full Fat','Almarai laban'],['Almarai','المراعي']);
 assert.equal(options[0].count,3,'three entries of the plain laban agree');
 assert.equal(Math.round(options[0].label.k),62);
 assert.deepEqual(options[0].size,{a:180,u:'مل'},'the smallest pack, its unit taken from the entry that says it');
 assert.ok(options.every(o=>o.label.k<100),'the 200 kcal typo is gone');
 assert.equal(options[1].name,'المراعي لبن عيران','another kind of laban is offered, after the plain one');
 assert.ok(!options.some(o=>/نادك/.test(o.name)),'another brand is not this product');
 // Mdaar once wrote «لبن نادك» in English as "Nadec Full Fat Milk": what was typed wins over the translation
 const milkOrLaban=[{product_name:'Nadec Full Fat Milk',nutriments:n(65,3.3,4.8,3.6)},{product_name:'لبن نادك صغير',quantity:'180 ml',nutriments:n(58,3.1,4.7,3)}];
 assert.equal(labelOptions(milkOrLaban,['لبن نادك','Nadec Full Fat Milk','Nadec milk'],['Nadec','نادك'])[0].name,'لبن نادك صغير');
 const nadec=labelOptions([{product_name:'لبن نادك بالمانجو',nutriments:n(74,2.9,13.1,1.1)},{product_name:'لبن نادك ساده',quantity:'180 ml',nutriments:n(58,3.1,4.7,3)}],['لبن نادك'],['Nadec','نادك']);
 assert.equal(nadec[0].name,'لبن نادك ساده','«ساده» only says it is the plain one');
});

test('names match across Arabic and English, written apart or together',()=>{
 const lays={code:'6281036108005',product_name:'Lay’s chips salt',quantity:'155 g',nutriments:n(536,6.6,48,35.4)};
 assert.equal(labelOptions([lays],['ليز ملح',"Lay's Salted Chips"],["Lay's",'ليز']).length,1,'ملح and salted');
 const kitkat=[{product_name:'KITKAT 4 Finger white',quantity:'41.5g',nutriments:n(517,6.2,63,26.4)},{product_name:'Kit Kat',serving_quantity:20,nutriments:n(530,8,63,26.5)}];
 assert.equal(labelOptions(kitkat,['كيت كات','KitKat 4 Finger'],['KitKat','كيت كات'])[0].name,'Kit Kat','typing just the brand means the plain one');
 const bar={product_name:'Snickers',brands:['xx:snickers'],serving_quantity:50,nutriments:n(488,8.7,60,23)};
 const iceCream={product_name:'Mars Snickers Ice Cream',brands:['xx:Mars'],nutriments:n(300,5,30,18)};
 assert.equal(labelOptions([iceCream,bar],['سنيكرز','Mars Snickers'],['Mars','مارس'])[0]?.name,'Snickers','filed under the product line; an ice cream is not the bar');
 assert.equal(labelOptions([iceCream],['سنيكرز','Mars Snickers'],['Mars']).length,0);
 assert.equal(labelOptions(laban,['كرواسون المراعي','Almarai croissant'],['Almarai','المراعي']).length,0,'the brand alone is not enough');
 const diet=[{product_name:'Pepsi',quantity:'330 ml',nutriments:n(44,0,10.9,0)},{product_name:'Diet Pepsi',quantity:'330 ml',nutriments:n(0,0,0,0)}];
 assert.equal(labelOptions(diet,['بيبسي دايت','Diet Pepsi'],['Pepsi','بيبسي'])[0].name,'Diet Pepsi');
});

test('the lookup sends only the wordings, all at once, and treats failures as no label',async()=>{
 const asked=[];
 const fetch=async url=>{asked.push(url);if(asked.length===1)throw new Error('offline');return {ok:true,json:async()=>({hits:laban})}};
 const options=await findLabels(['لبن المراعي','Almarai Laban Full Fat','لبن المراعي','Almarai: "laban"'],['Almarai','المراعي'],{fetch});
 assert.equal(options[0].count,3);
 assert.equal(asked.length,3,'the repeated wording is not asked twice');
 assert.ok(asked.every(u=>u.startsWith(LABEL_ORIGIN+'/search?q=')));
 assert.equal(new URL(asked[2]).searchParams.get('q'),'Almarai laban','search syntax is taken out of the words');
 assert.deepEqual(await findLabels(['x'],[],{fetch:async()=>({ok:false})}),[]);
 assert.deepEqual(await findLabels([],[]),[]);
});

test('a barcode finds its own product',async()=>{
 assert.equal(barcodeOf('٦٢٨١٠٥٧٠١١٧٠٤'),'6281057011704');
 assert.equal(barcodeOf('6281 0570 1170 4'),'6281057011704');
 assert.equal(barcodeOf('لبن 180'),'');
 assert.equal(barcodeOf('1234567'),'','too short to be a barcode');
 const asked=[];
 const fetch=async url=>{asked.push(new URL(url).searchParams.get('q'));return {ok:true,json:async()=>({hits:[laban[0],laban[2]]})}};
 const found=await findBarcode('6281007023122',{fetch});
 assert.equal(found.option.code,'6281007023122');
 assert.deepEqual(found.option.size,{a:180,u:'مل'},'a laban is measured in ml');
 assert.equal(asked[0],'code:6281007023122');
 assert.equal((await findBarcode('069000004258',{fetch}))?.name,undefined,'unknown');
 assert.ok(asked[1].includes('code:0069000004258'),'a 12-digit code is also tried as 13');
 const bare=await findBarcode('6281007000000',{fetch:async()=>({ok:true,json:async()=>({hits:[{code:'6281007000000',product_name:'تصبيرة',nutriments:{}}]})})});
 assert.deepEqual(bare,{name:'تصبيرة',option:null},'found, but its label is missing');
 assert.equal(await findBarcode('6281007023122',{fetch:async()=>{throw new Error('offline')}}),null);
});

test('the site policy allows the label search and nothing else new',async()=>{
 const toml=await readFile(new URL('../netlify.toml',import.meta.url),'utf8');
 assert.match(toml,/connect-src 'self' https:\/\/search\.openfoodfacts\.org;/);
});
