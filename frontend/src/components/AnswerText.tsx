import {Fragment} from 'react';
type Source={id:string;title?:string;url:string};
function inline(text:string,sources:Source[]){
 return text.split(/(\*\*[^*]+\*\*|\[S\d+\])/g).map((part,i)=>{
 const bold=/^\*\*([^*]+)\*\*$/.exec(part);if(bold)return <strong key={i}>{bold[1]}</strong>;
 const match=/^\[(S\d+)\]$/.exec(part),source=match?sources.find(s=>s.id===match[1]&&/^https:\/\//i.test(s.url)):undefined;
 return source?<a key={i} href={source.url} target="_blank" rel="noopener noreferrer" className="text-indigo-500 underline" title={source.title}>[{source.id.slice(1)}]</a>:<Fragment key={i}>{part}</Fragment>;
 });
}
export default function AnswerText({text,sources=[],onOption}:{text:string;sources?:Source[];onOption?:(choice:string)=>void}){
 return <div className="space-y-2 whitespace-normal">{text.split(/\n+/).filter(Boolean).map((line,i)=>{
 const match=/^([A-D])\)\s+(.+)$/.exec(line);
 if(match&&onOption)return <button key={i} type="button" className="block w-full rounded-lg border border-indigo-300 p-2 text-left hover:bg-indigo-500/10" onClick={()=>onOption(match[1])}><b>{match[1]}.</b> {match[2]}</button>;
 return <p key={i} className="leading-relaxed">{inline(line,sources)}</p>;
 })}</div>;
}
