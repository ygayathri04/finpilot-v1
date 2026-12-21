const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert=require('node:assert/strict');
const base=process.cwd(); require('node:fs').mkdirSync('/tmp/fp11-shots',{recursive:true});const engine=require(base+'/backend/chat/adventure');
const perf=require(base+'/backend/services/performanceAnalyticsService');
const {dataAnswer}=require(base+'/backend/chat/dataAnswer');
const holdings=[{id:1,symbol:'TCS',quantity:2,average_price:2100},{id:2,symbol:'PNB',quantity:7,average_price:165},{id:3,symbol:'HDFCBANK',quantity:6,average_price:820},{id:4,symbol:'ULTRACEMCO',quantity:2,average_price:9500}];
const prices={TCS:2546,PNB:149.1,HDFCBANK:862.1,ULTRACEMCO:11869,INFY:1171.3,RELIANCE:1550};
const rows=holdings.map(h=>({...h,averagePrice:h.average_price,currentPrice:prices[h.symbol],currentValue:h.quantity*prices[h.symbol],invested:h.quantity*h.average_price,profitLoss:h.quantity*(prices[h.symbol]-h.average_price),returnPercentage:(prices[h.symbol]/h.average_price-1)*100}));
const total=rows.reduce((n,h)=>n+h.currentValue,0),invested=rows.reduce((n,h)=>n+h.invested,0);
const analytics={holdingsCount:rows.length,totalCurrentValue:total,totalInvested:invested,totalProfitLoss:total-invested,returnPercentage:(total/invested-1)*100,holdings:rows,dataComplete:true,unpricedSymbols:[],priceSource:'QA fixture · last close',pricesAsOf:new Date().toISOString()};
const risk={riskLevel:'HIGH',diversification:rows.length,totalCurrentValue:total,stocks:rows,concentration:rows.map(h=>({symbol:h.symbol,currentValue:h.currentValue,percentage:h.currentValue/total*100})),riskFlags:['Test fixture concentration']};
const dates=Array.from({length:21},(_,i)=>{let d=new Date();d.setDate(d.getDate()-21+i);return d.toISOString().slice(0,10)});
const mockMission=engine.missionList();
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'reduce'});
 page.setDefaultTimeout(8000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let state=null,mastery=[],requests=[];
 await page.route('http://localhost:5001/**',async route=>{
 const path=new URL(route.request().url()).pathname,method=route.request().method();let body={};try{body=route.request().postDataJSON()}catch{}
 requests.push([method,path]);let data={};
 if(method==='OPTIONS'){await route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,PATCH,DELETE,PUT,OPTIONS'}});return;}
 
 if(path==='/api/adventure/missions')data=mockMission;
 else if(path==='/api/adventure'&&method==='GET')data={state:engine.publicState(state),mastery};
 else if(path==='/api/adventure'&&method==='POST'){
   if(body.action==='start')state=engine.create(body.scenario);
   if(body.action==='choose')state=engine.choose(state,body.choice);
   if(body.action==='continue')state=engine.advance(state,mastery);
   if(body.action==='answer'){state=engine.answer(state,body.answer);const q=state.quizResults.at(-1);mastery.push({concept:q.concept,attempts:1,correct:Number(q.correct)});}
   data={state:engine.publicState(state),mastery};
 }else if(path==='/api/ai/status')data={provider:'data'};
 else if(path==='/api/ai/chat')data=await dataAnswer(body,{getPortfolioAnalytics:async()=>analytics,getPortfolioRisk:async()=>risk});
 else if(path==='/api/analytics/1')data=analytics;
 else if(path==='/api/risk/1')data=risk;
 else if(path==='/api/holdings/1')data=holdings;
 else if(path==='/api/recommendations/1')data={summary:'Your portfolio is concentrated in ULTRACEMCO.',recommendations:[{title:'Concentration',message:'One holding has a large share of value.'}]};
 else if(path==='/api/watchlist/1')data=[{id:1,symbol:'TCS'},{id:2,symbol:'PNB'}];
 else if(path==='/api/companies/search')data=[{symbol:'TCS',company_name:'Tata Consultancy Services Limited',sector:'Technology'}];
 else if(path==='/api/performance/compare')data=perf.compareStocks(body.stocks);
 else if(/^\/api\/market\/[^/]+\/history$/.test(path)){const sym=path.split('/')[3],p=prices[sym]||100;data={history:dates.map((date,i)=>({date,close:p*(.94+.003*i+.02*Math.sin(i*.65+(sym==='INFY'?1:0)))})),source:'QA fixture',latestDate:dates.at(-1)};}
 else if(/^\/api\/market\/[^/]+$/.test(path)&&!path.endsWith('/indices')){const sym=path.split('/')[3],p=prices[sym]||100;data={symbol:sym,price:p,previousClose:p*.99,changePercent:1.01,change:p*.01,source:'QA fixture',dataDate:dates.at(-1),dataType:'LAST_CLOSE',currency:'INR',exchange:'NSE',industryInfo:{industry:'Test industry'}};}
 else if(path==='/api/auth/forgot-password')data={message:'If eligible, code emailed.'};
 else if(path==='/api/auth/reset-password')data={message:'Password changed. Log in with your new password.'};
 else if(path==='/api/auth/me')data={user:{id:1,name:'Demo',email:'demo@example.test',mobile:'+910000000000',email_verified:false},portfolioId:1};
 else if(path==='/api/auth/recovery-status')data={emailConfigured:false};
 else if(path==='/api/market/indices')data={indices:[{name:'NIFTY 50',level:25000,available:true,type:'LAST_CLOSE',change_pct:0.24,as_of:'2026-12-16'}]};
 else if(path==='/api/alerts/notifications/1'||path.includes('notifications'))data=[];
 else if(path==='/api/intelligence/TCS')data={symbol:'TCS',market:{price:2500,previousClose:2450},priceMovement:{currentPrice:2500,previousClose:2450,changePercent:2.04},marketAnalysis:{marketChangePercent:.2,differenceFromMarket:1.84,explanation:'Stock outperformed benchmark.'},companyAnalysis:{sectorAverageChangePercent:1.3,peers:[{symbol:'INFY',changePercent:1.3}],explanation:'Stock ahead of peers.'},reasoningAnalysis:{confidence:'MEDIUM',overallAssessment:'Stock outperformed the benchmark. The filing is context, not proof.'},topEvent:{title:'Business update',displayTitle:'TCS announces new research centre',shortSummary:'The company opened a new research centre.',summary:'The company opened a new research centre to support clients.',isRecent:true,attachment:'https://example.test/filing.pdf',date:'2026-12-16'},news:[]};
 else if(path.includes('/api/adaptive/teacher'))data=null;
 else data=[];
 await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'},body:JSON.stringify(data)});
 });
 console.log('Navigating');await page.goto('http://127.0.0.1:4173/login');await page.screenshot({path:'/tmp/fp11-shots/login.png'});await page.getByRole('button',{name:'Forgot password?'}).click();await page.getByLabel('Email address').fill('demo@example.test');await page.getByRole('button',{name:'Send email code'}).click();await page.getByLabel('6-digit email code').fill('123456');await page.getByLabel('New password',{exact:true}).fill('new-test-pass');await page.getByLabel('Confirm password').fill('new-test-pass');await page.getByRole('button',{name:'Reset password'}).click();await page.getByText('Password changed. Log in with your new password.').waitFor();
 await page.evaluate(()=>localStorage.setItem('finpilot-session',JSON.stringify({token:'mock',user:{id:1,name:'Demo',email:'demo@example.test'},portfolioId:1})));
 console.log('Navigating');await page.goto('http://127.0.0.1:4173/');await page.getByRole('heading',{name:'Portfolio performance',exact:true}).waitFor();await page.locator('svg[aria-label="Historical chart with date and value axes"]').waitFor();await page.screenshot({path:'/tmp/fp11-shots/home.png',fullPage:true});
 await page.locator('.fp-calendar-day').filter({hasText:'1'}).first().click();await page.getByText('Estimated change',{exact:false}).waitFor();
 await page.evaluate(()=>window.dispatchEvent(new Event('finpilot:open-chat')));await page.getByRole('button',{name:'How is my portfolio performing?'}).click();await page.getByText('Data mode · calculated',{exact:false}).waitFor();await page.screenshot({path:'/tmp/fp11-shots/chat.png'});await page.getByRole('button',{name:'Close FinPilot AI'}).first().click();
 console.log('Navigating');await page.goto('http://127.0.0.1:4173/stocks');await page.getByRole('heading',{name:'TCS',exact:true}).waitFor();await page.getByText('View price history & chart').first().click();await page.locator('svg[aria-label="Historical chart with date and value axes"]').first().waitFor();await page.screenshot({path:'/tmp/fp11-shots/stocks.png',fullPage:true});
 console.log('Navigating');await page.goto('http://127.0.0.1:4173/explore');await page.getByRole('button',{name:'TCS ↗'}).click();await page.getByRole('heading',{name:'Search results'}).waitFor();await page.getByText('Tata Consultancy Services Limited').waitFor();await page.screenshot({path:'/tmp/fp11-shots/explore.png',fullPage:true});
 console.log('Navigating');await page.goto('http://127.0.0.1:4173/compare');await page.getByRole('button',{name:'Compare stocks',exact:true}).click();await page.getByRole('heading',{name:'Historical performance',exact:true}).waitFor();await page.screenshot({path:'/tmp/fp11-shots/compare.png',fullPage:true});
 console.log('Navigating');await page.goto('http://127.0.0.1:4173/simulator');await page.getByRole('heading',{name:'Build a scenario'}).waitFor();await page.getByRole('button',{name:'Multi-stock',exact:true}).click();await page.getByRole('heading',{name:'Impact by holding'}).waitFor();await page.screenshot({path:'/tmp/fp11-shots/simulator.png',fullPage:true});
 console.log('Navigating');await page.goto('http://127.0.0.1:4173/time-machine');await page.getByText('Choose your adventure').waitFor();assert.equal(await page.locator('.fp-mission-card').count(),12); assert.equal(await page.locator('.fp-adventure-intro a').count(),0);
 await page.screenshot({path:'/tmp/fin-lobby.png',fullPage:true});
 await page.getByRole('button',{name:/The chip shock/}).click();await page.getByRole('button',{name:/Enter the mission/}).click();await page.getByText('CHAPTER 1 · DECISION 1 OF 2').waitFor();
 await page.screenshot({path:'/tmp/fin-game.png',fullPage:true});
 for(let i=0;i<12;i++){await page.locator('.fp-decision-grid .fp-option').nth(i%4).click();await page.getByRole('button',{name:/Lock my decision/}).click();await page.getByText('MARKET UPDATE · DECISION '+(i+1),{exact:true}).waitFor();if(i===2){await page.reload();await page.getByText('MARKET UPDATE · DECISION 3',{exact:true}).waitFor();}if(i===11)await page.screenshot({path:'/tmp/fp11-reveal.png',fullPage:true});await page.getByRole('button',{name:i===11?/Take the final challenge/:/Continue the story/}).click();}
 for(let i=0;i<3;i++){await page.getByText('FINAL CHALLENGE · '+(i+1)+' OF 3',{exact:true}).waitFor();await page.locator('.fp-decision-grid .fp-option').nth(state.quizzes[i].correct).click();await page.getByText('Correct! +10 XP').waitFor();await page.getByRole('button',{name:i===2?/See my results/:/Next question/}).click();}
 await page.getByText('MISSION COMPLETED',{exact:true}).waitFor();
 await page.reload();await page.getByText('MISSION COMPLETED',{exact:true}).waitFor();
  console.log('Navigating');await page.goto('http://127.0.0.1:4173/intelligence?symbol=TCS');await page.getByText('TCS announces new research centre').waitFor();await page.screenshot({path:'/tmp/fin-intel.png',fullPage:true});
 console.log('Navigating');await page.goto('http://127.0.0.1:4173/profile');await page.getByText('Email delivery is not configured yet.',{exact:false}).waitFor();await page.getByRole('button',{name:'Open account menu'}).click();await page.getByRole('button',{name:'Account settings',exact:true}).waitFor();await page.getByRole('heading',{name:'Account settings',exact:true}).click();assert.equal(await page.getByRole('button',{name:'Account settings',exact:true}).count(),0);await page.getByLabel('Country code and number').fill('+91');assert.ok(await page.getByRole('button',{name:'Save mobile number'}).isDisabled());await page.screenshot({path:'/tmp/fp11-shots/profile.png'});
 await page.setViewportSize({width:390,height:844});console.log('Navigating');await page.goto('http://127.0.0.1:4173/');await page.getByRole('heading',{name:'Portfolio performance',exact:true}).waitFor();await page.screenshot({path:'/tmp/fp11-shots/mobile-home.png',fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile home overflow');console.log('Navigating');await page.goto('http://127.0.0.1:4173/time-machine');await page.getByText('MISSION COMPLETED',{exact:true}).waitFor();await page.getByRole('button',{name:/Adventures/}).click();await page.getByText('Choose your adventure').waitFor();await page.screenshot({path:'/tmp/fin-mobile.png',fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No page overflow at 390px');
 for(const path of ['/stocks','/explore','/compare','/simulator','/intelligence?symbol=TCS','/profile']){
 await page.goto('http://127.0.0.1:4173'+path);await page.waitForTimeout(350);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow '+path);
 await page.screenshot({path:'/tmp/fp11-shots/mobile-'+path.split('?')[0].slice(1)+'.png',fullPage:true});
}
await page.evaluate(()=>localStorage.setItem('finpilot-theme','dark'));await page.setViewportSize({width:1280,height:900});await page.goto('http://127.0.0.1:4173/');await page.getByRole('heading',{name:'Portfolio performance',exact:true}).waitFor();await page.screenshot({path:'/tmp/fp11-shots/dark-home.png',fullPage:true});
assert.deepEqual(errors,[]);console.log('PASS browser mock smoke: ALL PRIMARY PAGES, chatbot, forgot password, reset, 12 missions, twelve decisions, three-question quiz, saved reload, filing, profile delivery warning, 390px layout.');await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
