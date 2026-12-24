import {parseTyped} from './questions-expanded.mjs';
import bank from './content.mjs';
const endpoint='https://tashmash-contest-api-dormant.vercel.app/api/ask';
const by=id=>document.getElementById(id);
let mode='qa',round=0;
const cases=Object.fromEntries(bank.cases.map(c=>[c.id,c]));
for(const c of bank.cases){const o=document.createElement('option');o.value=c.id;o.textContent=c.title;by('case').append(o);}
const current=()=>cases[by('case').value];
function reset(){round++;by('output').replaceChildren();by('output').hidden=true;by('status').textContent='';}
function resetMode(next){mode=next;reset();by('question').value='';by('case-wrap').hidden=mode!=='role';by('mode-qa').ariaPressed=mode==='qa';by('mode-role').ariaPressed=mode==='role';by('opening').textContent=current().opening;}
for(const m of ['qa','role'])by('mode-'+m).addEventListener('click',()=>resetMode(m));
by('case').addEventListener('change',()=>resetMode('role'));
by('example').addEventListener('click',()=>{reset();by('question').value=mode==='qa'?'אני נשוי, מה הזכויות שלי?':current().facts[0].ask;by('question').focus();});
async function go(){if(by('go').disabled)return;const text=by('question').value.trim(),c=current();reset();const version=round;
 const p=parseTyped(text,{mode,caseID:c.id,allowFacts:c.facts.map(f=>f.id)});
 if(!p.ok||p.request?.service==='pre_draft'||p.request?.topic==='pre_draft'){by('status').textContent=p.code==='omit_personal_details'?'בלי פרטים מזהים, בבקשה.':'התרגול כאן עוסק בתשלומי משפחה בשירות חובה. איזו שאלה על תשמ״ש תרצו לבדוק?';return;}
 by('go').disabled=true;by('status').textContent='בודק במקורות…';
 try{const r=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(p.request),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});const a=await r.json();if(round!==version)return;
 if(!a.ok){by('status').textContent=({not_configured:'Gemini עדיין לא זמין.',region_unavailable:'הניסוי זמין בישראל בלבד.',busy:'Gemini עמוס כרגע.'})[a.code]??'לא נמצאה תשובה שאפשר לאמת.';return;}
 const out=by('output');for(const text of a.answer.split('\n\n')){const par=document.createElement('p');par.textContent=text;out.append(par);}
 if(a.references?.length){const ul=document.createElement('ul');for(const ref of a.references){if(!Object.values(bank.sources).some(s=>s.url===ref.url))continue;const l=document.createElement('li'),link=document.createElement('a');link.href=ref.url;link.rel='noreferrer noopener';link.target='_blank';link.textContent=ref.title+', '+ref.section;l.append(link);ul.append(l);}out.append(ul);}
 if(a.capability==='reviewed_sources_only'){const hint=document.createElement('p');hint.textContent='תשובה מהמקורות ללא Gemini.';out.append(hint);}
 if(a.question){const q=document.createElement('p');q.textContent='שאלת המשך לתרגיל: '+a.question;out.append(q);}
 by('status').textContent='';out.hidden=false;
 }catch{if(round===version)by('status').textContent='אין כרגע חיבור ל-Gemini.';}finally{by('go').disabled=false;}
}
by('go').addEventListener('click',go);
by('question').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();void go();}});
