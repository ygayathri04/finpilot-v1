import {useEffect,useId,useRef,useState} from 'react';
export default function MeasuredChart({points,unit='₹',reference,comparison}:{points:{date:string;value:number}[];unit?:string;reference?:number;comparison?:number[]}){
 const gradient=useId(), wrapper=useRef<HTMLDivElement>(null);
 const [hover,setHover]=useState<number|null>(null),[width,setWidth]=useState(640);
 useEffect(()=>{const el=wrapper.current;if(!el)return;const observer=new ResizeObserver(([entry])=>setWidth(Math.max(270,Math.floor(entry.contentRect.width))));observer.observe(el);return()=>observer.disconnect()},[]);
 const rows=points.filter(p=>Number.isFinite(p.value)); if(rows.length<2)return <p ref={null}>Insufficient chart data.</p>;
 const h=width<400?175:215, left=width<400?62:86,right=width-8,bottom=h-34,top=12,inner=right-left;
 const vals=rows.map(p=>p.value);if(reference!==undefined&&Number.isFinite(reference))vals.push(reference);
 if(comparison)vals.push(...comparison.filter(Number.isFinite));
 const min=Math.min(...vals),max=Math.max(...vals),pad=Math.max((max-min)*.08,.01),lo=min-pad,hi=max+pad;
 const x=(i:number)=>left+i*inner/(rows.length-1),y=(v:number)=>top+(hi-v)*(bottom-top)/(hi-lo);
 const fmt=(v:number)=>unit==='₹'?'₹'+v.toLocaleString('en-IN',{maximumFractionDigits:2}):v.toFixed(2)+unit;
 const tick=(v:number)=>unit==='₹'?'₹'+v.toLocaleString('en-IN',{maximumFractionDigits:hi-lo<10?2:0}):fmt(v);
 const dateLabel=(d:string)=>/^\d{4}-\d{2}-\d{2}$/.test(d)?new Date(d+'T00:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'}):d;
 const positions=(width<400?[0,.5,1]:[0,.25,.5,.75,1]).map(t=>Math.round(t*(rows.length-1))).filter((v,i,a)=>a.indexOf(v)===i);
 const poly=rows.map((p,i)=>x(i)+','+y(p.value)).join(' ');
 return <div ref={wrapper}><svg viewBox={'0 0 '+width+' '+h} className="w-full" role="img" aria-label="Historical chart with date and value axes">
 <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#7269ee" stopOpacity=".22"/><stop offset="100%" stopColor="#7269ee" stopOpacity="0"/></linearGradient></defs>
 {Array.from({length:5},(_,i)=>hi-i*(hi-lo)/4).map(v=><g key={v}><line x1={left} x2={right} y1={y(v)} y2={y(v)} stroke="currentColor" opacity=".14"/><text x={left-5} y={y(v)+4} textAnchor="end" fontSize="10.5" fill="currentColor">{tick(v)}</text></g>)}
 {positions.map(i=><text key={i} x={x(i)} y={h-12} textAnchor={i===0?'start':i===rows.length-1?'end':'middle'} fontSize="10.5" fill="currentColor">{dateLabel(rows[i].date)}</text>)}
 {reference!==undefined&&<line x1={left} x2={right} y1={y(reference)} y2={y(reference)} stroke="#94a3b8" strokeDasharray="4 4"/>}
 <polygon points={x(0)+','+bottom+' '+poly+' '+x(rows.length-1)+','+bottom} fill={'url(#'+gradient+')'}/><polyline points={poly} fill="none" stroke="#7269ee" strokeWidth="2.2"/>
 {comparison&&comparison.length===rows.length&&<polyline points={comparison.map((v,i)=>x(i)+','+y(v)).join(' ')} fill="none" stroke="#0d9488" strokeWidth="2" strokeDasharray="5 3"/>}
 {rows.map((p,i)=><rect key={i} x={Math.max(left,x(i)-inner/(2*(rows.length-1)))} y={top} width={inner/(rows.length-1)} height={bottom-top} fill="transparent" onMouseEnter={()=>setHover(i)} onClick={()=>setHover(i)}><title>{p.date}: {fmt(p.value)}</title></rect>)}
 {hover!==null&&rows[hover]&&<circle cx={x(hover)} cy={y(rows[hover].value)} r="4" fill="#6366f1"/>}
 </svg><p className="text-xs">{hover!==null&&rows[hover]?rows[hover].date+': '+fmt(rows[hover].value):'Select or hover a point to inspect its value.'}{reference!==undefined?' · Grey reference: '+fmt(reference):''}{comparison?' · Teal: buy & hold':''}{comparison&&hover!==null&&comparison[hover]!==undefined?' · Buy & hold: '+fmt(comparison[hover]):''}</p></div>
}
