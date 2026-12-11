import { DOMAINS, TASKS, APPROACHES } from "../config/eco-config.js";
import { PACE_SEC } from "../core/exam-plan.js";
const pct=(c,n)=>n?Math.round(c/n*100):null;
const bucket=(items,key,all)=>all.map(x=>{let c=0,n=0;items.forEach(e=>{c+=e[key]?.[x.id]?.c||0;n+=e[key]?.[x.id]?.n||0});return{id:x.id,c,n,pct:pct(c,n)};});
export function analyze(history,stats){
 const scored=history.filter(e=>e.total>0),totalQ=scored.reduce((a,e)=>a+e.total,0),correct=scored.reduce((a,e)=>a+e.correct,0),recent=scored.slice(-10);
 const q=Object.values(stats).filter(s=>s.attempts>0),qAttempts=q.reduce((a,s)=>a+s.attempts,0),qCorrect=q.reduce((a,s)=>a+s.correct,0),avgSec=qAttempts?Math.round(q.reduce((a,s)=>a+s.timeMs,0)/qAttempts/1000):0;
 return{attempts:history.length,totalQ,correct,accuracy:pct(correct,totalQ),trend:recent.map(e=>({date:e.date,pct:e.pct,mode:e.mode,eligible:["mock","full"].includes(e.mode)&&!e.bankLimited&&!e.draftsIncluded})),domains:bucket(scored,"byDomain",DOMAINS),tasks:bucket(scored,"byTask",TASKS),approaches:bucket(scored,"byApproach",APPROACHES),avgSec,paceOk:avgSec>0&&avgSec<=PACE_SEC,lowConfCorrect:q.reduce((a,s)=>a+(s.lowConfCorrect||0),0),due:q.filter(s=>(s.due||0)<=Date.now()).length,slow:q.filter(s=>s.attempts&&s.timeMs/s.attempts>PACE_SEC*1500).length,recurrent:q.filter(s=>s.attempts>=2&&s.correct/s.attempts<.5).length,changed:scored.reduce((a,e)=>a+(e.changed||0),0),questionAttempts:qAttempts,questionAccuracy:pct(qCorrect,qAttempts)};
}
