const crypto=require('node:crypto');
const {scenarios,quizBank}=require('./missions');
const concepts=quizBank.map(q=>q[0]);
const missions=scenarios.map(s=>s.title);
const sum=a=>a.reduce((x,y)=>x+y,0);
function advance(state,weights){
 if(!Array.isArray(weights)||weights.length!==4||weights.some(x=>!Number.isFinite(x)||x<0||x>100)||Math.abs(sum(weights)-100)>1e-6)throw Error('Invalid allocation');
 const total=sum(state.values);const moves=state.moves[state.round];if(!moves)throw Error('Mission complete');
 const apply=v=>v.map((x,i)=>Math.round(x*(1+(moves[i]||0)/100)*100)/100);
 const values=apply(weights.map(w=>total*w/100));const benchmark=apply(state.benchmark);
 return {...state,round:state.round+1,values,benchmark,history:[...state.history,sum(values)],logs:[...state.logs,{weights,moves,before:total,after:sum(values)}]};
}
function createState(scenario,weights){
 if(!Number.isInteger(scenario)||!scenarios[scenario])throw Error('Invalid mission');
 if(!Array.isArray(weights)||weights.length!==4||weights.some(x=>!Number.isFinite(x)||x<0||x>100)||Math.abs(sum(weights)-100)>1e-6)throw Error('Invalid allocation');
 const values=weights.map(x=>x*100), mission=scenarios[scenario];
 return {version:2,sessionId:crypto.randomUUID(),scenario,round:0,values,benchmark:values,history:[10000],logs:[],moves:mission.chapters.map(c=>c.base.map(x=>x+crypto.randomInt(-5,6))),quiz:null,answered:false};
}
function authoredBriefing(s){return scenarios[s.scenario].chapters[s.round]?.story||'Mission complete. Review your choices and test what you learned.'}
function authoredQuiz(s,mastery){
 const topic=String(s.topic||'').toLowerCase(), preferred=scenarios[s.scenario]?.lesson.toLowerCase();
 const score=t=>{const m=mastery.find(x=>x.concept===t);return m?.attempts?m.correct/m.attempts:0.45};
 const bank=[...quizBank].sort((a,b)=> (score(a[0])-(a[0]===preferred||topic.includes(a[0]) ? .5 : 0))-(score(b[0])-(b[0]===preferred||topic.includes(b[0]) ? .5 : 0)));
 const [concept,question,options,correct,explanation]=bank[0];
 const indices=[0,1,2,3];for(let i=3;i>0;i--){const j=crypto.randomInt(i+1);[indices[i],indices[j]]=[indices[j],indices[i]];}
 return {concept,question,options:indices.map(i=>options[i]),correct:indices.indexOf(correct),explanation};
}
function publicState(s){const {moves,quiz,seenQuestions,...rest}=s;return {...rest,quiz:quiz?{question:quiz.question,options:quiz.options,concept:quiz.concept,origin:quiz.origin||'authored'}:null};}
function validateQuiz(q){if(!q||!concepts.includes(q.concept)||typeof q.question!=='string'||q.question.length>600||!Array.isArray(q.options)||q.options.length!==4||q.options.some(x=>typeof x!=='string'||!x.trim()||x.length>300)||new Set(q.options).size!==4||!Number.isInteger(q.correct)||q.correct<0||q.correct>3||typeof q.explanation!=='string'||q.explanation.length>1200)throw Error('Invalid generated quiz');return q;}
module.exports={advance,createState,publicState,validateQuiz,concepts,missions,scenarios,authoredBriefing,authoredQuiz};
