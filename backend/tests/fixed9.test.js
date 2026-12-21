require('./helpers');
const test=require('node:test'),assert=require('node:assert/strict');
const {createState,advance,publicState,scenarios,authoredQuiz,validateQuiz}=require('../chat/learningGame');
const {digest,checkCode,passwordValid}=require('../lib/emailRecovery');
const {analyzeCompany}=require('../agents/companyAgent');
const {analyzeMarket}=require('../agents/marketAgent');
const {describeEvent}=require('../lib/announcementText');
test('all 12 missions have 4 playable chapters and preserve cash',()=>{
 assert.equal(scenarios.length,12);
 for(let i=0;i<scenarios.length;i++){
  let s=createState(i,[0,0,0,100]);assert.equal(s.moves.length,4);
  for(let j=0;j<4;j++){s=advance(s,[0,0,0,100]);assert.equal(s.values[3],10000);assert.equal(publicState(s).moves,undefined);}
  assert.equal(s.round,4);assert.equal(s.history.length,5);assert.throws(()=>advance(s,[0,0,0,100]));
  s.quiz=validateQuiz(authoredQuiz(s,[]));assert.equal(publicState(s).quiz.correct,undefined);
 }
});
test('same synthetic market path yields different portfolio outcomes',()=>{
 const s=createState(0,[25,25,25,25]);s.moves[0]=[-20,10,0];const aggressive=advance(s,[100,0,0,0]);const cash=advance(s,[0,0,0,100]);assert.equal(aggressive.values[0],8000);assert.equal(cash.values[3],10000);assert.deepEqual(aggressive.benchmark,cash.benchmark);
});
test('adaptive authored quiz prioritises demonstrated weak topic',()=>{const q=authoredQuiz({topic:'liquidity'},[{concept:'liquidity',attempts:3,correct:0}]);assert.equal(q.concept,'liquidity');assert.ok(q.options[q.correct].includes('without selling'));});
test('OTP hashes are scoped, expire, and reject reuse, malformed or exhausted codes',()=>{
 const now=Date.now(),row={code_hash:digest(7,'reset','034219'),expires_at:new Date(now+300000),consumed:false,attempts:0};
 assert.equal(checkCode(row,7,'reset','034219',now),true);assert.equal(checkCode(row,8,'reset','034219',now),false);assert.equal(checkCode(row,7,'verify','034219',now),false);
 assert.equal(checkCode(row,7,'reset','034218',now),false);assert.equal(checkCode(row,7,'reset',34219,now),false);assert.equal(checkCode({...row,consumed:true},7,'reset','034219',now),false);assert.equal(checkCode({...row,attempts:5},7,'reset','034219',now),false);assert.equal(checkCode(row,7,'reset','034219',now+300000),false);
 assert.equal(passwordValid('short'),false);assert.equal(passwordValid('longer-password'),true);
});
test('missing price data does not become zero and target is never a peer',()=>{
 assert.equal(analyzeMarket({changePercent:null},{changePercent:0}).available,false);
 assert.equal(analyzeCompany({changePercent:1},{symbol:'TCS',sectorAverageChangePercent:null,peers:[{symbol:'INFY',changePercent:1}]}).available,false);
 assert.equal(analyzeCompany({changePercent:1},{symbol:'TCS',sectorAverageChangePercent:1,peers:[{symbol:'TCS',changePercent:1},{symbol:'INFY',changePercent:1}]}).peerCount,1);
 assert.equal(analyzeCompany(null,null).available,false);
});
test('release headline is the actual filing topic, not generic category',()=>{
 const d=describeEvent({originalDescription:"Tata Consultancy Services Limited has informed the Exchange regarding 'Press Release - TCS launches a new AI centre in London'. The centre supports enterprise AI."},'Business update');
 assert.equal(d.title,'TCS launches a new AI centre in London');
 assert.ok(d.shortSummary.length<=220);
});
test('shared LangGraph calls a read-only calculator and returns model answer',async()=>{
 const {runHarness}=require('../chat/harness');let calls=0;
 const answer=await runHarness({agent:'game',question:'Explain 1+2',history:[],context:{}},{
  generate:async()=>++calls===1?{functionCalls:[{name:'calculate',args:{expression:'1+2'}}],parts:[{functionCall:{name:'calculate',args:{expression:'1+2'}}}]}:{functionCalls:[],parts:[{text:'3'}],text:'3'},
  executors:{calculate:async()=>({data:3,sources:[]})}
 });
 assert.equal(answer.answer,'3');assert.deepEqual(answer.toolsUsed,['calculate']);
});
