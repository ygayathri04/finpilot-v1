import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { apiFetch } from "../lib/api";
import PageHero from "../components/ui/PageHero";
import { Brain as HeroBrain, FileText, ArrowUpRight } from "lucide-react";
import AgentHelp from "../components/AgentHelp";

type Peer = {
  symbol: string;
  companyName?: string;
  changePercent?: number | null;
};

type NewsEvent = {
  shortSummary?: string | null;
  summary?: string | null;
  summarySource?: string | null;
  isRecent?: boolean;
  ageDays?: number | null;
  title?: string;
  displayTitle?: string;
  description?: string;
  publishedAt?: string;
  date?: string;
  eventType?: string;
  type?: string;
  readableType?: string;
  impact?: string;
  confidence?: string;
  investorExplanation?: string;
  attachment?: string | null;
  source?: string | null;
  relevanceScore?: number;
};

type HeadlineGroup = {
  status: 'available' | 'unavailable';
  label?: string;
  items: {title:string;source:string;publishedAt:string;afterQuote?:boolean}[];
};
type StockIntelligence = {
  filingsStatus?: 'available'|'unavailable'|'disabled';
  headlineEvidence?: {company:HeadlineGroup;broader:HeadlineGroup} | null;
  symbol: string;

  market: {
    symbol: string;
    price: number;
    previousClose: number;
    currency: string;
    exchange: string;
  } | null;

  priceMovement: {
    currentPrice: number;
    previousClose: number;
    change: number;
    changePercent: number;
    direction: string;
  } | null;

  movementSummary?: string;
  causeAssessment?: string;

  marketContext?: {
    data?: {
      currentValue?: number;
      previousClose?: number;
      change?: number;
      changePercent?: number;
      direction?: string;
    };
  };

  marketAnalysis?: {
    available: boolean;
    classification?: string;
    stockChangePercent?: number | null;
    marketChangePercent?: number | null;
    differenceFromMarket?: number | null;
    explanation?: string;
  };

  companyAnalysis?: {
    available: boolean;
    companySignal?: string;
    classification?: string;
    classificationLevel?: string | null;
    classificationValue?: string | null;
    macroSector?: string | null;
    industry?: string | null;
    stockChangePercent?: number | null;
    sectorAverageChangePercent?: number | null;
    differenceFromSector?: number | null;
    peerCount?: number;
    peers?: Peer[];
    explanation?: string;
  };

  reasoningAnalysis?: {
    whatHappened?: string;
    marketSignal?: string;
    companySignal?: string;
    newsSignal?: string;
    overallAssessment?: string;
    confidence?: string;
  };

  newsAnalysis?: {
    eventCount?: number;
    summary?: string;
    topEvent?: NewsEvent | null;
    events?: NewsEvent[];
  };

  topEvent?: NewsEvent | null;

  news?: NewsEvent[];
  newsCount?: number;

  sectorComparison?: {
    comparison?: {
      classification?: string;
      explanation?: string;
    };
    classificationLevel?: string;
    classificationValue?: string;
    macroSector?: string | null;
    industry?: string | null;
    sector?: string;
    targetChangePercent?: number | null;
    sectorAverageChangePercent?: number | null;
    differenceFromSector?: number | null;
    peers?: Peer[];
  };
};


const perc=(n?:number|null)=>n==null||!Number.isFinite(n)?'Unavailable':(n>0?'+':'')+n.toFixed(2)+'%';
const pp=(n?:number|null)=>n==null||!Number.isFinite(n)?'Unavailable':(n>0?'+':'')+n.toFixed(2)+' pp';
const price=(n?:number|null)=>n==null||!Number.isFinite(n)?'Unavailable':n.toLocaleString('en-IN',{style:'currency',currency:'INR'});
const tone=(n?:number|null)=>n==null?'text-slate-500':n>=0?'text-emerald-600 dark:text-emerald-300':'text-rose-600 dark:text-rose-300';
const line=(s?:string|null)=>{const clean=String(s||'').replace(/\s+/g,' ').trim();return clean.length>230?clean.slice(0,227).replace(/\s+\S*$/,'')+'…':clean;};
const safeLink=(u?:string|null)=>{try{return u&&new URL(u).protocol==='https:'?u:null}catch{return null}};
function EventRow({event,featured=false}:{event:NewsEvent;featured?:boolean}){
 const heading=event.displayTitle||event.title||'Company filing';
 const summary=line(event.shortSummary);
 const url=safeLink(event.attachment);
 return <article className={'fp-event '+(featured?'fp-featured':'')}><div className="fp-filing-icon"><FileText size={18}/></div><div className="min-w-0 flex-1"><div className="flex flex-wrap gap-2 items-center"><span className={'fp-pill '+(event.isRecent===true?'fp-recent':'')}>{event.isRecent===true?'Recent':event.isRecent===false?'Background':'Date not verified'}</span><span className="text-xs text-slate-500">{event.publishedAt||event.date||'Date unavailable'}</span></div><h3>{heading}</h3>{summary&&summary.toLowerCase()!==heading.toLowerCase()?<p>{summary}</p>:!summary?<p>Filing summary unavailable; check the original document.</p>:null}{event.summary?.trim()&&event.summary.trim()!==summary&&<details><summary>Source extract</summary><p>{event.summary}</p></details>}{url&&<a href={url} target="_blank" rel="noreferrer" className="fp-filing-link">Open original filing <ArrowUpRight size={14}/></a>}</div></article>;
}
function HeadlineList({group, title, context}:{group:HeadlineGroup;title:string;context:string}){
 return <div className="fp-intel-mini"><h3>{title}</h3><p className="mb-2">{context}</p>{
 group.status==='unavailable'?<p>Headline source unavailable. No conclusions can be drawn from missing coverage.</p>:
 group.items.length?group.items.map((h,i)=><article key={i} className="border-t border-slate-200 dark:border-slate-700 py-3"><h4 className="font-semibold text-sm">{h.title}</h4><p className="text-xs">{h.source} · {new Date(h.publishedAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})} IST</p>{h.afterQuote&&<p className="text-xs">Published after the available quote; background only.</p>}</article>):<p>No matching dated headlines found in the last 7 days.</p>}</div>
}
export default function Intelligence(){
 const [params,setParams]=useSearchParams();
 const [symbol,setSymbol]=useState(params.get('symbol')||localStorage.getItem('finpilot-last-symbol')||'');
 const [data,setData]=useState<StockIntelligence|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState('');
 const fetchIntelligence=useCallback(async(raw:string)=>{
  const sym=raw.trim().toUpperCase();if(!/^[A-Z0-9&.-]{1,20}$/.test(sym)){setError('Enter a valid NSE ticker.');return;}
  setSymbol(sym);setLoading(true);setError('');setData(null);
  try{const r=await apiFetch('/api/intelligence/'+encodeURIComponent(sym),{signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('Could not load stock evidence.');const d:StockIntelligence=await r.json();setData(d);localStorage.setItem('finpilot-last-symbol',sym);}catch(e){setError(e instanceof Error?e.message:'Data unavailable.');}finally{setLoading(false);}
 },[]);
 useEffect(()=>{const sym=params.get('symbol')||localStorage.getItem('finpilot-last-symbol');if(sym)void fetchIntelligence(sym);},[params,fetchIntelligence]);
 const selectStock=(raw:string)=>{const sym=raw.trim().toUpperCase();if(!/^[A-Z0-9&.-]{1,20}$/.test(sym)){setError('Enter a valid NSE ticker.');return;}if(params.get('symbol')===sym)void fetchIntelligence(sym);else setParams({symbol:sym});};
 const m=data?.priceMovement,a=data?.marketAnalysis,c=data?.companyAnalysis,sc=data?.sectorComparison,r=data?.reasoningAnalysis;
 const stock=m?.changePercent??a?.stockChangePercent,market=a?.marketChangePercent??data?.marketContext?.data?.changePercent,peer=sc?.sectorAverageChangePercent??c?.sectorAverageChangePercent;
 const selected=data?.topEvent||data?.newsAnalysis?.topEvent;
 const events=(data?.news||data?.newsAnalysis?.events||[]).filter(e=>!selected||!(e.attachment&&e.attachment===selected.attachment)&&!(e.title===selected.title&&e.publishedAt===selected.publishedAt));
 const peers=(c?.peers||sc?.peers||[]).filter(x=>x.symbol!==data?.symbol&&x.changePercent!=null);
 return <div className="fp-workspace fp-intelligence space-y-4">
 <PageHero eyebrow="FinPilot / Research" title="Why did it move?" subtitle="Price, market, peers and company filings — evidence in one place." accent="violet" icon={HeroBrain}/>
 <section className="fp-intel-panel"><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();selectStock(symbol)}}><input aria-label="Stock ticker" className="fp-auth-input flex-1 min-w-[140px] !mt-0" value={symbol} onChange={e=>setSymbol(e.target.value)} placeholder="Search ticker e.g. TCS"/><button disabled={loading} className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white">{loading?'Analyzing…':'Analyze stock'}</button></form><div className="mt-3 flex flex-wrap gap-2">{['TCS','INFY','PNB','RELIANCE'].map(sym=><button disabled={loading} className="rounded-full border border-slate-300 px-3 py-1 text-xs dark:border-slate-600" key={sym} onClick={()=>selectStock(sym)}>{sym}</button>)}</div></section>
 {error&&<p role="alert" className="fp-auth-error">{error}</p>}{!data&&!loading&&!error&&<p className="text-sm text-slate-500">Choose a stock to explore its evidence.</p>}
 {loading&&<div className="fp-intel-panel" role="status">Gathering stock quotes and company evidence…</div>}
 {data&&<><section className="fp-intel-overview"><div><div className="flex items-center gap-2 text-xs text-slate-500"><span>NSE</span><span>·</span><span>{sc?.classificationValue||sc?.industry||sc?.sector||'Industry unavailable'}</span></div><h2 className="text-3xl font-extrabold">{data.symbol}</h2><p className="text-2xl font-bold">{price(m?.currentPrice??data.market?.price)} <span className={'text-lg '+tone(stock)}>{perc(stock)}</span></p><p className="text-xs text-slate-500">Previous close: {price(m?.previousClose??data.market?.previousClose)} · Available session</p></div><div className="fp-intel-conclusion"><div className="flex items-center gap-2"><span className="fp-pill">{r?.confidence||'LOW'} evidence confidence</span><AgentHelp term="Explain evidence confidence and why it does not establish causation"/></div><h3>What the evidence suggests</h3><p>{r?.overallAssessment||'Not enough evidence to explain the available price movement.'}</p></div></section>
 <section className="fp-intel-panel"><h2>Market comparison <AgentHelp term="Explain percentage point difference" context={{stock,market,peer}}/></h2><p className="text-xs text-slate-500 mb-4">Positive and negative moves use the same scale. Peer average excludes the target.</p>{[[data.symbol,stock],['NIFTY 50',market],['Peer average',peer]].map(([k,v])=>{const n=typeof v==='number'?v:null;const max=Math.max(1,Math.abs(stock||0),Math.abs(market||0),Math.abs(peer||0));return <div className="fp-intel-bar" key={String(k)}><span>{k}</span><div className="fp-bar-track"><i style={{width:n===null?0:Math.abs(n)/max*50+'%',left:n!=null&&n<0?50-Math.abs(n)/max*50+'%':'50%',background:n!=null&&n<0?'#e66b78':'#2fa68b'}}/></div><strong className={tone(n)}>{perc(n)}</strong></div>})}<div className="grid gap-3 sm:grid-cols-2 mt-4"><div className="fp-intel-mini"><small>Vs market</small><strong>{pp(a?.differenceFromMarket)}</strong><p>{a?.explanation||'Benchmark unavailable.'}</p></div><div className="fp-intel-mini"><small>Vs peers · {peers.length} comparable stocks</small><strong>{pp(sc?.differenceFromSector??c?.differenceFromSector)}</strong><p>{c?.explanation||'Industry peer data unavailable.'}</p></div></div><details className="mt-3"><summary>View peer details · {sc?.classificationValue||c?.classificationValue||'No peer group'}</summary>{peers.length?peers.map(p=><div className="fp-peer-row" key={p.symbol}><span><b>{p.symbol}</b> {p.companyName&&<small>{p.companyName}</small>}</span><b className={tone(p.changePercent)}>{perc(p.changePercent)}</b></div>):<p>No comparable companies with available data.</p>}</details></section>
 <section className="fp-intel-panel"><div className="flex items-center justify-between"><h2>Company filings</h2><span className="text-xs text-slate-500">{events.length+(selected?1:0)} available</span></div><p className="text-xs text-slate-500 mb-3">Recent filings provide context; older filings are shown separately. A filing is not proof of price causation.</p>{selected&&<EventRow event={selected} featured/>}{events.filter(e=>e.isRecent===true).map((e,i)=><EventRow key={e.attachment||i} event={e}/>)}{events.some(e=>e.isRecent!==true)&&<details className="mt-3"><summary>Older or undated filings ({events.filter(e=>e.isRecent!==true).length})</summary>{events.filter(e=>e.isRecent!==true).map((e,i)=><EventRow key={e.attachment||i} event={e}/>)}</details>}{!selected&&!events.length&&<p>{data.filingsStatus==='disabled'?'Official filings source not configured. An authorized filing feed is needed to retrieve original documents.':data.filingsStatus==='unavailable'?'Official filings could not be retrieved. This does not mean there were no announcements.':'No matching filing evidence available.'}</p>}</section>
 {data.headlineEvidence&&<section className="fp-intel-panel"><h2>Recent market &amp; company events</h2><p className="text-xs text-slate-500 mb-3">Publisher-reported headlines from the last 7 days, not verified full articles or proven causes of the price movement.</p><div className="grid gap-3 sm:grid-cols-2"><HeadlineList group={data.headlineEvidence.company} title="Company-specific context" context="Coverage mentioning the selected company."/><HeadlineList group={data.headlineEvidence.broader} title={(data.headlineEvidence.broader.label||'Sector / market')+' context'} context="Wider events that may indirectly affect the company."/></div></section>}
 <section className="fp-intel-panel"><details><summary>Evidence trail &amp; limitations</summary><p>{r?.whatHappened}</p><p>{r?.marketSignal}</p><p>{r?.companySignal}</p><p>{r?.newsSignal}</p><p>Confidence describes the available evidence, not certainty about the cause or future returns. Prices may be delayed.</p></details></section></>}
 </div>
}
