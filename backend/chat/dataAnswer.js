// Data-grounded, account-scoped fallback. No pretend generated answers.
const {answerQuestion,defaultDeps}=require('./engine');
const {findTerm,termSource}=require('./glossary');
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n);
const finite=n=>typeof n==='number'&&Number.isFinite(n);
async function dataAnswer(input,deps=defaultDeps()){
  const {agent,context,question}=input;
  const data=(answer,toolsUsed=[],extra={})=>({answer,toolsUsed,sources:[],mode:input.mode,engine:'data',notice:'Data mode · no generative AI or API key used.',...extra});
  if(agent==='game'){
    const logs=Array.isArray(context?.logs)?context.logs:[], last=logs.at(-1);
    if(last&&finite(last.before)&&finite(last.after)){
      const diff=last.after-last.before;
      const allocations=Array.isArray(last.weights)?last.weights.filter(finite):[];
      return data('**Your fictional round**\n\nValue: '+money(last.before)+' → '+money(last.after)+'\nChange: '+money(diff)+(last.before>0?' ('+(100*diff/last.before).toFixed(2)+'%)':'')+'\n'+(allocations.length?'Largest allocation: '+Math.max(...allocations).toFixed(1)+'%.\n':'')+'The result reflects the fictional price changes and your allocation. Compare with the buy-and-hold benchmark. Future rounds are unknown.', ['simulation context']);
    }
    return data('Start a mission and reveal a round to review the effect of your allocation. These are synthetic prices, not live market data.');
  }
  if(agent==='simulator'){
    const c=context||{};
    const baseline=c.baseValue??c.baseline??c.currentValue, projected=c.projected??c.scenarioValue??c.result?.projected;
    if(finite(baseline)&&finite(projected)){
      const change=projected-baseline;
      const rows=Array.isArray(c.result?.rows)?c.result.rows.filter(r=>typeof r.symbol==='string'&&finite(r.impact)):[];
      const largest=rows.sort((a,b)=>Math.abs(b.impact)-Math.abs(a.impact))[0];
      return data('**Scenario calculation**\n\nStarting value: '+money(baseline)+'\nHypothetical value: '+money(projected)+'\nDifference: '+money(change)+(baseline>0?' ('+(100*change/baseline).toFixed(2)+'%)':'')+(largest&&c.mode!=='cash'?'\nLargest absolute impact: '+largest.symbol+' '+money(largest.impact):'')+'\n\nThis is a mathematical scenario, not a price prediction. Cash flows are not investment returns.',['scenario context']);
    }
  }
  // Allow bare concepts in the vocabulary popover and simple contextual follow-ups.
  let q=question;
  if(agent==='vocabulary'&&findTerm(q)&&!/^explain|^what|^define/i.test(q))q='Explain '+q;
  if(/^(more|explain more|tell me more|simpler|explain simply|give (me )?an example|explain (it|this) using my (own )?portfolio|use my (own )?portfolio)[.!?]*$/i.test(q)){
    const prev=(Array.isArray(input.history)?input.history:[]).filter(m=>m.role==='user').at(-1);
    const prior=String(prev?.text||prev?.content||'').slice(0,2000);
    if(prior&&findTerm(prior))q='Explain '+findTerm(prior).title;
  }
  if(/^(my (portfolio|holdings)|portfolio overview)[.!?]*$/i.test(q))q='How is my portfolio performing?';
  const term=findTerm(q);
  if(agent==='vocabulary'&&term){
    const source=termSource(term);
    let detail='**'+term.title+'**\n\n'+term.definition+'\n\n**Formula:** '+term.formula+'\n**Example:** '+term.example+'\n**Interpretation:** '+term.usage+'\n**Limit:** '+term.limits;
    if(input.portfolioId&&['portfolio_value','invested','profit_loss'].includes(term.id)){
      try{
        const a=await deps.getPortfolioAnalytics(input.portfolioId);
        const fields={portfolio_value:a.totalCurrentValue,invested:a.totalInvested,profit_loss:a.totalProfitLoss};
        if(finite(fields[term.id]))detail+='\n\n**Your portfolio example:** '+money(fields[term.id])+(a.dataComplete===false?' (missing quotes; value and P/L are partial)':'')+'.';
      }catch{}
    }
    if(input.portfolioId && ["concentration_risk","diversification"].includes(term.id)){try {const risk=await deps.getPortfolioRisk(input.portfolioId);const top=risk?.concentration?.[0];if(top&&finite(top.percentage))detail+="\n\n**Your portfolio:** "+top.symbol+" is "+top.percentage.toFixed(2)+"% of the priced portfolio. If it alone fell 10%, your priced portfolio would fall about "+(top.percentage/10).toFixed(2)+"%.";}catch{detail+="\nYour portfolio example is unavailable right now.";}}
    if(term.id==='percentage_points'&&finite(context?.stock)&&finite(context?.market)){
      detail+='\n\n**This comparison:** stock '+context.stock.toFixed(2)+'% minus market '+context.market.toFixed(2)+'% = '+(context.stock-context.market).toFixed(2)+' percentage points.';
    }
    return data(detail+'\nReference: [S1]',['glossary'],{sources:[{id:'S1',...source}]});
  }
  const out=await answerQuestion({...input,question:q},deps);
  if(out.handled)return {...out,engine:'data',notice:'Data mode · calculated from available records or reference sources; no generative AI.'};
  return data('This question needs open-ended language generation. Data mode can calculate portfolio performance, assess concentration, retrieve a stock quote or filing, explain a financial term, and run a quiz. Try a specific question, or configure a free-tier hosted model for unrestricted conversation.');
}
module.exports={dataAnswer};
