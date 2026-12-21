const router=require('express').Router();
const pool=require('../db');
const {requireAuth}=require('../middleware/auth');
router.use(requireAuth);
const read=async id=>(await pool.query('SELECT scenario, score FROM learning_progress WHERE user_id=$1 ORDER BY scenario',[id])).rows;
router.get('/',async(req,res)=>{res.json(await read(req.user.id));});
router.post('/',async(req,res)=>{const {scenario,score}=req.body||{};if(!Number.isInteger(scenario)||scenario<0||scenario>2||!Number.isInteger(score)||score<0||score>3)return res.status(400).json({error:'Invalid mission score'});await pool.query('INSERT INTO learning_progress(user_id,scenario,score) VALUES($1,$2,$3) ON CONFLICT(user_id,scenario) DO UPDATE SET score=GREATEST(learning_progress.score,EXCLUDED.score)',[req.user.id,scenario,score]);res.json(await read(req.user.id));});
router.delete('/',async(req,res)=>{await pool.query('DELETE FROM learning_progress WHERE user_id=$1',[req.user.id]);res.json([]);});
const {generateChallenge}=require('../chat/learning');
const {rateLimit}=require('../middleware/rateLimit');
const limit=rateLimit({max:15});
const mastery=async id=>(await pool.query('SELECT topic,attempts,correct FROM concept_mastery WHERE user_id=$1 ORDER BY topic',[id])).rows;
router.get('/mastery',async(req,res)=>res.json(await mastery(req.user.id)));
router.post('/challenge',limit,async(req,res)=>{
 const {kind,context}=req.body||{};
 if(!['round','quiz'].includes(kind)||JSON.stringify(context||{}).length>12000)return res.status(400).json({error:'Invalid challenge'});
 try{const v=await generateChallenge({context,mastery:await mastery(req.user.id)},kind);if(kind==='round')return res.json(v);
 const {rows}=await pool.query('INSERT INTO adaptive_questions(user_id,payload) VALUES($1,$2) RETURNING id',[req.user.id,JSON.stringify(v)]);res.json({id:rows[0].id,topic:v.topic,question:v.question,options:v.options});}catch{res.status(503).json({error:'AI challenge unavailable. Check Gemini quota and retry.'});}
});
router.post('/answer',limit,async(req,res)=>{
 const {id,choice}=req.body||{};if(!/^\d{1,18}$/.test(String(id))||!Number.isInteger(choice)||choice<0||choice>2)return res.status(400).json({error:'Invalid answer'});
 const c=await pool.connect();try{await c.query('BEGIN');const {rows}=await c.query('UPDATE adaptive_questions SET answered=true WHERE id=$1 AND user_id=$2 AND NOT answered RETURNING payload',[id,req.user.id]);if(!rows.length){await c.query('ROLLBACK');return res.status(409).json({error:'Question unavailable or already answered'});}const q=rows[0].payload;const correct=choice===q.correct;await c.query('INSERT INTO concept_mastery(user_id,topic,attempts,correct) VALUES($1,$2,1,$3) ON CONFLICT(user_id,topic) DO UPDATE SET attempts=concept_mastery.attempts+1,correct=concept_mastery.correct+EXCLUDED.correct',[req.user.id,q.topic,Number(correct)]);await c.query('COMMIT');res.json({correct,explanation:q.explanation,mastery:await mastery(req.user.id)});}catch{await c.query('ROLLBACK');res.status(500).json({error:'Could not save answer'});}finally{c.release();}
});
module.exports=router;
