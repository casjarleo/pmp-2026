import { h, bar, colorFor } from "../ui/dom.js";
import { t, loc } from "../config/i18n.js";
import { DOMAINS, TASKS, APPROACHES } from "../config/eco-config.js";
import { recommendations } from "../analytics/recommendation-engine.js";
// v1.8.66: Analytics is a section of History (no longer its own screen). Returns the nodes for that section.
export function analyticsSections(ctx){const a=ctx.analytics(),ready=ctx.readiness(),recs=recommendations(a,ready);return[
 h("div",{class:"sum-row"},metric(a.totalQ,t("answeredTotal"),"var(--blue)"),metric((a.accuracy??0)+"%",t("accuracy"),colorFor(a.accuracy??0,ctx.settings.passThreshold)),metric(a.avgSec+"s",t("avgTime"),a.paceOk?"var(--green)":"var(--orange)")),
 trend(a.trend,ctx.settings.passThreshold),
 domainCard(a.domains,ctx.settings.passThreshold),
 matrix(t("byApproachAnalytics"),a.approaches,APPROACHES,ctx.settings.passThreshold),
 tasks(a.tasks,ctx.settings.passThreshold),
 h("div",{class:"pattern-grid"},pattern("🔁",a.recurrent,t("recurrentErrors")),pattern("🎲",a.lowConfCorrect,t("lowConfidence")),pattern("🐢",a.slow,t("slowQuestions")),pattern("📅",a.due,t("dueNow")),pattern("🔄",a.changed,t("changedAnswers"))),
 h("h3",{class:"sec-title"},t("recommendationsTitle")),...recs.map(x=>h("div",{class:"rec rec-"+x.level},h("strong",{},x.title),h("p",{},x.text),x.action&&h("button",{class:"btn btn-gray",onclick:()=>ctx.launchRecommendation(x.action)},t("startRecommendation"))))
 ];}
function metric(n,label,color){return h("div",{class:"sum-card",style:{borderLeftColor:color}},h("div",{},h("div",{class:"sn",style:{color}},n),h("div",{class:"sl"},label)));}
function pattern(icon,n,label){return h("div",{class:"pattern"},h("span",{},icon),h("strong",{},n),h("small",{},label));}
// v1.8.67: Trend card: red/orange/green bars by pass threshold, the score above each bar, left-aligned, no axis (reference design).
function trend(xs,thr){if(!xs.length)return h("div",{class:"results-box muted"},t("noAnalytics"));return h("div",{class:"results-box chart-card"},h("h3",{class:"card-title card-title-muted",title:t("trendTip")},t("trendTitle")),h("div",{class:"trend-chart"},xs.map(x=>{const c=colorFor(x.pct,thr),tip=new Date(x.date).toLocaleDateString()+" · "+x.pct+"%"+(x.eligible?" · "+t("trendTip"):"");return h("div",{class:"trend-col",title:tip,"aria-label":tip,role:"img"},h("span",{},String(x.pct)),h("div",{class:"trend-bar",style:{height:Math.max(3,Math.round(x.pct*1.7))+"px",background:c}}));})));}
// Domain Performance (cumulative): icon + code + name, thick bar, "pct% (c/n)" right-aligned in the bar colour. All domains are listed.
function domainCard(rows,thr){return h("div",{class:"results-box chart-card"},h("h3",{class:"card-title"},t("domainPerfTitle")),...DOMAINS.map(d=>{const x=rows.find(y=>y.id===d.id)||{c:0,n:0,pct:null},has=x.n>0,pct=has?x.pct:0,col=has?colorFor(pct,thr):"var(--muted)",b=bar(pct,col);b.classList.add("bar-thick");return h("div",{class:"dp-row"},h("div",{class:"dp-label"},h("span",{"aria-hidden":"true"},d.icon)," ",`${d.code} ${loc(d.name)}`),b,h("div",{class:"dp-pct",style:{color:col}},has?`${pct}% (${x.c}/${x.n})`:t("noData")));}));}
function matrix(title,rows,defs,thr){return h("div",{class:"results-box"},h("h4",{},title),...rows.filter(x=>x.n).map(x=>{const d=defs.find(y=>y.id===x.id);return h("div",{class:"analytics-row"},h("span",{},loc(d.name)),bar(x.pct,colorFor(x.pct,thr)),h("strong",{},`${x.pct}% (${x.c}/${x.n})`));}));}
function tasks(rows,thr){const seen=rows.filter(x=>x.n).sort((a,b)=>(a.pct??101)-(b.pct??101));return h("div",{class:"results-box"},h("h4",{},t("taskPerformance")),seen.length?h("table",{},h("thead",{},h("tr",{},h("th",{},"ECO"),h("th",{},t("task")),h("th",{},t("accuracy")),h("th",{},t("questions")))),h("tbody",{},seen.map(x=>{const d=TASKS.find(y=>y.id===x.id);return h("tr",{},h("td",{},x.id),h("td",{},loc(d.name)),h("td",{style:{color:colorFor(x.pct,thr)}},x.pct+"%"),h("td",{},x.n));}))):h("p",{class:"muted"},t("noAnalytics")));}
