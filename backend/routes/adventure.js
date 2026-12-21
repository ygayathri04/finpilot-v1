const router=require('express').Router(),pool=require('../db'), game=require('../chat/adventure');
const {requireAuth}=require('../middleware/auth'),{rateLimit}=require('../middleware/rateLimit');
router.use(requireAuth);
router.use(rateLimit({max:120}));
const mastery=async(db,id)=>(await db.query('SELECT topic AS concept,attempts,correct FROM concept_mastery WHERE user_id=$1 ORDER BY topic',[id])).rows;
router.get('/missions',(_req,res)=>res.json(game.missionList()));
router.get('/',async(req,res)=>{const r=await pool.query('SELECT state FROM adventure_sessions WHERE user_id=$1',[req.user.id]);res.json({state:game.publicState(r.rows[0]?.state),mastery:await mastery(pool,req.user.id)});});
router.post('/',async(req,res)=>{
 const id=req.user.id,b=req.body||{},db=await pool.connect();
 try{
 await db.query('BEGIN');await db.query('SELECT pg_advisory_xact_lock($1::bigint)',[id]);
 const r=await db.query('SELECT state FROM adventure_sessions WHERE user_id=$1',[id]);let s=r.rows[0]?.state;
 if(b.action==='start'){if(s&&b.previousSessionId!==s.sessionId)throw Error('Saved mission changed. Reload before starting a new one.');s=game.create(b.scenario);}
 else {
 if(!s||b.sessionId!==s.sessionId||b.step!==s.step||b.phase!==s.phase||b.quizIndex!==s.quizIndex)throw Error('Saved mission changed. Reload before continuing.');
 if(b.action==='choose')s=game.choose(s,b.choice);
 else if(b.action==='continue')s=game.advance(s,await mastery(db,id));
 else if(b.action==='answer'){s=game.answer(s,b.answer);const q=s.quizResults.at(-1);await db.query('INSERT INTO concept_mastery(user_id,topic,attempts,correct) VALUES($1,$2,1,$3) ON CONFLICT(user_id,topic) DO UPDATE SET attempts=concept_mastery.attempts+1,correct=concept_mastery.correct+EXCLUDED.correct',[id,q.concept,Number(q.correct)]);}
 else throw Error('Invalid action.');
 }
 await db.query('INSERT INTO adventure_sessions(user_id,state) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET state=EXCLUDED.state',[id,JSON.stringify(s)]);
 const progress=await mastery(db,id);await db.query('COMMIT');res.json({state:game.publicState(s),mastery:progress});
 }catch(e){await db.query('ROLLBACK');console.error('[adventure]',e.message);res.status(409).json({error:'Could not apply this action. Reload to check saved progress and retry.'});}finally{db.release();}
});
module.exports=router;
