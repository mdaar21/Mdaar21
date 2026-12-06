import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateSet,programmeDay,dayDistance,validDay,diarySummary,exerciseHistory,adherence,cleanState,suggestedDay,previousSets,workoutTotals,countAr,movements,safeVideo,safePicture,cropBox,videoId,videoPlayer,setTarget} from '../public/assets/training.mjs';
const data=JSON.parse(await readFile(new URL('../public/data/training-programs.json',import.meta.url)));
test('exercise pictures show both here and on the published site under /Mdaar21/',()=>{
 for(const ex of Object.values(data.exercises)){
  assert.equal(safePicture(ex.image.src),ex.image.src,ex.id);
  // The Pages build puts the site folder in front of every local path
  const published=ex.image.src.replace(/^\//,'/Mdaar21/');
  assert.equal(safePicture(published),published,`${ex.id} after publishing`);
 }
 for(const bad of ['https://evil.example/assets/exercises/x.png','//evil.example/assets/exercises/x.png','/a/b/assets/exercises/x.png','/assets/exercises/../x.png','/assets/exercises/x.svg',null])assert.equal(safePicture(bad),null,String(bad));
});
test('programs transcribe actual visible source pages without stale hidden layer exercises',()=>{
 assert.equal(data.programs['4'].days.filter(x=>!x.rest).length,4);
 assert.equal(data.programs['5'].days.filter(x=>!x.rest).length,5);
 assert.deepEqual(data.programs['5'].days[0].exercises,['chest-press','incline-press','butterfly','shoulder-press','lateral-raise','overhead-triceps','triceps-pushdown']);
 assert.equal(data.programs['5'].days[0].sourcePage,9);
 assert.deepEqual(data.programs['4'].days[0].exercises,data.programs['4'].days[3].exercises);
 assert.deepEqual(data.programs['4'].days[1].exercises,data.programs['4'].days[4].exercises);
 for(const p of Object.values(data.programs)) for(const d of p.days) for(const id of d.exercises) assert.ok(data.exercises[id]);
 assert.deepEqual(data.exercises.plank.seconds,[45,60,90]);
});
test('each picture opens the same video the book links to, and only YouTube links are used',async()=>{
 const manifest=JSON.parse(await readFile(new URL('../docs/book/figures/manifest.json',import.meta.url)));
 const round=x=>Math.round(x*1000)/1000;
 for(const ex of Object.values(data.exercises)){
  const links=manifest.exercises[ex.id].videoLinks,moves=movements(ex);
  assert.deepEqual(moves.map(m=>m.name),[ex.en,...ex.alternatives.map(a=>a.name)]);
  assert.deepEqual(moves.map(m=>m.video),links.map(l=>l.url),`${ex.id}: the book's links, main movement first`);
  moves.forEach((m,i)=>{assert.equal(safeVideo(m.video),m.video);assert.deepEqual(m.crop,links[i].rectPercent.map(round));});
 }
 for(const bad of ['javascript:alert(1)','https://evil.example/youtube.com/x','https://youtube.com.evil.example/x','http://youtu.be/x',null])assert.equal(safeVideo(bad),null);
});
test('every book clip plays inside the app from YouTube’s privacy-enhanced player',async()=>{
 for(const ex of Object.values(data.exercises)) for(const m of movements(ex)){
  const player=videoPlayer(m.video);
  assert.ok(player,`${ex.id} ${m.name}: the clip has a video id`);
  assert.match(player.src,/^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}\?autoplay=1&playsinline=1&rel=0$/);
  assert.equal(player.tall,m.video.includes('/shorts/'));
 }
 assert.equal(videoId('https://youtu.be/AbCdEfGhIjK?si=xyz'),'AbCdEfGhIjK');
 assert.equal(videoId('https://youtube.com/shorts/AbCdEfGhIjK?feature=share'),'AbCdEfGhIjK');
 assert.equal(videoId('https://www.youtube.com/watch?v=AbCdEfGhIjK&t=3'),'AbCdEfGhIjK');
 assert.deepEqual(videoPlayer('https://youtube.com/shorts/AbCdEfGhIjK'),{id:'AbCdEfGhIjK',tall:true,src:'https://www.youtube-nocookie.com/embed/AbCdEfGhIjK?autoplay=1&playsinline=1&rel=0'});
 for(const bad of ['https://youtu.be/short','https://youtu.be/AbCdEfGhIjKL','https://evil.example/AbCdEfGhIjK',null])assert.equal(videoPlayer(bad),null);
 // The site's security policy has to allow exactly that player in a frame, and nothing else
 const toml=await readFile(new URL('../netlify.toml',import.meta.url),'utf8'),csp=toml.match(/Content-Security-Policy = "([^"]+)"/)[1];
 assert.match(csp,/(^|; )frame-src https:\/\/www\.youtube-nocookie\.com(;|$)/);
 assert.match(csp,/frame-ancestors 'none'/);
});
test('each set has its own rep target: 12, then 10, then 8',()=>{
 for(const ex of Object.values(data.exercises)){
  if(ex.seconds)continue;
  assert.deepEqual(ex.setReps,[12,10,8],ex.id);
  assert.deepEqual([0,1,2].map(i=>setTarget(ex,i)),[12,10,8],ex.id);
 }
 assert.deepEqual([0,1,2].map(i=>setTarget(data.exercises.plank,i)),[45,60,90]);
 assert.equal(setTarget({sets:4,setReps:[12,10,8]},3),8,'an extra set keeps the last target');
 assert.equal(setTarget({sets:3,repRange:[8,12]},0),12,'older data falls back to the top of the range');
});
test('a picture is cut from its book card a little inside the printed frame',()=>{
 const box=cropBox([4,32,25,47],0.04);
 assert.ok(Math.abs(box.x-5)<1e-9&&Math.abs(box.w-23)<1e-9&&Math.abs(box.y-33.88)<1e-9&&Math.abs(box.h-43.24)<1e-9);
 assert.ok(Math.abs(cropBox([4.498,31.818,24.699,46.591],0).ratio-1)<0.01,'the book pictures are square');
 assert.equal(cropBox(null),null);assert.equal(cropBox([1,2,3]),null);
});
test('set validation accepts Arabic numerals, zero load and timed sets',()=>{
 assert.deepEqual(validateSet({weight:'٢٠٫٥',reps:'١٢',rir:'٢'}),{weight:20.5,reps:12,rir:2,seconds:0});
 assert.deepEqual(validateSet({weight:0,seconds:45,rir:3},true),{weight:0,reps:0,rir:3,seconds:45});
 for(const changes of [{weight:-1},{weight:'Infinity'},{weight:''},{reps:0},{reps:1.5},{rir:'x'},{rir:11}])assert.throws(()=>validateSet({weight:20,reps:10,rir:2,...changes}),RangeError);
 assert.throws(()=>validateSet({weight:0,rir:2,seconds:601},true),RangeError);
});
test('the logger needs only weight and reps; RIR stays optional',()=>{
 assert.deepEqual(validateSet({weight:'40',reps:'10'}),{weight:40,reps:10,rir:null,seconds:0});
 assert.deepEqual(validateSet({weight:0,seconds:'60',rir:''},true),{weight:0,reps:0,rir:null,seconds:60});
});
test('calendar scheduling uses real day intervals across months',()=>{
 assert.equal(programmeDay('2026-10-20','2026-10-27'),0);
 assert.equal(programmeDay('2026-10-20','2026-10-19'),6);
 assert.equal(dayDistance('2026-10-31','2026-11-02'),2);
 assert.equal(validDay('2026-02-30'),false);assert.equal(validDay('2026-13-01'),false);
 assert.throws(()=>dayDistance('bad','2026-01-01'),RangeError);
});
test('food averages use logged days and never count missing days as zero',()=>{
 const s=diarySummary({'2026-10-19':[{k:1200,p:90,c:120,f:35}],'2026-10-20':[{k:1800,p:110,c:200,f:50},{k:NaN,p:10,c:1,f:1}]},'2026-10-20');
 assert.equal(s.loggedDays,2);assert.equal(s.averageKcal,1500);assert.equal(s.averageProtein,100);
 assert.equal(s.rows.filter(x=>!x.logged).length,5);
 assert.equal(diarySummary({},'2026-10-20').averageKcal,null);
});
const base={date:'2026-10-20',program:'4',dayIndex:0,exercise:'chest-press',setIndex:0,variant:'Chest Press',weight:40,reps:10,rir:2,seconds:0};
test('history preserves different variants and sums actual set load',()=>{
 const h=exerciseHistory([base,{...base,setIndex:1,weight:45,reps:8},{...base,variant:'Bench Press',weight:20}], 'chest-press');
 assert.equal(h.length,2);assert.equal(h[0].volume,760);assert.equal(h[0].maxWeight,45);assert.equal(h[1].variant,'Bench Press');
});
test('adherence distinguishes no logs, partial and full prescribed sessions',()=>{
 const state={program:'4',startDate:'2026-10-20',logs:[]};
 assert.deepEqual(adherence(data,state,'2026-10-20'),{scheduled:1,completed:0,partial:0});
 state.logs=[base];assert.deepEqual(adherence(data,state,'2026-10-20'),{scheduled:1,completed:0,partial:1});
 state.logs=data.programs['4'].days[0].exercises.flatMap(exercise=>[0,1,2].map(setIndex=>({...base,exercise,setIndex})));
 assert.deepEqual(adherence(data,state,'2026-10-20'),{scheduled:1,completed:1,partial:0});
 assert.equal(adherence(data,state,'2026-10-22').scheduled,2);
});
test('untrusted persisted logs and measurements are validated without mutating originals',()=>{
 const raw={program:'5',startDate:'<script>',logs:[base,{...base,reps:-1},{...base,date:'2026-02-30'},{...base,exercise:'xss'}],measurements:[{date:'2026-10-20',waist:80},{date:'bad',waist:90}]};
 const state=cleanState(raw,data,'2026-10-20');assert.equal(state.startDate,'2026-10-20');assert.equal(state.logs.length,1);assert.equal(state.measurements.length,1);assert.equal(raw.logs.length,4);
});
test('the next workout follows the last one, skipping rest days, and stays on today once started',()=>{
 const state=cleanState({program:'4'},data,'2026-10-20');
 assert.equal(suggestedDay(data,state,'2026-10-20'),0);
 state.logs=[{...base,dayIndex:1,date:'2026-10-19'}];
 assert.equal(suggestedDay(data,state,'2026-10-20'),3,'after lower A comes upper B, past the rest day');
 state.logs=[{...base,dayIndex:4,date:'2026-10-19'}];
 assert.equal(suggestedDay(data,state,'2026-10-21'),0,'after the last day the week starts again');
 state.logs=[{...base,dayIndex:1,date:'2026-10-20'}];
 assert.equal(suggestedDay(data,state,'2026-10-20'),1,'a day with sets logged today stays open');
 state.active={date:'2026-10-20',program:'4',dayIndex:3,start:1};
 assert.equal(suggestedDay(data,state,'2026-10-20'),3);
});
test('last time shows the latest earlier workout of the same movement only',()=>{
 const logs=[{...base,date:'2026-10-13',weight:30},{...base,date:'2026-10-16',weight:35},{...base,date:'2026-10-16',setIndex:1,weight:37.5,reps:8},{...base,date:'2026-10-16',variant:'Bench Press',weight:50},{...base,date:'2026-10-20',weight:40}];
 const before=previousSets(logs,'chest-press','Chest Press','2026-10-20');
 assert.equal(before[0].weight,35);assert.equal(before[1].weight,37.5);assert.equal(before[2],undefined);
 assert.equal(previousSets(logs,'chest-press','Bench Press','2026-10-20')[0].weight,50);
 assert.deepEqual(previousSets(logs,'shrug','Shrug','2026-10-20'),[]);
});
test('stored workouts, the running workout and movement choices are checked when loaded',()=>{
 const raw={sessions:[{date:'2026-10-20',program:'4',dayIndex:0,start:1000,end:61000},{date:'2026-10-20',program:'4',dayIndex:2,start:1,end:2},{date:'2026-10-20',program:'4',dayIndex:0,start:5,end:1}],active:{date:'2026-10-21',program:'5',dayIndex:3,start:1},choice:{'chest-press':'Bench Press',shrug:'<img>',['__proto__']:'x'}};
 const state=cleanState(raw,data,'2026-10-21');
 assert.equal(state.sessions.length,1,'rest days and backwards times are dropped');
 assert.equal(state.active,null,'a rest day cannot be a running workout');
 assert.deepEqual(state.choice,{'chest-press':'Bench Press'});
 assert.deepEqual(workoutTotals([base,{...base,setIndex:1}],state.sessions),{minutes:1,sets:2,volume:800});
});
test('Arabic counts use the right noun form',()=>{
 const sets=['مجموعة واحدة','مجموعتين','مجموعات','مجموعة'];
 assert.deepEqual([1,2,3,10,11,24,103].map(x=>countAr(x,sets)),['مجموعة واحدة','مجموعتين','3 مجموعات','10 مجموعات','11 مجموعة','24 مجموعة','103 مجموعات']);
});
test('all exercise images match exact original visible source cards and native dimensions',async()=>{
 const {createHash}=await import('node:crypto');
 const manifest=JSON.parse(await readFile(new URL('../docs/book/figures/manifest.json',import.meta.url)));
 assert.equal(Object.keys(data.exercises).length,27);
 for(const ex of Object.values(data.exercises)){
  const image=ex.image,source=manifest.exercises[ex.id];
  assert.equal(source.primaryTitle,ex.en);assert.equal(image.sourcePage,source.sourcePage);
  assert.match(image.src,/^\/assets\/exercises\/[a-z0-9-]+\.png$/);
  const bytes=await readFile(new URL('../public'+image.src,import.meta.url));
  assert.equal(bytes.subarray(1,4).toString(),'PNG');
  assert.equal(bytes.readUInt32BE(16),image.width);assert.equal(bytes.readUInt32BE(20),image.height);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),source.sha256);
  assert.equal(image.sha256,source.sha256);
 }
});
