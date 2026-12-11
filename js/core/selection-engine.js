import { DOMAINS, APPROACHES, EXAM } from "../config/eco-config.js";
import { shuffle } from "./random.js";
export function apportion(n,weights){const total=weights.reduce((a,b)=>a+b,0)||1,raw=weights.map(w=>w/total*n),base=raw.map(Math.floor);let rest=n-base.reduce((a,b)=>a+b,0);raw.map((r,i)=>[r-base[i],i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).forEach(([,i])=>{if(rest>0){base[i]++;rest--;}});return base;}
export const UNREVIEWED_STATUS=new Set(["draft","validated"]);
export const isUnreviewed=q=>UNREVIEWED_STATUS.has(q?.quality?.status);
export function filterPool(bank,f={}){return bank.filter(q=>(!f.domain||f.domain==="all"||q.domain===f.domain)&&(!f.approach||f.approach==="all"||q.approach===f.approach)&&(!f.task||f.task==="all"||q.task===f.task)&&(f.includeDrafts===true||!isUnreviewed(q))&&q.quality.status!=="retired");}
// v1.10.4: freshness. A question is "seen" if it was answered or graded as a flashcard (same rule as the progress view).
// freshRank(stats) ranks unseen questions first (-1) and seen ones by the time they were last seen (oldest first);
// preferFresh keeps the random order inside each rank, so two sessions with the same history still differ.
export const isSeen=s=>!!s&&((s.attempts||0)>0||(s.flash||0)>0);
export const freshRank=stats=>q=>{const s=stats?.[q.id];return isSeen(s)?(s.last||0):-1;};
export function preferFresh(arr,rank){if(!rank)return arr;return arr.map((q,i)=>[rank(q),i,q]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);}
export function freshShare(questions,stats){const n=questions.length,fresh=questions.filter(q=>!isSeen(stats?.[q.id])).length;return{fresh,total:n,pct:n?Math.round(fresh/n*100):0};}
// v1.11.0 (G3): approach stratification. The ECO says about 40 % of the exam is predictive and the rest agile or hybrid; it does not split agile from hybrid, so the dashboard assumes an even split (30/30).
// Before this release the mock and the full exam were stratified by domain only: the approach mix was whatever the pool happened to hold (40 % only because the bank was built that way).
export const APPROACH_WEIGHTS = Object.freeze({ predictive: EXAM.approachTarget.predictive, agile: EXAM.approachTarget.agileHybrid / 2, hybrid: EXAM.approachTarget.agileHybrid / 2 });
// Picks `k` questions of ONE domain so that the final set (these plus `reserved`, the questions already fixed for the same domain by approach, e.g. case scenarios) follows APPROACH_WEIGHTS.
// If an approach runs short (a filtered pool, a small bank) the shortfall goes to the approaches that still have questions. Unseen questions come first inside each approach (rank).
export function pickByApproach(items, k, rand, rank = null, reserved = {}) {
  const groups = APPROACHES.map(a => preferFresh(shuffle(items.filter(q => q.approach === a.id), rand), rank)), w = APPROACHES.map(a => APPROACH_WEIGHTS[a.id]);
  const res = APPROACHES.map(a => reserved[a.id] || 0), total = k + res.reduce((x, y) => x + y, 0);
  let want = apportion(total, w).map((n, i) => Math.max(0, n - res[i]));
  if (want.reduce((x, y) => x + y, 0) !== k) want = apportion(k, w);
  let take = want.map((n, i) => Math.min(n, groups[i].length)), deficit = k - take.reduce((x, y) => x + y, 0);
  for (let guard = 0; deficit > 0 && guard < 10000; guard++) { let moved = false; const order = w.map((x, i) => i).sort((a, b) => w[b] - w[a] || a - b); for (const i of order) if (deficit > 0 && take[i] < groups[i].length) { take[i]++; deficit--; moved = true; } if (!moved) break; }
  return take.flatMap((n, i) => groups[i].slice(0, n));
}
export function selectStratified(pool,n,rand,rank=null){const byDom=DOMAINS.map(d=>pool.filter(q=>q.domain===d.id)),present=byDom.map(a=>a.length>0);let quota=apportion(Math.min(n,pool.length),DOMAINS.map((d,i)=>present[i]?d.weight:0));const picked=[];let deficit=0;quota=quota.map((k,i)=>{const take=Math.min(k,byDom[i].length);deficit+=k-take;return take;});while(deficit>0){let moved=false;for(let i=0;i<quota.length&&deficit>0;i++)if(quota[i]<byDom[i].length){quota[i]++;deficit--;moved=true;}if(!moved)break;}quota.forEach((k,i)=>picked.push(...pickByApproach(byDom[i],k,rand,rank)));return shuffle(picked,rand);}
