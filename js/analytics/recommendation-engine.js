import { TASKS, APPROACHES } from "../config/eco-config.js";
import { loc } from "../config/i18n.js";
import { PACE_SEC } from "../core/exam-plan.js";
const name=(arr,id)=>{const x=arr.find(y=>y.id===id);return x?loc(x.name):id;};
export function recommendations(a,ready){
 const r=[];
 if(!a.totalQ)return[{level:"info",title:"Build a baseline",text:"Complete practices of at least 30 questions across all domains. Strengths will not be inferred without evidence."}];
 a.tasks.filter(x=>x.n>=3&&x.pct<70).sort((x,y)=>x.pct-y.pct).slice(0,3).forEach(x=>r.push({level:"high",title:`${x.id} · ${name(TASKS,x.id)}`,text:`${x.pct}% accuracy across ${x.n} questions. Use targeted learning, then 10 questions for this task.`,action:{mode:"learn",task:x.id,count:10}}));
 const w=a.approaches.filter(x=>x.n>=5&&x.pct<70).sort((x,y)=>x.pct-y.pct)[0];if(w)r.push({level:"medium",title:name(APPROACHES,w.id),text:`This approach is at ${w.pct}% (${w.n} questions). Practice 20 questions with this filter.`,action:{mode:"practice",approach:w.id,count:20}});
 if(a.recurrent)r.push({level:"high",title:"Recurring errors",text:`${a.recurrent} questions have at least 2 attempts and under 50% accuracy. Prioritize Smart review.`,action:{mode:"review",count:20}});
 if(a.lowConfCorrect)r.push({level:"medium",title:"Low-confidence correct answers",text:`${a.lowConfCorrect} correct answers were marked “Guessed”. Treat them as unstable knowledge.`,action:{mode:"review",count:20}});
 if(a.avgSec>PACE_SEC)r.push({level:"medium",title:"Exam pace",text:`Average ${a.avgSec}s per question versus ${PACE_SEC}s target. Use a short mock.`,action:{mode:"mock"}});
 if(!ready.eligible)r.push({level:"info",title:"Readiness not measurable yet",text:"Only mocks or full exams with a complete bank and no draft questions count. Bank-limited attempts are excluded."});
 if(!r.length)r.push({level:"good",title:"Maintain consistency",text:"No material evidence-backed gap was found. Alternate mocks and spaced review."});return r.slice(0,6);
}
