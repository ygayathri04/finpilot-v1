// Server-authoritative educational branching adventures; no external market data.
const crypto = require('node:crypto');
const {scenarios,quizBank} = require('./missions');
const sum = xs => xs.reduce((a,b)=>a+b,0);
const rupees = n => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
const context = [
 ['In 2020, the pandemic disrupted travel, workplaces and economic activity around the world.','https://www.imf.org/en/Publications/WEO/Issues/2020/04/14/weo-april-2020','A friend needs emergency money. Can you keep enough cash without giving up every opportunity?','A new wave of uncertainty','Customers return at different speeds. The next month could bring setbacks.'],
 ['In November 2016, India withdrew the legal tender status of specified ₹500 and ₹1,000 notes.','https://www.rbi.org.in/commonman/Upload/English/Notification/PDFs/NOTI11270CF2F17E86E4C5F92FEDFFDF8820934.pdf','A small shop needs to pay suppliers before customers return.','The last payment hurdle','Some merchants remain dependent on cash while digital adoption continues.'],
 ['Election outcomes can change expectations about policy and public spending. This is an invented election.','','A new opinion poll conflicts with earlier forecasts.','The budget surprise','New spending plans compete with concerns about borrowing and consumer demand.'],
 ['Inflation means prices rise over time; the same money buys less. This economy is invented.','','Your monthly grocery bill rises again while your virtual cash balance stays the same.','The borrowing bill','Businesses with loans reconsider expansion as costs stay elevated.'],
 ['An IPO is the first public offering of shares in a company. This listing is invented.','','A group chat claims the listing will double. No audited forecast supports the claim.','The second earnings test','New sales figures arrive, but profit growth remains uncertain.'],
 ['Inspired by the July 2024 CrowdStrike software update that disrupted Windows systems. The story and sector returns are fictional.','https://blogs.microsoft.com/blog/2024/07/20/helping-our-customers-through-the-crowdstrike-outage/','A client says its computers are still unavailable and needs a backup plan.','The resilience audit','Companies review suppliers and contingency plans; costs and demand remain uncertain.'],
 ['Inspired by the January 2025 Nvidia selloff amid concerns about demand for AI chips after DeepSeek emerged. All prices and developments here are invented.','https://www.investing.com/news/stock-market-news/nasdaq-futures-tumble-as-chinas-ai-push-rattles-big-tech-3831310','A cheaper AI tool raises doubts about expensive computing infrastructure.','The earnings call','Chip demand and software adoption send conflicting signals.'],
 ['A fictional surge in AI investment creates both opportunity and spending risk.','','Your news feed is full of extraordinary growth claims; nobody knows future profits.','The power bottleneck','New data centres require expensive equipment and electricity.'],
 ['Oil is an input for many industries; rising fuel costs can affect producers and buyers differently. This shock is fictional.','','A transport company warns about fuel expenses.','The supply report','New production estimates could ease prices, but demand is uncertain.'],
 ['A hypothetical US–Iran escalation disrupts confidence in energy and trade. This is not a report of an actual event.','','Your virtual portfolio faces uncertain fuel and transport costs.','A changing trade outlook','New shipping and energy forecasts arrive, but uncertainty remains.'],
 ['The 2007–09 financial crisis involved severe stress in credit markets and a recession.','https://www.federalreservehistory.org/essays/great-recession-of-200709','A business cannot renew its loan and urgently needs cash.','The balance-sheet test','Lenders scrutinise borrowers while demand remains fragile.'],
 ['You enter a wholly invented market with incomplete information.','','A rumour spreads, but the evidence is incomplete.','The data puzzle','A new economic release challenges your earlier assumptions.']
];
const questions = [
 ['How will you prepare before restrictions?','Travel bookings slow down. Which exposure do you choose?','Businesses close: how much uncertainty can you tolerate?','Should you keep cash for an emergency or invest?','Digital demand returns. Do you concentrate or spread the risk?','Reopening creates opportunities. Which strategy fits you?'],
 ['How do you prepare for a cash shortage?','Shops struggle to collect payments. Where might your money go?','Customers wait at banks. What exposure can you bear?','Which assets will leave you ready for another disruption?','Payment apps gain customers. How much should you depend on that trend?','Cash circulation recovers. What is your next move?'],
 ['Polls disagree. How will you manage the uncertainty?','Policy promises excite investors. Are you ready for a surprise?','An unexpected result arrives. What exposure do you choose?','Budget priorities change. Where do you put your capital?','Coalition plans emerge. Will you lean into one industry?','Sentiment stabilises. What is your closing strategy?'],
 ['Groceries become expensive. How do you respond as a portfolio manager?','Which exposure might cope with price increases?','Borrowing costs rise. How will you balance your money?','Companies rethink expansion. Where will you allocate?','Margins face pressure. Do you favour one asset or spread risk?','Inflation cools. Will you keep the same strategy?'],
 ['A new listing is popular. How much money will you risk?','Investors rush to the IPO. What is your plan?','The opening price swings. Which exposure do you choose?','New earnings information arrives. What will you do?','Expectations face reality. How do you manage uncertainty?','The price settles. What should your final mix look like?'],
 ['Computers stop responding. Where will you keep your money?','The disruption spreads across offices and airlines. What is your move?','Businesses scramble to restore services. How will you diversify?','Clients review backup systems. Which exposure will you choose?','Systems begin recovering. Will you chase a rebound?','Businesses reassess technology spending. What is your final strategy?'],
 ['A cheaper AI tool challenges expectations. What is your opening strategy?','Chip valuations face doubt. How much money will you put at risk?','The fictional selloff begins. Which exposure can you tolerate?','Conflicting earnings signals arrive. How will you balance your money?','Software adoption accelerates. Will you concentrate on one possibility?','Investors reassess AI demand. What is your closing strategy?'],
 ['AI excitement dominates the headlines. How do you start?','A breakthrough stimulates demand. Which exposure will you take?','New data centres are built. What will you do with your capital?','Electricity supply is expensive. Where does your risk sit?','Investors question costs. What is your next move?','The focus shifts to profits. How will you finish?'],
 ['Fuel costs rise. How will you position your portfolio?','Oil supply tightens. What exposure will you choose?','Airlines face high expenses. Are you comfortable with uncertainty?','Production forecasts change. What mix will you use?','Consumers cut spending. How do you manage your exposure?','Supply stabilises. Will you bet on one sector or diversify?'],
 ['Trade and fuel prices become uncertain. How do you start?','Energy markets react to tension. What exposure fits your virtual budget?','Transport costs become uncertain. How will you spread risk?','New trade forecasts conflict. How much cash will you keep?','Diplomatic news changes expectations. Which exposure do you choose?','The market reprices risk. What is your final strategy?'],
 ['A borrower cannot renew a loan. What is your opening mix?','Credit gets tight. How much cash should be accessible?','Confidence falls. What exposure can you tolerate?','Lenders scrutinise balance sheets. How do you handle uncertainty?','Stabilisation efforts emerge. Will you focus on a rebound?','The recovery is uneven. What is your final allocation?'],
 ['A rumour spreads. How do you invest with limited evidence?','Signals disagree. What is your opening strategy?','An unexpected economic release arrives. What will you do?','A new clue challenges your assumptions. Where will you allocate?','Some businesses adapt faster. How will you balance risk?','A final twist approaches. What is your closing mix?']
];
const chapters = i => {
 const s=scenarios[i], c=context[i];
 return [{headline:'Your first briefing',story:c[2],base:s.chapters[0].base.map(x=>x/2)},...s.chapters.slice(0,2),{headline:c[3],story:c[4],base:s.chapters[2].base.map(x=>x/2)},...s.chapters.slice(2)];
};
function missionList(){return scenarios.map((s,i)=>({title:s.title,era:s.era,lesson:s.lesson,assets:s.assets,background:context[i][0],objective:'Manage ₹10,000 of virtual money, learn '+s.lesson.toLowerCase()+', and explain your choices. Profit alone is not your score.',chapters:chapters(i).map(({headline,story},j)=>({headline,...(j===0?{story}:{})}))}));}
function create(scenario, random=crypto.randomInt){
 if(!Number.isInteger(scenario)||!scenarios[scenario])throw Error('Choose a valid mission.');
 const path=chapters(scenario).flatMap(c=>[0,1].map(()=>[...c.base.map(x=>Math.round(x/2)+random(-4,5)),0]));
 return {sessionId:crypto.randomUUID(),scenario,step:0,phase:'decision',values:[2500,2500,2500,2500],benchmark:[2500,2500,2500,2500],history:[10000],benchmarkHistory:[10000],logs:[],path,quizzes:[],quizIndex:0,quizResults:[]};
}
function decision(s){
 if(s.step>=12)return null;
 const mission=scenarios[s.scenario], stage=chapters(s.scenario)[Math.floor(s.step/2)], [a,b,c]=mission.assets, last=s.logs.at(-1);
 const prior=last?('You chose '+last.choice.toLowerCase()+'. Your current largest exposure is '+mission.assets[s.values.indexOf(Math.max(...s.values))]+'. '):'';
 const branch=last?prior+(last.after<last.before?'Your last move reduced the portfolio. You need to decide whether to change course.':last.after>last.before?'Your last move made a gain. Will you protect it or take more risk?':'Your last move left the value unchanged. What would you change?'):'You are the portfolio manager. You have ₹10,000 and only the information in this briefing.';
 const follow=s.step%2===1;
 const options=follow?[
 {id:'hold',label:'Stay with my current investments',detail:'Avoid reacting to one short-term move.',tradeoff:'Holding avoids unnecessary changes but keeps the same exposures.',weights:null},
 {id:'cash',label:'Keep more money ready',detail:'Raise the cash reserve to 55%.',tradeoff:'Cash cushions losses but misses gains and can lose purchasing power.',weights:[15,15,15,55]},
 {id:'spread',label:'Spread my risk again',detail:'Put 25% into each of the four choices.',tradeoff:'Diversification reduces dependence on a single asset, not all risk.',weights:[25,25,25,25]},
 {id:'rotate',label:'Shift toward '+c,detail:'Make '+c+' half of your portfolio.',tradeoff:'A targeted shift can benefit from new demand but adds concentration risk.',weights:[15,15,50,20]}
 ]:[
 {id:'focus',label:'Back '+a,detail:'Invest 55% in '+a+' and keep 15% cash.',tradeoff:'A large exposure magnifies both gains and losses in '+a+'.',weights:[55,15,15,15]},
 {id:'spread',label:'Split the money across sectors',detail:'Invest 25% each in '+a+', '+b+', '+c+' and cash.',tradeoff:'Spreading exposure reduces dependence on a single sector.',weights:[25,25,25,25]},
 {id:'cash',label:'Wait with cash ready',detail:'Keep 65% cash and small investments in the three sectors.',tradeoff:'Cash preserves its nominal value in this model but gives up potential market gains.',weights:[10,10,15,65]},
 {id:'alternative',label:'Take a chance on '+b,detail:'Invest 50% in '+b+' and keep 20% cash.',tradeoff:'Backing another sector can help if it recovers, but recovery is uncertain.',weights:[15,50,15,20]}
 ];
 return {chapter:Math.floor(s.step/2)+1,question:follow?(last?.after<last?.before?'After seeing the loss, what is your next move?':'After the market update, how will you manage your money?'):questions[s.scenario][Math.floor(s.step/2)],story:stage.story,branch,options};
}
function getQuizzes(s,mastery=[]){
 const preferred=scenarios[s.scenario].lesson.toLowerCase(), score=t=>{const m=mastery.find(x=>x.concept===t);return m?.attempts?m.correct/m.attempts:.45};
 return [...quizBank].sort((a,b)=>(score(a[0])-(a[0]===preferred ? .7 : 0))-(score(b[0])-(b[0]===preferred ? .7 : 0))).slice(0,3).map(([concept,question,options,correct,explanation])=>{const ids=[0,1,2,3];for(let i=3;i>0;i--){const j=crypto.randomInt(i+1);[ids[i],ids[j]]=[ids[j],ids[i]];}return {concept,question,options:ids.map(i=>options[i]),correct:ids.indexOf(correct),explanation};});
}
function allocate(total,weights){const cents=Math.round(total*100), out=weights.slice(0,3).map(w=>Math.floor(cents*w/100));return [...out,cents-sum(out)].map(n=>n/100);}
function choose(s,id){
 if(s.phase!=='decision'||s.step>=12)throw Error('No decision is pending.');
 const opt=decision(s).options.find(o=>o.id===id);if(!opt)throw Error('Choose an offered response.');
 const before=sum(s.values), weights=opt.weights||s.values.map(v=>v/before*100), allocations=opt.weights?allocate(before,weights):s.values;
 const moves=s.path[s.step], apply=xs=>xs.map((v,i)=>Math.round(v*(1+moves[i]/100)*100)/100);
 const values=apply(allocations), benchmark=apply(s.benchmark), after=sum(values), contributions=values.map((v,i)=>v-allocations[i]), largest=contributions.map(Math.abs).indexOf(Math.max(...contributions.map(Math.abs)));
 const asset=scenarios[s.scenario].assets[largest], impact=contributions[largest];
 const explanation=Math.abs(impact)<.005?'The simulated price changes and your allocation left your holdings unchanged.':asset+' had the biggest effect ('+rupees(impact)+') because you allocated '+rupees(allocations[largest])+' and its price changed by '+moves[largest]+'%.';
 const log={choice:opt.label,weights,moves,before,after,allocations,contributions,tradeoff:opt.tradeoff,explanation,chapter:Math.floor(s.step/2)+1};
 return {...s,step:s.step+1,phase:'reveal',values,benchmark,history:[...s.history,after],benchmarkHistory:[...s.benchmarkHistory,sum(benchmark)],logs:[...s.logs,log]};
}
function advance(s,mastery){if(s.phase==='reveal')return s.step===12?{...s,phase:'quiz',quizzes:getQuizzes(s,mastery)}:{...s,phase:'decision'};if(s.phase==='quiz-feedback')return {...s,quizIndex:s.quizIndex+1,phase:s.quizIndex===2?'complete':'quiz'};throw Error('No result to continue from.');}
function answer(s,idx){if(s.phase!=='quiz'||!Number.isInteger(idx)||idx<0||idx>3)throw Error('No quiz answer pending.');const q=s.quizzes[s.quizIndex], result={concept:q.concept,correct:idx===q.correct,selected:idx,correctIndex:q.correct,explanation:q.explanation};return {...s,phase:'quiz-feedback',quizResults:[...s.quizResults,result]};}
function publicState(s){if(!s)return null;const {path,quizzes,...rest}=s;const q=quizzes[s.quizIndex];return {...rest,decision:s.phase==='decision'?decision(s):null,quiz:q&&['quiz','quiz-feedback'].includes(s.phase)?{concept:q.concept,question:q.question,options:q.options}:null};}
module.exports={missionList,create,decision,choose,advance,answer,publicState};
