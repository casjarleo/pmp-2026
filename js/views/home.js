import { h, colorFor } from "../ui/dom.js";
import { t, loc } from "../config/i18n.js";
import { DOMAINS, TASKS } from "../config/eco-config.js";

// v2.3.2-en: order set by Leonardo: Learning, Flashcards, Practice, Smart review, Short mock, Full exam.
const MODES = [["learn", "var(--blue)"], ["flash", "var(--pink)"], ["practice", "var(--teal)"],
               ["review", "var(--purple)"], ["mock", "var(--orange)"], ["full", "var(--red)"]];

export function renderHome(ctx) {
  const hist=ctx.repo.getHistory(), due=ctx.dueCount(), a=ctx.analytics();
  const best=hist.reduce((m,e)=>Math.max(m,e.pct),0);
  const modes=h("div",{class:"home-mode-actions"},MODES.map(([m,color])=>h("button",{
    type:"button",class:"home-mode-btn","data-mode":m,style:{background:color},onclick:()=>ctx.openSetup(m)
  },h("span",{},t("mode_"+m)),m==="review"&&due?h("small",{},`${due} ${t("dueNow")}`):null)));

  const measured=a.domains.filter(x=>x.n>0).sort((x,y)=>(x.pct??101)-(y.pct??101));
  const improve=measured.filter(x=>(x.pct??100)<ctx.settings.passThreshold);
  const taskWeak=a.tasks.filter(x=>x.n>0).sort((x,y)=>(x.pct??101)-(y.pct??101)).slice(0,3);
  // v1.8.66: each step reads "<icon> <verb> <icon> <target in blue> (<pct in colour>)". Red band = Study, orange band = Reinforce.
  const plan=[], thr=ctx.settings.passThreshold;
  improve.slice(0,3).forEach(x=>{const d=DOMAINS.find(y=>y.id===x.id), color=colorFor(x.pct,thr), low=color==="var(--red)";plan.push({
    icon:"📚",verb:low?("Study"):("Reinforce"),target:{icon:d.icon,name:loc(d.name)},pct:x.pct,color,
    detail:`${x.c}/${x.n}`,mode:"learn",filter:{domain:d.id}
  });});
  taskWeak.forEach(x=>{if(plan.length>=5)return;const task=TASKS.find(y=>y.id===x.id);plan.push({
    icon:"📝",verb:"Practice",target:{name:`${task.id} ${loc(task.name)}`},pct:x.pct,color:colorFor(x.pct,thr),
    detail:`${x.c}/${x.n}`,mode:"practice",filter:{domain:task.domain,task:task.id,count:10}
  });});
  if(due)plan.push({icon:"🧠",verb:"Clean up errors with Smart Review",detail:`${due} ${t("dueNow")}`,mode:"review",filter:{}});
  if(hist.length)plan.push({icon:"🎯",verb:"Validate improvement with a short mock",detail:"One exam section · 40 q / 60 min or 70 q / 90 min",mode:"mock",filter:{}});
  if(!plan.length)plan.push({icon:"🎯",verb:"Build a baseline with 20 questions",detail:"Priorities by domain and task will appear next",mode:"practice",filter:{count:20}});
  const step=(p,i)=>h("button",{type:"button",class:"home-plan-step",title:p.detail,onclick:()=>p.filter&&Object.keys(p.filter).length?ctx.start(p.mode,p.filter):ctx.openSetup(p.mode)},
    h("span",{class:"plan-number"},i+1),
    h("span",{class:"plan-text"},
      h("span",{class:"plan-emoji","aria-hidden":"true"},p.icon)," ",p.verb,
      p.target&&[" ",p.target.icon&&[h("span",{class:"plan-emoji","aria-hidden":"true"},p.target.icon)," "],h("strong",{class:"plan-target"},p.target.name)],
      p.pct!=null&&[" ",h("span",{class:"plan-pct",style:{color:p.color}},`(${p.pct}%)`)]));

  return [
    h("h2",{},t("summary")),
    h("div",{class:"sum-row"},
      metric("🏆",hist.length,t("attempts"),"var(--purple)"),
      metric("📊",best+"%",t("best"),best>=ctx.settings.passThreshold?"var(--green)":"var(--red)")),
    h("section",{class:"home-section"},h("h2",{},"📚 What to improve"),
      measured.length?h("div",{class:"home-improve-list"},...(improve.length?improve:measured.slice(0,1)).map(x=>{const d=DOMAINS.find(y=>y.id===x.id);return h("div",{class:"home-improve-item"},`${d.icon} ${loc(d.name)} `,h("strong",{style:{color:colorFor(x.pct,ctx.settings.passThreshold)}},`${x.pct}%`));})):h("p",{class:"muted"},"Complete one practice to generate a personal diagnosis.")),
    h("section",{class:"home-section"},h("h2",{},"🎯 Suggested plan"),
      h("div",{class:"home-plan"},...plan.slice(0,7).map(step))),
    h("section",{class:"home-modes-bottom"},h("h2",{},t("modesTitle")),modes)
  ];
}
function metric(icon,num,label,color){return h("div",{class:"sum-card",style:{borderLeftColor:color}},h("div",{class:"si","aria-hidden":"true"},icon),h("div",{},h("div",{class:"sn",style:{color}},num),h("div",{class:"sl"},label)));}
