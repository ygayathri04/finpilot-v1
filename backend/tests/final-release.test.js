require('./helpers');
const test = require('node:test');
const assert = require('node:assert/strict');
const { safeNseAttachment, readLimited, extractAttachmentText, getCompanyNews } = require('../services/newsService');

test('NSE attachment URLs require HTTPS, an exact trusted exchange host and PDF extension', () => {
  assert.equal(safeNseAttachment('https://nsearchives.nseindia.com/corporate/test.pdf'), 'https://nsearchives.nseindia.com/corporate/test.pdf');
  assert.equal(safeNseAttachment('https://nsearchives.nseindia.in/corporate/test.pdf'), 'https://nsearchives.nseindia.in/corporate/test.pdf');
  for (const u of ['http://nsearchives.nseindia.com/test.pdf','https://nsearchives.nseindia.com.evil.example/test.pdf','https://user:pass@nsearchives.nseindia.com/test.pdf','https://nsearchives.nseindia.com:8080/test.pdf','https://127.0.0.1/test.pdf','javascript:alert(1)','https://nsearchives.nseindia.com/script.js']) assert.equal(safeNseAttachment(u), '');
});
test('NSE response reader rejects both oversized advertised and streamed bodies', async () => {
  assert.equal((await readLimited(new Response('abc'), 3)).toString(), 'abc');
  await assert.rejects(readLimited(new Response('abc', {headers:{'content-length':'100'}}), 3), /size limit/);
  await assert.rejects(readLimited(new Response('abcd'), 3), /size limit/);
});
test('normal data mode never downloads or loads PDFs; disabled case still preserves genuine announcement text', async () => {
  const oldFetch=global.fetch, original=process.env.FINPILOT_ENABLE_PDF_EXTRACTION; delete process.env.FINPILOT_ENABLE_PDF_EXTRACTION;
  const originalFilings=process.env.FINPILOT_ENABLE_NSE_FILINGS; process.env.FINPILOT_ENABLE_NSE_FILINGS="true";
  const calls=[];
  global.fetch=async (url, opts) => {
    calls.push(String(url)); assert.equal(opts.redirect,'error'); assert.ok(opts.signal);
    return Response.json([{symbol:'TCS',sm_name:'Tata Consultancy Services Limited',desc:'Press Release',attchmntText:'TCS announces a new contract',an_dt:new Date().toISOString(),attchmntFile:'https://nsearchives.nseindia.com/corporate/test.pdf'}]);
  };
  try {
    assert.equal(await extractAttachmentText('https://nsearchives.nseindia.com/test.pdf'), '');
    const news=await getCompanyNews('TCS');
    assert.equal(calls.length,1); assert.equal(news.length,1); assert.equal(news[0].attachmentText,''); assert.equal(news[0].originalDescription,'TCS announces a new contract');
    assert.equal(require.cache[require.resolve('pdf-parse')], undefined);
  } finally {global.fetch=oldFetch; if(original!==undefined)process.env.FINPILOT_ENABLE_PDF_EXTRACTION=original;if(originalFilings===undefined)delete process.env.FINPILOT_ENABLE_NSE_FILINGS;else process.env.FINPILOT_ENABLE_NSE_FILINGS=originalFilings;}
});
test('mission list contains no external link; all intros remain available',()=>{
  const missions=require('../chat/adventure').missionList();assert.equal(missions.length,12);
  for (const m of missions){assert.ok(m.background);assert.equal(m.source,undefined);}
});
test('Intelligence returns available evidence, rather than failing, if quote unavailable', async()=>{
  const {stub}=require('./helpers');
  stub('services/priceService.js',{getQuote:async()=>null,isValidSymbol:s=>/^[A-Z0-9&.-]{1,20}$/.test(s)});
  stub('services/sectorService.js',{getSectorComparison:async()=>null});
  stub('services/newsService.js',{getCompanyNews:async()=>[]});
  stub('services/marketContextService.js',{getMarketContext:async()=>null});
  const {getStockIntelligence}=require('../services/intelligenceService');
  const r=await getStockIntelligence('TCS');assert.equal(r.priceMovement,null);assert.match(r.reasoningAnalysis.overallAssessment,/unavailable|insufficient|not available/i);
  await assert.rejects(getStockIntelligence('../bad'), /Invalid stock symbol/);
});
