// Acceso normalizado y scoring por tipo. Aísla al motor del formato de almacenamiento.
import { loc } from "../config/i18n.js";
// v2.0.0-en: English only. Every bank text is read from .en (or a plain value).
export function text(q, field) { return { value: loc(q[field]) }; }
const exact=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export function parseCalculation(value){
  if(typeof value==="number")return Number.isFinite(value)?value:NaN;
  const raw=String(value??"").trim().replace(/\s/g,"");
  if(!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(raw))return NaN;
  if((raw.match(/[.,]/g)||[]).length>1)return NaN;
  return Number(raw.replace(",","."));
}
export function isCorrect(q,response){
  if(!isAnswered(q,response))return false;
  if(q.type==="single"||q.type==="case")return response[0]===q.answer[0];
  if(q.type==="multiple")return exact([...response].sort(),[...q.answer].sort());
  if(q.type==="matching"||q.type==="ordering")return exact(response,q.answer);
  if(q.type==="calculation"){const n=parseCalculation(response[0]),target=Number(q.answer[0]),tol=Number(q.tolerance??0);return Number.isFinite(n)&&Math.abs(n-target)<=tol;}
  if(q.type==="hotspot")return response[0]===q.answer[0];
  return false;
}
export function isAnswered(q,response,touched=true){
  if(!touched)return false;
  if(!Array.isArray(response)||!response.length)return false;
  if(q.type==="matching")return response.length===loc(q.match.left).length&&response.every(x=>Number.isInteger(x));
  if(q.type==="ordering")return response.length===loc(q.options).length;
  if(q.type==="calculation")return response[0]!==""&&Number.isFinite(parseCalculation(response[0]));
  return response.every(x=>x!==null&&x!==undefined&&x!=="");
}
export const optionCount=q=>(q.options?loc(q.options):q.match?loc(q.match.right):[]).length;
export function answerText(q){
 const opts=text(q,"options").value;
 if(q.type==="calculation")return `${q.answer[0]}${q.unit?" "+q.unit:""}`;
 if(q.type==="matching"){const L=loc(q.match.left),R=loc(q.match.right);return L.map((x,i)=>`${x} → ${R[q.answer[i]]}`).join(" | ");}
 if(q.type==="ordering")return q.answer.map(i=>opts[i]).join(" → ");
 if(q.type==="hotspot"){const p=q.visual.hotspots.find(x=>x.id===q.answer[0]);return p?loc(p.label):q.answer[0];}
 return q.answer.map(i=>opts[i]).join(" | ");
}
