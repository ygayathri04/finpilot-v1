import {useState} from 'react';
import type {FormEvent} from 'react';
import {Navigate,useLocation,useNavigate} from 'react-router-dom';
import {useAuth} from '../context/auth-context';
import {apiFetch} from '../lib/api';
import {Eye,EyeOff,LockKeyhole,Mail,ArrowRight} from 'lucide-react';
export default function Login(){
 const {session,login,register}=useAuth(),navigate=useNavigate(),location=useLocation();
 const requested=(location.state as {from?:string}|null)?.from;
 const from=requested?.startsWith('/')&&!requested.startsWith('//')&&!requested.startsWith('/login')?requested:'/';
 const [mode,setMode]=useState<'login'|'register'|'forgot'|'reset'>('login'),[name,setName]=useState(''),[email,setEmail]=useState(''),[mobile,setMobile]=useState('+91'),[password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[code,setCode]=useState(''),[reveal,setReveal]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[lastSent,setLastSent]=useState(0);
 if(session)return <Navigate to={from} replace/>;
 function change(m:typeof mode){setMode(m);setError('');setMessage('');setPassword('');setConfirm('');}
 async function requestCode(){
  if(Date.now()-lastSent<60000)throw Error('Please wait one minute before requesting another code.');
  const r=await apiFetch('/api/auth/forgot-password',{method:'POST',body:JSON.stringify({email})});const d=await r.json();if(!r.ok)throw Error(d.error);setLastSent(Date.now());setMode('reset');setMessage(d.message);
 }
 async function submit(e:FormEvent){e.preventDefault();setError('');setMessage('');setBusy(true);try{
  if(mode==='login'){await login(email,password);navigate(from,{replace:true});}
  if(mode==='register'){if(password!==confirm)throw Error('Passwords do not match.');await register(name,email,password,mobile.replace(/\s/g,''));navigate('/profile',{replace:true});}
  if(mode==='forgot')await requestCode();
  if(mode==='reset'){if(password!==confirm)throw Error('Passwords do not match.');const r=await apiFetch('/api/auth/reset-password',{method:'POST',body:JSON.stringify({email,code,password,confirmPassword:confirm})});const d=await r.json();if(!r.ok)throw Error(d.error);change('login');setMessage(d.message);}
 }catch(e){setError(e instanceof Error?e.message:'Request failed.');}finally{setBusy(false)}}
 const input='fp-auth-input';
 return <div className="fp-auth-layout"><aside className="fp-auth-visual"><div className="fp-auth-visual-content"><span className="fp-auth-mark">F</span><h1>Money makes<br/>more sense.</h1><p>Understand the market, build confidence and explore investing at your own pace.</p><div className="fp-auth-tiles"><div><b>Understand</b><small>Company events &amp; market signals</small></div><div><b>Experiment</b><small>Risk-free fictional adventures</small></div><div><b>Track</b><small>Your personal portfolio</small></div></div></div></aside>
 <section className="fp-auth-form"><span className="fp-auth-mark sm:hidden">F</span><h2>{mode==='login'?'Welcome back':mode==='register'?'Start your journey':mode==='forgot'?'Recover your account':'Choose a new password'}</h2><p>{mode==='forgot'?'We’ll send a one-time code to your verified email.':mode==='reset'?'Enter the code received by email. It expires after 5 minutes.':mode==='register'?'Create a personal FinPilot account.':'Sign in to your personal dashboard.'}</p>
 {(mode==='login'||mode==='register')&&<div className="fp-auth-switch"><button type="button" className={mode==='login'?'active':''} onClick={()=>change('login')}>Log in</button><button type="button" className={mode==='register'?'active':''} onClick={()=>change('register')}>Create account</button></div>}
 <form onSubmit={submit}>
 {mode==='register'&&<label>Full name<input className={input} value={name} onChange={e=>setName(e.target.value)} autoComplete="name" required maxLength={100}/></label>}
 <label>Email address<input className={input} type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" disabled={mode==='reset'} required/></label>
 {mode==='register'&&<label>Mobile number (include country code)<input className={input} type="tel" placeholder="+91 9876543210" value={mobile} onChange={e=>setMobile(e.target.value)} autoComplete="tel" required/><small>Used for your profile; recovery uses verified email.</small></label>}
 {mode==='reset'&&<label>6-digit email code<input className={input} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,''))} required/></label>}
 {mode!=='forgot'&&<label>{mode==='reset'?'New password':'Password'}<div className="fp-password"><input className={input} type={reveal?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='login'?'current-password':'new-password'} required minLength={mode==='login'?undefined:8} maxLength={200}/><button type="button" aria-label={reveal?'Hide password':'Show password'} onClick={()=>setReveal(!reveal)}>{reveal?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}
 {(mode==='register'||mode==='reset')&&<><small>{password.length>=12?'Long password ✓':'At least 8 characters; 12 or more recommended.'}</small><label>Confirm password<input className={input} type={reveal?'text':'password'} value={confirm} onChange={e=>setConfirm(e.target.value)} autoComplete="new-password" required minLength={8}/></label></>}
 {mode==='login'&&<button type="button" className="fp-auth-link" onClick={()=>change('forgot')}>Forgot password?</button>}
 {error&&<p role="alert" className="fp-auth-error">{error}</p>}{message&&<p role="status" className="fp-auth-message">{message}</p>}
 <button type="submit" className="fp-auth-submit" disabled={busy}>{busy?'Please wait…':mode==='login'?'Log in':mode==='register'?'Create account':mode==='forgot'?'Send email code':'Reset password'} <ArrowRight size={16}/></button>
 {mode==='reset'&&<button type="button" className="fp-auth-link" disabled={busy} onClick={()=>{setError('');setBusy(true);void requestCode().catch(e=>setError(e.message)).finally(()=>setBusy(false))}}>Resend code (60s cooldown)</button>}
 {(mode==='forgot'||mode==='reset')&&<button type="button" className="fp-auth-link" onClick={()=>change('login')}>← Back to login</button>}
 </form><footer><LockKeyhole size={14}/> Passwords are securely hashed. <Mail size={14}/> Verify email in Account settings.</footer></section></div>
}
