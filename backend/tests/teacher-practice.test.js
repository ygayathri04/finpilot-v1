require('./helpers');
const test=require('node:test'),assert=require('node:assert/strict');
const {topics,normalizeTopic,choosePractice}=require('../chat/teacherPractice');
const {publicState}=require('../chat/learningGame');
test('explicit topic wins over mastery even when already mastered',()=>{
 const m=[{concept:'volatility',attempts:10,correct:10},{concept:'drawdown',attempts:10,correct:0}];
 for(let i=0;i<15;i++)assert.equal(choosePractice('volatility',m).quiz.concept,'volatility');
});
test('every supported topic rotates distinct questions before repeating and preserves correct option',()=>{
 for(const t of topics){
  const a=choosePractice(t,[]),b=choosePractice(t,[],a);
  assert.equal(a.quiz.concept,t);assert.equal(b.quiz.concept,t);
  assert.notEqual(a.quiz.question,b.quiz.question);
  assert.equal(new Set(a.quiz.options).size,4);
  assert.ok(a.quiz.options[a.quiz.correct]);
  assert.equal(publicState(a).quiz.correct,undefined);
  assert.equal(publicState(a).seenQuestions,undefined);
  const c=choosePractice(t,[],b);assert.notEqual(c.quiz.question,b.quiz.question);
  if(t==='volatility')assert.notEqual(c.quiz.question,a.quiz.question);
 }
});
test('blank topic adapts to weakest mastery; unsupported topic is rejected',()=>{
 assert.equal(normalizeTopic('  P/E Ratio '),'pe ratio');
 assert.equal(normalizeTopic('annualized volatility'),'volatility');
 assert.equal(normalizeTopic('inflation'),'purchasing power');
 assert.equal(normalizeTopic(''), '');
 assert.equal(normalizeTopic('alien economics'),null);
 assert.equal(normalizeTopic('constructor'),null);
 assert.throws(()=>choosePractice(null,[]));
 assert.equal(choosePractice('',[{concept:'volatility',attempts:8,correct:0}]).quiz.concept,'volatility');
});
test('teacher HTTP flow validates topics, rotates, grades and rejects stale answers',async()=>{
 const db=require('../db'),stored=new Map();
 db.query=async(sql,args)=>{
  if(sql.includes('FROM users'))return {rows:[{id:args[0],email:'test@example.test',name:'Test',session_version:0}]};
  if(sql.includes('FROM learning_sessions'))return {rows:stored.has(args[0]+':'+args[1])?[{state:stored.get(args[0]+':'+args[1])}]:[]};
  if(sql.includes('INSERT INTO learning_sessions')){stored.set(args[0]+':'+args[1],JSON.parse(args[2]));return {rows:[]};}
  if(sql.includes('FROM concept_mastery'))return {rows:[{concept:'volatility',attempts:10,correct:10},{concept:'drawdown',attempts:10,correct:0}]};
  return {rows:[]};
 };
 db.connect=async()=>({query:db.query,release(){}});
 const express=require('express'),app=express();app.use(express.json());app.use('/api/adaptive',require('../routes/adaptive'));
 const server=await new Promise(resolve=>{const v=app.listen(0,'127.0.0.1',()=>resolve(v))});
 const base='http://127.0.0.1:'+server.address().port+'/api/adaptive',headers={authorization:'Bearer '+require('../lib/auth').signToken({sub:1,ver:0}),'content-type':'application/json'};
 const post=body=>fetch(base+'/teacher',{method:'POST',headers,body:JSON.stringify(body)});
 try{
  assert.equal((await fetch(base+'/topics')).status,401);
  const list=await (await fetch(base+'/topics',{headers})).json();assert.ok(list.topics.includes('volatility'));
  assert.equal((await post({action:'start',topic:'not supported'})).status,400);
  const a=await (await post({action:'start',topic:'volatility'})).json();
  assert.equal(a.state.quiz.concept,'volatility');assert.equal(a.state.quiz.correct,undefined);
  const correct=stored.get('1:teacher').quiz.correct;
  const answered=await (await post({action:'answer',sessionId:a.state.sessionId,answer:correct})).json();assert.equal(answered.state.feedback.correct,true);
  const b=await (await post({action:'start',topic:'volatility'})).json();assert.equal(b.state.quiz.concept,'volatility');assert.notEqual(a.state.quiz.question,b.state.quiz.question);
  assert.notEqual((await post({action:'answer',sessionId:a.state.sessionId,answer:0})).status,200);
 }finally{await new Promise(r=>server.close(r));}
});
