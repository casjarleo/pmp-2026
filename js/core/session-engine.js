import { rng, shuffle, newSeed } from "./random.js";
import { isCorrect, optionCount, isAnswered } from "./question-model.js";
const isUnreviewed=q=>["draft","validated"].includes(q?.quality?.status);
// v1.9.2: `pretestPool` limits which positions can be unscored pretest items (the full exam keeps the case-study scenarios whole and scored).
export function createSession({mode,questions,seed=newSeed(),feedback=true,timeLimitSec=null,sections=null,pretest=0,pretestPool=null,meta={}}){
 const eligible=Array.isArray(pretestPool)&&pretestPool.length?pretestPool:[...Array(questions.length).keys()];
 const rand=rng(seed^0x9e3779b9),n=questions.length,pre=new Set(shuffle(eligible,rand).slice(0,Math.min(pretest,eligible.length)));
 const unreviewedIncluded=questions.some(isUnreviewed),draftsIncluded=questions.some(q=>q?.quality?.status==="draft");
 return{v:3,mode,seed,feedback,meta:{...meta,unreviewedIncluded,draftsIncluded},createdAt:Date.now(),timeLimitSec,clockMs:0,elapsedMs:0,cur:0,sections:sections?.length?sections:[n],section:0,breaksTaken:0,onBreak:null,items:questions.map((q,i)=>({qid:q.id,pretest:pre.has(i),order:shuffle([...Array(optionCount(q)).keys()],rand),selected:null,touched:false,checked:false,correct:null,confidence:null,flagged:false,timeMs:0,changes:0}))};
}
export function normalizeSession(s){if(!s||!Array.isArray(s.items))return null;s.sections||=[s.items.length];s.section??=0;s.clockMs??=0;s.breaksTaken??=0;s.onBreak??=null;s.meta||={};s.meta.scenarios||=[];s.meta.unreviewedIncluded??=!!s.meta.draftsIncluded;s.meta.draftsIncluded??=false;s.items.forEach(it=>{it.pretest??=false;it.touched??=!!it.selected;});s.v=3;return s;}
export const sectionBounds=s=>[s.section?s.sections[s.section-1]:0,s.sections[s.section]];
export const canGo=(s,i)=>{const[a,b]=sectionBounds(s);return i>=a&&i<b;};export const isLastSection=s=>s.section>=s.sections.length-1;
export function nextSection(s){if(isLastSection(s))return false;s.section++;s.cur=s.sections[s.section-1];return true;}
export function select(session,displayIdx,multiple=false){const it=session.items[session.cur];if(it.checked&&session.feedback)return session;it.touched=true;const orig=it.order[displayIdx];if(multiple){const x=new Set(it.selected||[]);x.has(orig)?x.delete(orig):x.add(orig);it.selected=[...x];}else{if(it.selected&&it.selected[0]!==orig)it.changes++;it.selected=[orig];}return session;}
export function setResponse(session,value){const it=session.items[session.cur];if(it.checked&&session.feedback)return session;it.selected=value;it.touched=true;return session;}
export function check(session,q){const it=session.items[session.cur];if(!isAnswered(q,it.selected,it.touched))return null;it.checked=true;it.correct=isCorrect(q,it.selected);return it.correct;}
export function addTime(session,ms){if(ms<=0)return;session.elapsedMs+=ms;session.items[session.cur].timeMs+=ms;}
export function finalize(session,bankIndex){for(const it of session.items)if(isAnswered(bankIndex.get(it.qid),it.selected,it.touched)&&it.correct===null)it.correct=isCorrect(bankIndex.get(it.qid),it.selected);else if(!isAnswered(bankIndex.get(it.qid),it.selected,it.touched))it.correct=false;session.finishedAt=Date.now();return session;}
// v1.9.2 (RM-A): escenarios y secciones del examen completo. meta.scenarios = [{key, from, to, domain}] con posiciones [from, to) dentro de session.items.
export const hasCaseSection=s=>(s?.meta?.scenarios?.length||0)>0;
export function scenarioAt(s,i){const list=s?.meta?.scenarios||[],k=list.findIndex(x=>i>=x.from&&i<x.to);return k<0?null:{...list[k],number:k+1,total:list.length,question:i-list[k].from+1,size:list[k].to-list[k].from};}
// Tipo de una sección: con sección de casos, la 0 es «cases» y las demás «independent» (parte p de n); sin ella, todas son «independent».
export function sectionInfo(s,idx=s.section){const total=s.sections.length;if(hasCaseSection(s)&&total>1)return idx===0?{kind:"cases",part:0,parts:total-1}:{kind:"independent",part:idx,parts:total-1};return{kind:"independent",part:idx+1,parts:total};}
