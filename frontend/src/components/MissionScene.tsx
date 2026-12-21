import './MissionScene.css';
export type Mission = {title:string;era:string;assets:string[];lesson:string;chapters:{headline:string;story?:string}[]};
const tones=['#176c83','#906121','#6252ac','#d36327','#b74791','#195489','#a44649','#187b68','#a56323','#40556b','#5d476d','#6544b7'];
export default function MissionScene({mission,index,round,children}:{mission:Mission;index:number;round:number;children?:React.ReactNode}){
 return <header className="fp-scene" style={{'--scene-color':tones[index]||tones[0], '--scene-image':`url(/missions/scene-${index}.webp)`} as React.CSSProperties}>
 <div className="fp-scenery" aria-hidden="true"/><div className="fp-scan" aria-hidden="true"/>
 <div className="fp-scene-copy"><span className="fp-mission-tag">{mission.era} · Fictional simulation</span><h1 className="text-white">{mission.title}</h1><h2>{round>=mission.chapters.length?'Mission debrief':mission.chapters[round]?.headline}</h2>{children}
 <div className="fp-steps">{mission.chapters.map((c,i)=><div key={c.headline} className={i<round?'cleared':i===round?'current':''}><span>{i<round?'✓':i+1}</span><small>{c.headline}</small></div>)}</div></div></header>
}
