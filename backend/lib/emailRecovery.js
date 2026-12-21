const crypto=require('node:crypto');
const config=require('../config');
const {hashPassword}=require('./auth');
const DIGITS=/^\d{6}$/;
const passwordValid=p=>typeof p==='string'&&p.length>=8&&p.length<=200;
function digest(id,purpose,code){
 return crypto.createHmac('sha256',config.jwtSecret).update(JSON.stringify([id,purpose,code])).digest('hex');
}
function checkCode(row,id,purpose,code,now=Date.now()){
 if(!row||row.consumed||row.attempts>=5||new Date(row.expires_at).getTime()<=now||typeof code!=='string'||!DIGITS.test(code))return false;
 const a=Buffer.from(row.code_hash,'hex'),b=Buffer.from(digest(id,purpose,code),'hex');
 return a.length===b.length&&crypto.timingSafeEqual(a,b);
}
const configured=()=>Boolean(process.env.RESEND_API_KEY&&process.env.RECOVERY_FROM_EMAIL);
async function sendEmail(to,subject,text){
 if(!configured())throw Error('Email delivery is not configured');
 const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:process.env.RECOVERY_FROM_EMAIL,to:[to],subject,text}),signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!response.ok)throw Error('Email provider rejected the request');
}
// Lock the account before issuing/redeeming a code. Persistent cooldown and per-hour caps.
async function issue(pool,id,purpose){
 const db=await pool.connect();let mail;
 try{
  await db.query('BEGIN');
  const u=(await db.query('SELECT id,email,email_verified_at FROM users WHERE id=$1 FOR UPDATE',[id])).rows[0];
  if(!u||(purpose==='reset'&&!u.email_verified_at)){await db.query('ROLLBACK');return;}
  const row=(await db.query('SELECT * FROM account_codes WHERE user_id=$1 AND purpose=$2',[id,purpose])).rows[0];
  const now=Date.now(), oldWindow=row&&now-new Date(row.window_start).getTime()<3600000;
  if(row&&(now-new Date(row.issued_at).getTime()<60000||(oldWindow&&row.send_count>=5))){await db.query('ROLLBACK');return;}
  const code=String(crypto.randomInt(0,1000000)).padStart(6,'0');
  await db.query(`INSERT INTO account_codes(user_id,purpose,code_hash,expires_at,issued_at,attempts,send_count,window_start,consumed)
    VALUES($1,$2,$3,$4,$5,0,$6,$7,false) ON CONFLICT(user_id,purpose) DO UPDATE SET code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at,issued_at=EXCLUDED.issued_at,attempts=0,send_count=EXCLUDED.send_count,window_start=EXCLUDED.window_start,consumed=false`,
   [id,purpose,digest(id,purpose,code),new Date(now+300000),new Date(now),oldWindow?row.send_count+1:1,oldWindow?row.window_start:new Date(now)]);
  await db.query('COMMIT');mail={to:u.email,code};
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e;}finally{db.release();}
 if(mail)await sendEmail(mail.to,purpose==='verify'?'Verify your FinPilot email':'Reset your FinPilot password',`Your FinPilot verification code is ${mail.code}. It expires in 5 minutes. Do not share it. If you did not request this code, ignore this email.`);
}
async function redeem(pool,id,purpose,code,password){
 const db=await pool.connect();let email;
 try{
  await db.query('BEGIN');
  const u=(await db.query('SELECT id,email,email_verified_at FROM users WHERE id=$1 FOR UPDATE',[id])).rows[0];
  const row=(await db.query('SELECT * FROM account_codes WHERE user_id=$1 AND purpose=$2 FOR UPDATE',[id,purpose])).rows[0];
  if(!u||!checkCode(row,id,purpose,code)||(purpose==='reset'&&!u.email_verified_at)){
   if(row&&!row.consumed)await db.query('UPDATE account_codes SET attempts=attempts+1 WHERE user_id=$1 AND purpose=$2 AND attempts<5',[id,purpose]);
   await db.query('COMMIT');return false;
  }
  if(purpose==='verify')await db.query('UPDATE users SET email_verified_at=NOW() WHERE id=$1',[id]);
  else{
   if(!passwordValid(password))throw Error('Invalid password');
   await db.query('UPDATE users SET password_hash=$1,session_version=session_version+1 WHERE id=$2',[hashPassword(password),id]);email=u.email;
  }
  await db.query('UPDATE account_codes SET consumed=true WHERE user_id=$1 AND '+(purpose==='reset'?'TRUE':'purpose=$2'),purpose==='reset'?[id]:[id,purpose]);
  await db.query('COMMIT');
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e;}finally{db.release();}
 if(email)void sendEmail(email,'FinPilot password changed','Your FinPilot password was reset. If this was not you, secure your email account and contact your administrator.').catch(()=>{});
 return true;
}
module.exports={configured,digest,checkCode,passwordValid,issue,redeem};
