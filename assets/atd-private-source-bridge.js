/* Local-only ATD source reader. No copied ATD book content in this file. */
(function(){
"use strict";
let sources=null;
const t=(a,b)=>state.lang==="ar"?b:a;
const style=document.createElement("style");
style.textContent=".private-atd{background:#f8fbff;border:1px solid #c9d8ec;border-radius:14px;padding:18px;margin:16px 0;color:#193754}.private-atd button{cursor:pointer;padding:9px 12px;background:#fff;border:1px solid #a8bfd9;border-radius:9px}.private-atd details{background:white;border:1px solid #dde7f1;border-radius:9px;margin:9px 0;padding:12px}.private-atd pre{font-family:inherit;white-space:pre-wrap;overflow-wrap:anywhere;max-height:480px;overflow:auto;line-height:1.7;direction:ltr;text-align:left}.private-atd .hint{font-size:13px;color:#5c687a}";
document.head.appendChild(style);
function node(tag,txt,cls){const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;}
function originalDocs(id){return (sources?.manifest||[]).filter(s=>s.competency_id===id&&s.verification==="verified_number"&&typeof sources.texts[s.filename]==="string");}
function appendDoc(container,s){const details=node("details");details.appendChild(node("summary",String(s.skill_id)+" — "+String(s.skill_title||s.filename)));details.appendChild(node("p",s.filename+" · SHA-256 "+String(s.sha256||""),"hint"));const pre=node("pre",sources.texts[s.filename]);details.appendChild(pre);container.appendChild(details);}
function paint(){
 const root=document.getElementById("body");if(!root||!["material","review"].includes(state.view))return;
 root.querySelector(".private-atd")?.remove();
 const mod=DATA.modules.find(m=>m.id===state.current);if(!mod)return;
 const panel=node("section",undefined,"private-atd");
 panel.appendChild(node("h2",t("Original book text · Private","النص الحرفي من الكتاب · خاص")));
 panel.appendChild(node("p",t("Load your private ATD source pack from your device. Text stays in this tab's memory and is never uploaded to the academy or GitHub.","حمّل ملف المصادر الخاص من جهازك. النص يبقى في ذاكرة هذه الصفحة ولا يُرفع إلى الأكاديمية أو GitHub."),"hint"));
 const button=node("button",t("Load private source pack (.json)","تحميل ملف المصادر الخاص (.json)"));
 const input=node("input");input.type="file";input.accept=".json,application/json";input.hidden=true;
 button.onclick=()=>input.click();
 input.onchange=async()=>{try{const f=input.files?.[0];if(!f)return;const p=JSON.parse(await f.text());if(p.format!=="atd-private-pack-v1"||!Array.isArray(p.manifest)||typeof p.texts!=="object"||!p.texts)throw Error("Invalid private source pack");sources=p;paint();}catch(err){alert(t("Source import failed: ","فشل استيراد المصدر: ")+err.message);}};
 panel.append(button,input);
 if(!sources){panel.appendChild(node("p",t("Select ATD_private_source_pack.json from the private package. The existing academy material remains available.","اختر ATD_private_source_pack.json من الحزمة الخاصة. يبقى المحتوى التعليمي المعتاد متاحاً."),"hint"));root.prepend(panel);return;}
 const docs=originalDocs(mod.id);
 if(state.view==="material"){
 panel.appendChild(node("p",t("Verified original skill texts: ","عدد نصوص المهارات المؤكدة: ")+docs.length));
 for(const item of docs)appendDoc(panel,item);
 if(!docs.length)panel.appendChild(node("p",t("No verified original book passage available for this competency.","لا يوجد نص حرفي مؤكّد متوفر لهذه القدرة."),"hint"));
 }else{
 const a=state.attempts[mod.id+":diagnostic"],b=state.attempts[mod.id+":mastery"];
 const missed=[...new Set([...(a?.missed||[]),...(b?.missed||[])])];
 const questions=[...getQs(mod,"diagnostic"),...getQs(mod,"mastery")];
 const targets=new Set(missed.map(id=>questions.find(q=>q.id===id)?.target).filter(Boolean).map(String));
 const matched=docs.filter(s=>targets.has(s.skill_id)||[...targets].some(id=>id.startsWith(s.skill_id+".")));
 panel.appendChild(node("p",t("Missed items: ","عدد الأخطاء: ")+missed.length+" · "+t("Exact skill matches: ","مطابقات المهارة الدقيقة: ")+matched.length));
 for(const item of matched)appendDoc(panel,item);
 if(missed.length&&!matched.length)panel.appendChild(node("p",t("No exact numbered skill match for these gaps; check Full Material. Unmatched passages are not guessed.","لا توجد مطابقة رقمية مؤكدة للفجوات؛ راجع Full Material. لا نخمّن ارتباط النصوص."),"hint"));
 if(!missed.length)panel.appendChild(node("p",t("Complete a diagnostic or mastery check for a targeted review.","أكمل اختبار التشخيص أو الإتقان لإنشاء مراجعة مستهدفة."),"hint"));
 }
 root.prepend(panel);
}
const previous=render;render=function(){const x=previous.apply(this,arguments);paint();return x;};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",paint);else paint();
window.ATDPrivateSourceBridge={isLoaded:()=>!!sources,clear:()=>{sources=null;paint();}};
})();