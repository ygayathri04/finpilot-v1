require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const {getHeadlineEvidence} = require('../services/headlineEvidence');
const {normalizeFilingDate,getCompanyNews} = require('../services/newsService');
test('date of exchange metadata interpreted in India time',()=>{
 assert.equal(normalizeFilingDate('21-Dec-2026 15:30:00'),'2026-12-21T10:00:00.000Z');
});
test('disabled filing metadata makes no request and reports distinct failure',async()=>{
 const save=process.env.FINPILOT_ENABLE_NSE_FILINGS;delete process.env.FINPILOT_ENABLE_NSE_FILINGS;
 try{await assert.rejects(getCompanyNews('PNB',{strict:true}),{code:'FILINGS_DISABLED'});}
 finally{if(save!==undefined)process.env.FINPILOT_ENABLE_NSE_FILINGS=save;}
});
test('headlines separated, deduplicated, dated, and after-quote marked; no article fetch',async()=>{
 const now=Date.parse('2026-12-21T15:00:00Z');
 const make=(title,publishedAt='2026-12-21T12:00:00Z',source='Fixture publisher')=>({title,publishedAt,source});
 const calls=[];
 const evidence=await getHeadlineEvidence({symbol:'PNB',classification:'Public sector banks',quoteAsOf:'2026-12-21T10:00:00Z'},async q=>{
  calls.push(q);
  return q.includes('Punjab National Bank')?[make('PNB announces a change'),make('PNB announces a change'),make('PNB old event','2026-12-10T10:00:00Z'),make('Future PNB headline','2026-12-22T10:00:00Z'),make('Unrelated firm'),make('PNB no publisher',undefined,null)]:[make('PSU bank stocks decline'),make('PNB leads PSU bank gains'),make('Unrelated headline')];
 },now);
 assert.equal(calls.length,2);assert.equal(evidence.company.items.length,1);assert.equal(evidence.company.items[0].afterQuote,true);
 assert.equal(evidence.broader.items.length,1);assert.match(evidence.broader.items[0].title,/PSU bank stocks/);
});
test('failure of company headline feed does not hide sector results',async()=>{
 const evidence=await getHeadlineEvidence({symbol:'PNB',classification:'Public sector banks'},async q=>{
  if(q.includes('Punjab National Bank'))throw Error('offline');
  return [];
 });
 assert.equal(evidence.company.status,'unavailable');assert.equal(evidence.broader.status,'available');
});
test('filings metadata retains ordinary PDF notices even without a material-event keyword',async()=>{
 const save=process.env.FINPILOT_ENABLE_NSE_FILINGS;const fetchSave=global.fetch;
 process.env.FINPILOT_ENABLE_NSE_FILINGS='true';
 global.fetch=async(url,opts)=>{
  assert.equal(new URL(url).hostname,'www.nseindia.in');assert.equal(opts.redirect,'error');
  return Response.json([{symbol:'PNB',desc:'Updates',attchmntText:'Miscellaneous notice',an_dt:new Date(Date.now()-10000).toISOString(),attchmntFile:'https://nsearchives.nseindia.in/corporate/notice.pdf'}]);
 };
 try{const rows=await getCompanyNews('PNB',{strict:true});assert.equal(rows.length,1);assert.equal(rows[0].attachmentText,'');assert.match(rows[0].attachment,/notice.pdf$/);}
 finally{global.fetch=fetchSave;if(save===undefined)delete process.env.FINPILOT_ENABLE_NSE_FILINGS;else process.env.FINPILOT_ENABLE_NSE_FILINGS=save;}
});
test('Intelligence retains market analysis and clearly reports filing failure with separate headlines',async()=>{
 const {stub}=require('./helpers');
 stub('services/priceService.js',{getQuote:async()=>({price:141.22,previousClose:148.70}),isValidSymbol:s=>s==='PNB'});
 stub('services/sectorService.js',{getSectorComparison:async()=>null});
 stub('services/newsService.js',{getCompanyNews:async()=>{throw Error('provider offline');}});
 stub('services/marketContextService.js',{getMarketContext:async()=>null});
 stub('services/headlineEvidence.js',{getHeadlineEvidence:async()=>({company:{status:'available',items:[]},broader:{status:'available',items:[]}})});
 const r=await require('../services/intelligenceService').getStockIntelligence('PNB',{includeHeadlines:true});
 assert.equal(r.priceMovement.changePercent,-5.03);assert.equal(r.filingsStatus,'unavailable');
 assert.equal(r.headlineEvidence.company.status,'available');assert.match(r.reasoningAnalysis.overallAssessment,/filings source is unavailable/);
});
