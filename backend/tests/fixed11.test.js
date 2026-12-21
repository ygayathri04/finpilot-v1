require('./helpers');
const test=require('node:test'),assert=require('node:assert/strict');
const game=require('../chat/adventure'),{analyzeReasoning}=require('../agents/reasoningAgent'),{findPeerGroup}=require('../data/peerGroups');
const {findTerm}=require('../chat/glossary'),{dataAnswer}=require('../chat/dataAnswer'),{answerQuestion}=require('../chat/engine'),{byId}=require('../chat/quiz');
test('all 12 adventures have six chapters, twelve decisions, protected future moves and three graded questions',()=>{
 const missions=game.missionList();assert.equal(missions.length,12);
 for(let i=0;i<12;i++){
 const m=missions[i];assert.equal(m.chapters.length,6);assert.ok(m.background&&m.objective);
 let s=game.create(i,()=>0);assert.equal(s.values.reduce((a,b)=>a+b),10000);
 for(let j=0;j<12;j++){
 const pub=game.publicState(s);assert.equal(pub.path,undefined);assert.equal(pub.quizzes,undefined);assert.equal(pub.decision.chapter,1+Math.floor(j/2));assert.equal(pub.decision.options.length,4);
 const opt=pub.decision.options[j%4];s=game.choose(s,opt.id);assert.equal(s.phase,'reveal');assert.throws(()=>game.choose(s,opt.id));const l=s.logs.at(-1);assert.equal(l.moves[3],0);
 assert.ok(Math.abs(l.allocations.reduce((a,b)=>a+b)-l.before)<.011);assert.ok(Math.abs(l.contributions.reduce((a,b)=>a+b)-(l.after-l.before))<.011);
 assert.equal(s.history.length,s.step+1);s=game.advance(s,[]);
 }
 assert.equal(s.phase,'quiz');assert.equal(s.quizzes.length,3);
 for(let j=0;j<3;j++){const q=game.publicState(s).quiz;assert.equal(q.correct,undefined);assert.equal(q.explanation,undefined);s=game.answer(s,s.quizzes[j].correct);assert.throws(()=>game.answer(s,0));assert.equal(s.quizResults.at(-1).correct,true);s=game.advance(s,[]);}
 assert.equal(s.phase,'complete');assert.equal(s.logs.length,12);assert.equal(s.quizResults.length,3);
 }
});
test('choices change outcome and the next dilemma context, with identical hidden market path',()=>{
 const s=game.create(6,()=>0),a=game.advance(game.choose(s,'focus'),[]),b=game.advance(game.choose(s,'cash'),[]);
 assert.notEqual(a.history.at(-1),b.history.at(-1));assert.notEqual(game.decision(a).branch,game.decision(b).branch);assert.deepEqual(a.path,b.path);assert.deepEqual(a.benchmark,b.benchmark);
 assert.throws(()=>game.choose(s,'fake'));assert.throws(()=>game.create(50));
});
test('peer interpretation consistent at 0.27 percentage points and chemicals group available',()=>{
 const r=analyzeReasoning({priceMovement:{changePercent:-.62},marketAnalysis:{available:true,marketChangePercent:-.47},companyAnalysis:{available:true,sectorAverageChangePercent:-.89,companySignal:'SECTOR_ALIGNED',explanation:'Shares broadly aligned.'}});
 assert.match(r.overallAssessment,/Shared sector factors/);assert.equal(r.companySignal,'Shares broadly aligned.');assert.ok(findPeerGroup('TATACHEM').symbols.includes('GHCL'));
});
test('concentration vocabulary uses actual authenticated portfolio calculation without API',async()=>{
 assert.equal(findTerm('Explain concentration risk').id,'concentration_risk');
 const r=await dataAnswer({agent:'vocabulary',question:'Explain concentration risk',portfolioId:1},{getPortfolioRisk:async()=>({concentration:[{symbol:'SAMPLE',percentage:91}]})});assert.match(r.answer,/SAMPLE is 91.00%/);assert.match(r.answer,/9.10%/);
});
test('five question chat quiz ends with a score',async()=>{
 let r=await answerQuestion({question:'Start a beginner level financial quiz'},{});for(let i=0;i<5;i++){const state=r.meta;r=await answerQuestion({question:byId(state.quiz).answer,state},{});}assert.match(r.answer,/5\/5/);assert.equal(r.meta.intent,'quiz_complete');
});
test('future or undated filings never support a current price move',()=>{
 const {isRecentEvent,eventAgeDays}=require('../lib/eventFreshness');const now=Date.parse('2026-12-21T12:00:00Z');
 assert.equal(isRecentEvent({publishedAt:'2026-12-22T12:00:00Z'},now),false);assert.equal(eventAgeDays({publishedAt:'not a date'},now),null);
});
test('adventure authenticated HTTP route isolates accounts and rejects stale repeated actions',async()=>{
 const db=require('../db'),stored=new Map(),progress=new Map();
 db.query=async(sql,args)=>{
 if(sql.includes('FROM users'))return {rows:[{id:args[0],email:'test@example.test',name:'Test',session_version:0}]};
 if(sql.includes('SELECT state FROM adventure_sessions'))return {rows:stored.has(args[0])?[{state:stored.get(args[0])}]:[]};
 if(sql.includes('INSERT INTO adventure_sessions')){stored.set(args[0],JSON.parse(args[1]));return {rows:[]};}
 if(sql.includes('FROM concept_mastery'))return {rows:progress.get(args[0])||[]};
 return {rows:[]};};
 db.connect=async()=>({query:db.query,release(){}});
 const express=require('express'),app=express();app.use(express.json());app.use('/api/adventure',require('../routes/adventure'));
 const server=await new Promise(resolve=>{const v=app.listen(0,'127.0.0.1',()=>resolve(v))});
 try{
 const root='http://127.0.0.1:'+server.address().port+'/api/adventure',headers=id=>({authorization:'Bearer '+require('../lib/auth').signToken({sub:id,ver:0}),'content-type':'application/json'}),post=(id,body)=>fetch(root,{method:'POST',headers:headers(id),body:JSON.stringify(body)});
 assert.equal((await fetch(root)).status,401);
 const r=await post(1,{action:'start',scenario:6});assert.equal(r.status,200);const {state}=await r.json();
 assert.equal(state.path,undefined);assert.equal((await (await fetch(root,{headers:headers(2)})).json()).state,null);
 const body={action:'choose',sessionId:state.sessionId,step:state.step,phase:state.phase,quizIndex:state.quizIndex,choice:'focus'};
 assert.equal((await post(2,body)).status,409);assert.equal((await post(1,body)).status,200);assert.equal((await post(1,body)).status,409);
 const next=(await (await fetch(root,{headers:headers(1)})).json()).state;assert.equal(next.phase,'reveal');assert.equal(next.logs.length,1);assert.equal(next.path,undefined);
 }finally{await new Promise(r=>server.close(r));}
});
