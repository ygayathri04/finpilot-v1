// Optional hosted generation; no provider key is needed for the data engine.
const gemini = require('./gemini');
const config = require('../config');
function providerName(env=process.env) {
  const selected=(env.FINPILOT_CHAT_PROVIDER||'auto').toLowerCase();
  if(selected==='data')return 'data';
  if((selected==='groq'||selected==='auto')&&env.GROQ_API_KEY)return 'groq';
  if((selected==='gemini'||selected==='auto')&&env.GEMINI_API_KEY)return 'gemini';
  return 'data';
}
function schema(value) {
  if(Array.isArray(value))return value.map(schema);
  if(!value||typeof value!=='object')return value;
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,k==='type'&&typeof v==='string'?v.toLowerCase():schema(v)]));
}
function toMessages(system,contents) {
  const messages=system?[{role:'system',content:system}]:[];
  let pending=[];
  for(const {role,parts=[]} of contents){
    const text=parts.map(p=>p.text||'').join('');
    if(role==='model'){
      pending=parts.filter(p=>p.functionCall).map(p=>({id:p.functionCall.id,type:'function',function:{name:p.functionCall.name,arguments:JSON.stringify(p.functionCall.args||{})}}));
      messages.push({role:'assistant',content:text||null,...(pending.length?{tool_calls:pending.slice()}:{})});
    }else{
      for(const p of parts.filter(p=>p.functionResponse)){
        const index=pending.findIndex(t=>t.function.name===p.functionResponse.name);
        if(index<0)throw Error('Tool response mismatch');
        const [call]=pending.splice(index,1);
        messages.push({role:'tool',tool_call_id:call.id,content:JSON.stringify(p.functionResponse.response)});
      }
      if(text)messages.push({role:'user',content:text});
    }
  }
  if(pending.length)throw Error('Incomplete tool responses');
  return messages;
}
async function generateGroq({system,contents,tools,temperature=0.3,maxOutputTokens=1024},fetcher=fetch,env=process.env){
  const body={model:env.GROQ_MODEL||'openai/gpt-oss-20b',messages:toMessages(system,contents),temperature,max_completion_tokens:maxOutputTokens,...(tools?.length?{tools:tools.map(t=>({type:'function',function:{name:t.name,description:t.description,parameters:schema(t.parameters)}})),tool_choice:'auto'}:{})};
  const r=await fetcher('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+env.GROQ_API_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(config.llm.timeoutMs)});
  if(!r.ok){const e=Error('Hosted model unavailable');e.status=r.status;throw e;}
  const choice=(await r.json()).choices?.[0];
  if(!choice?.message)throw Error('No model response');
  const text=choice.message.content||'';
  const calls=(choice.message.tool_calls||[]).map(t=>({id:t.id,name:t.function.name,args:JSON.parse(t.function.arguments||'{}')}));
  if(calls.length>5)throw Error('Too many tool calls');
  return {text,parts:[...(text?[{text}]:[]),...calls.map(functionCall=>({functionCall}))],functionCalls:calls,finishReason:choice.finish_reason};
}
async function generateRaw(options){
  const name=providerName();
  if(name==='groq')return generateGroq(options);
  if(name==='gemini')return gemini.generateRaw(options);
  throw Error('No hosted provider configured');
}
async function generateText(prompt,options={}){return (await generateRaw({contents:[{role:'user',parts:[{text:prompt}]}],...options})).text;}
module.exports={providerName,isConfigured:()=>providerName()!=='data',generateRaw,generateText,generateGroq,toMessages};
