require('./helpers');
const test=require('node:test'),assert=require('node:assert/strict');
const {providerName,generateGroq,toMessages}=require('../llm/provider');
const {dataAnswer}=require('../chat/dataAnswer');
test('no key defaults to data, explicit data stays local, Groq works without Gemini',()=>{
 assert.equal(providerName({}),'data');assert.equal(providerName({GROQ_API_KEY:'test'}),'groq');assert.equal(providerName({GROQ_API_KEY:'test',FINPILOT_CHAT_PROVIDER:'data'}),'data');assert.equal(providerName({GEMINI_API_KEY:'test'}),'gemini');
});
test('Groq adapter uses tool schema and preserves the exact tool call id',async()=>{
 const out=await generateGroq({system:'Finance',contents:[{role:'user',parts:[{text:'2+3'}]}],tools:[{name:'calculate',parameters:{type:'OBJECT',properties:{expression:{type:'STRING'}}}}]},async(url,opts)=>{
 assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');const body=JSON.parse(opts.body);assert.equal(body.tools[0].function.parameters.type,'object');
 return {ok:true,json:async()=>({choices:[{message:{tool_calls:[{id:'test-id',function:{name:'calculate',arguments:'{"expression":"2+3"}'}}]}}]})};},{GROQ_API_KEY:'test'});
 const messages=toMessages('Finance',[{role:'user',parts:[{text:'2+3'}]},{role:'model',parts:out.parts},{role:'user',parts:[{functionResponse:{name:'calculate',response:{result:5}}}]}]);assert.equal(messages.at(-1).tool_call_id,'test-id');
});
test('no-key concept, arithmetic, quiz and unsupported question all return honest responses',async()=>{
 const deps={};
 const ask=question=>dataAnswer({question,mode:'teacher'},deps);
 assert.match((await ask('Explain P/E ratio')).answer,/Formula/i);assert.match((await ask('calculate 2+3')).answer,/5/);assert.equal((await ask('Give me a quiz')).meta.intent,'quiz');
 const x=await ask('write a poem about my shoes');assert.equal(x.engine,'data');assert.match(x.answer,/open-ended/);
});
test('no-key game and simulator interpret actual supplied scenario data',async()=>{
 const game=await dataAnswer({agent:'game',context:{logs:[{before:10000,after:9000,weights:[25,25,25,25]}]}},{});assert.match(game.answer,/-10.00%/);
 const sim=await dataAnswer({agent:'simulator',context:{baseValue:10000,result:{projected:9000,rows:[{symbol:'TCS',impact:-1000}]}}},{});assert.match(sim.answer,/TCS/);assert.match(sim.answer,/-10.00%/);
});
test('authenticated HTTP chat route succeeds with neither provider configured',async()=>{
 const old=process.env.FINPILOT_CHAT_PROVIDER;process.env.FINPILOT_CHAT_PROVIDER='data';
 const db=require('../db');db.query=async(sql,args)=>{if(sql.includes('FROM users'))return {rows:[{id:1,email:'test@example.test',name:'Test',session_version:0}]};if(sql.includes('FROM portfolios')){assert.deepEqual(args,[1]);return {rows:[{id:7}]};}return {rows:[]};};
 const express=require('express'),app=express();app.use(express.json());app.use('/api/ai',require('../routes/ai'));const server=await new Promise(r=>{const s=app.listen(0,'127.0.0.1',()=>r(s))});
 try {const root='http://127.0.0.1:'+server.address().port+'/api/ai';const token=require('../lib/auth').signToken({sub:1,ver:0});const headers={authorization:'Bearer '+token,'content-type':'application/json'};
 const status=await fetch(root+'/status',{headers});assert.equal((await status.json()).provider,'data');
 const unauthorized=await fetch(root+'/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:'calculate 2+3'})});assert.equal(unauthorized.status,401);
 const response=await fetch(root+'/chat',{method:'POST',headers,body:JSON.stringify({question:'calculate 2+3',portfolioId:999})});assert.equal(response.status,200);const result=await response.json();assert.equal(result.engine,'data');assert.match(result.answer,/5/);
 }finally{await new Promise(r=>server.close(r));if(old===undefined)delete process.env.FINPILOT_CHAT_PROVIDER;else process.env.FINPILOT_CHAT_PROVIDER=old;}
});
test('page vocabulary provides the formula and actual authenticated portfolio example without AI',async()=>{
 const answer=await dataAnswer({agent:'vocabulary',question:'Explain Portfolio Value',portfolioId:5},{getPortfolioAnalytics:async id=>{assert.equal(id,5);return {totalCurrentValue:12000,dataComplete:true}}});
 assert.match(answer.answer,/Formula/);assert.match(answer.answer,/Your portfolio example.*12,000/);assert.equal(answer.sources.length,1);
});
