const test=require('node:test');const assert=require('node:assert/strict');const {advance,createState,publicState,validateQuiz}=require('../chat/learningGame');
test('cash is unchanged and future moves hidden',()=>{const s=createState(0,[0,0,0,100]);const next=advance(s,[0,0,0,100]);assert.equal(next.values[3],10000);assert.equal(publicState(next).moves,undefined)});
test('invalid allocation rejected',()=>{assert.throws(()=>advance(createState(0,[25,25,25,25]),[100,100,0,0]))});
test('quiz answer hidden',()=>{const s=createState(1,[25,25,25,25]);s.quiz=validateQuiz({concept:'liquidity',question:'What is liquidity?',options:['a','b','c','d'],correct:0,explanation:'Explanation'});assert.equal(publicState(s).quiz.correct,undefined)});
