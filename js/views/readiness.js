import { h, bar, colorFor } from "../ui/dom.js";
import { t, loc } from "../config/i18n.js";
import { DOMAINS, EXAM } from "../config/eco-config.js";
const mark=x=>x?"✅":"○";
export function renderReadiness(ctx){const r=ctx.readiness();return[
 h("h2",{},t("readinessTitle")),
 h("div",{class:"readiness-hero "+(r.ready?"ready":"not-ready")},h("div",{class:"ready-icon"},r.ready?"✅":"🎯"),h("div",{},h("h3",{},r.ready?t("readyYes"):t("readyNotYet")),h("p",{class:"muted"},t("readyDisclaimer")))),
 h("div",{class:"sum-row"},metric(r.eligible,t("eligibleAttempts"),"var(--blue)"),metric(r.excluded,t("excludedAttempts"),"var(--orange)"),metric(r.average+"%",t("recentAverage"),colorFor(r.average,r.cfg.minAverage))),
 stamina(ctx),
 h("div",{class:"results-box"},h("h3",{},t("criteria")),
   check(r.checks.enough,t("critEnough",{n:r.cfg.consecutiveMocks}),`${r.recent.length}/${r.cfg.consecutiveMocks}`),
   check(r.checks.each,t("critEach",{p:r.cfg.minEachMock}),r.scores.length?r.scores.join("% · ")+"%":"—"),
   check(r.checks.mean,t("critMean",{p:r.cfg.minAverage}),r.recent.length?r.average+"%":"—"),
   check(r.checks.domains,t("critDomains",{p:r.cfg.minDomain}),"")),
 h("div",{class:"results-box"},h("h3",{},t("domainReadiness")),...DOMAINS.map(d=>{const x=r.domains.find(y=>y.id===d.id);return h("div",{class:"ready-domain"},h("div",{},`${mark(x.ok)} ${d.icon} ${loc(d.name)}`),bar(x.pct??0,x.ok?"var(--green)":"var(--orange)"),h("strong",{},x.pct==null?"—":x.pct+"%"));})),
 !r.eligible&&h("div",{class:"warn-note"},t("noEligibleReason")),
 r.staleExcluded>0&&h("p",{class:"muted small"},t("staleExcludedNote",{n:r.staleExcluded})),
 h("p",{class:"muted small"},t("readinessFooter"))];}
// v2.2.0-en: stamina — full 180-question simulations under real conditions (recommended: EXAM.staminaFullExams).
function stamina(ctx){const n=ctx.repo.getHistory().filter(x=>x.mode==="full"&&!x.bankLimited).length,k=EXAM.staminaFullExams;
 return h("div",{class:"results-box stamina","data-section":"stamina"},h("h3",{},t("staminaTitle")),check(n>=k,t("staminaCrit",{k}),`${Math.min(n,k)}/${k}`),h("p",{class:"muted small"},t("staminaNote")));}
function metric(n,label,color){return h("div",{class:"sum-card",style:{borderLeftColor:color}},h("div",{},h("div",{class:"sn",style:{color}},n),h("div",{class:"sl"},label)));}
function check(ok,label,value){return h("div",{class:"criterion"},h("span",{class:ok?"ok":"muted"},mark(ok)),h("span",{},label),h("strong",{},value));}
