import {useEffect,useId,useState} from 'react';
import {apiFetch} from '../lib/api';

type State={topic?:string;sessionId?:string;quiz:{question:string;options:string[];concept:string;origin?:string}|null;answered:boolean;feedback?:{correct:boolean;explanation:string}};

export default function AdaptiveQuiz(){
  const [s,setS]=useState<State|null>(null),[topic,setTopic]=useState(''),[topics,setTopics]=useState<string[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[initializing,setInitializing]=useState(true);
  const inputId=useId();
  useEffect(()=>{
    let active=true;
    Promise.all([apiFetch('/api/adaptive/teacher'),apiFetch('/api/adaptive/topics')]).then(async ([saved,available])=>{
      if(!saved.ok||!available.ok)throw Error('Practice unavailable. Try reopening Teacher Mode.');
      const state=await saved.json(),list=await available.json();
      if(active){setS(state);setTopic(state?.topic==='financial basics'?'':state?.topic||'');setTopics(list.topics||[]);}
    }).catch(e=>{if(active)setError(e.message||'Practice unavailable');}).finally(()=>{if(active)setInitializing(false);});
    return ()=>{active=false;};
  },[]);
  async function act(body:object){
    setBusy(true);setError('');
    try{
      const r=await apiFetch('/api/adaptive/teacher',{method:'POST',body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
      const d=await r.json();
      if(!r.ok)throw Error(d.error||'Practice unavailable');
      setS(d.state);
      if('topic' in body)setTopic(d.state.topic||'');
    }catch(e){setError(e instanceof Error?e.message:'Unavailable');}finally{setBusy(false);}
  }
  const savedTopic=s?.topic==='financial basics'?'':s?.topic||'';
  const quiz=savedTopic&&s?.quiz?.concept!==savedTopic?null:s?.quiz;
  const selectedChanged=(topic.trim().toLowerCase()!==(s?.topic==='financial basics'?'':s?.topic||''));
  return <details className="rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900">
    <summary className="cursor-pointer font-semibold text-indigo-600 dark:text-indigo-300">Adaptive Teacher quiz</summary>
    <form className="mt-3 space-y-2" onSubmit={e=>{e.preventDefault();if(!busy&&!initializing)void act({action:'start',topic});}}>
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300" htmlFor={inputId}>Practice topic</label>
      <input id={inputId} list={inputId+'-topics'} maxLength={100} disabled={busy||initializing} className="w-full rounded-lg border border-slate-300 bg-transparent p-2 dark:border-slate-600" placeholder="e.g. volatility, SIP, P/E ratio" value={topic} onChange={e=>{setTopic(e.target.value);setError('');}}/>
      <datalist id={inputId+'-topics'}>{topics.map(t=><option key={t} value={t}/>)}</datalist>
      {topics.length>0&&<select aria-label="Choose a supported practice topic" className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs dark:border-slate-600 dark:bg-slate-800" value={topics.includes(topic)?topic:''} disabled={busy||initializing} onChange={e=>{setTopic(e.target.value);setError('');}}><option value="">Choose a topic (or adaptive practice)</option>{topics.map(t=><option key={t} value={t}>{t}</option>)}</select>}
      <p className="text-xs text-slate-500 dark:text-slate-400">Leave blank to practice a weaker concept. Pick a topic to stay on that topic.</p>
      <button type="submit" disabled={busy||initializing} className="w-full rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white hover:bg-indigo-500 disabled:opacity-50">{initializing?'Loading practice…':busy?'Preparing…':!quiz||selectedChanged?'Start practice':'Next question'}</button>
    </form>
    {error&&<p role="alert" className="mt-3 rounded-lg bg-red-500/10 p-2 text-xs text-red-600 dark:text-red-300">{error}</p>}
    {quiz&&!selectedChanged&&<div className="mt-3 space-y-2">
      <p className="text-xs font-semibold capitalize text-indigo-600 dark:text-indigo-300">{quiz.concept} · {quiz.origin==='generated'?'AI-generated':'Curated question'}</p>
      <p className="font-medium">{quiz.question}</p>
      {quiz.options.map((o,i)=><button type="button" className="block w-full rounded-lg border border-slate-200 p-2 text-left hover:border-indigo-400 disabled:cursor-default disabled:opacity-70 dark:border-slate-700" key={i} disabled={busy||s?.answered} onClick={()=>void act({action:'answer',answer:i,sessionId:s?.sessionId})}>{String.fromCharCode(65+i)}. {o}</button>)}
      {s?.feedback&&<p role="status" className="rounded-lg bg-indigo-500/10 p-2">{s.feedback.correct?'Correct!':'Not quite.'} {s.feedback.explanation}</p>}
    </div>}
  </details>;
}
