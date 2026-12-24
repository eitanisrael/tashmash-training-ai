import {readChat,guideInput} from './guided-intake.mjs';
import bank from './content.mjs';
import danny from './danny-cases.mjs';
const endpoint='https://tashmash-contest-api-dormant.vercel.app/api/ask';
const $=id=>document.getElementById(id);
const allCases=[...danny.cases,...bank.cases];
const cases=Object.fromEntries(allCases.map(c=>[c.id,c]));
for(const c of allCases){const o=document.createElement('option');o.value=c.id;o.textContent=c.title;$('case').append(o);}
const safeURLs=new Set(Object.values(bank.sources).map(x=>x.url));
const memories=new Map();let active='qa';
const key=()=>active==='qa'?'qa':$('case').value;
const shell=()=>memories.get(key());
const choices=['אשתי בת שירות ואני חייל בחובה. זה משנה לתשמ״ש?','מה התקרה של תשלומי משפחה?','איך מגישים בקשת תשמ״ש?'];
function fresh(k){return {turns:[{text:k==='qa'?'אפשר לשאול על זכאות, מסמכים, סכומים או תשלום.':cases[k].opening}],context:{},pending:false};}
const add=(s,v)=>{s.turns.push(v);if(s.turns.length>25)s.turns.splice(1,s.turns.length-25);};
function bubble(row){
 const div=document.createElement('div');div.className='turn'+(row.mine?' mine':'')+(row.pending?' pending':'');
 div.setAttribute('aria-label',row.mine?'הודעה שלך':'תשובה');
 for(const text of row.text.split('\n\n')){const p=document.createElement('p');p.textContent=text;div.append(p);}
 const refs=(row.refs??[]).filter(r=>safeURLs.has(r.url)&&typeof r.title==='string'&&typeof r.section==='string');
 if(refs.length){const detail=document.createElement('details'), summary=document.createElement('summary'), list=document.createElement('ul');summary.textContent=refs.length===1?'מקור':'מקורות';detail.append(summary);for(const r of refs){const li=document.createElement('li'),a=document.createElement('a');a.href=r.url;a.target='_blank';a.rel='noreferrer noopener';a.textContent=r.title+', '+r.section;li.append(a);list.append(li);}detail.append(list);div.append(detail);}
 if(row.question){const p=document.createElement('p');p.textContent=row.question;div.append(p);}return div;
}
function paint(){const s=shell(),log=$('thread');log.replaceChildren(...s.turns.map(bubble));log.scrollTop=log.scrollHeight;$('go').disabled=s.pending;$('suggestions').replaceChildren();const last=s.turns.at(-1);const suggestions=s.turns.length===1?(active==='qa'?choices:cases[key()].facts.map(f=>f.ask)).map(t=>[t,t]):last.choices??[];for(const [label,t] of suggestions){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>{void send(t);});$('suggestions').append(b);} log.scrollTop=log.scrollHeight;requestAnimationFrame(()=>{log.scrollTop=log.scrollHeight;});}
function choose(m){active=m;const k=key();if(!memories.has(k))memories.set(k,fresh(k));$('case-wrap').hidden=m==='qa';$('mode-qa').ariaPressed=m==='qa';$('mode-role').ariaPressed=m==='role';$('question').value='';paint();}
for(const mode of ['qa','role'])$('mode-'+mode).addEventListener('click',()=>choose(mode));$('case').addEventListener('change',()=>choose('role'));
$('clear').addEventListener('click',()=>{memories.set(key(),fresh(key()));$('question').value='';paint();$('question').focus();});
const errors={not_configured:'חלון הניסוי של Gemini סגור כרגע.',region_unavailable:'הניסוי זמין בישראל בלבד.',busy:'הרבה שאלות נכנסו עכשיו. כדאי לנסות שוב בעוד דקה.'};
async function send(value){
 const text=value.trim(),s=shell(),k=key();if(!text||s.pending)return;
 $('question').value='';const guided=guideInput(text,{mode:active,guide:s.context.guide,next:s.context.guideNext});const parsed=guided?{ok:true,request:guided}:readChat(text,{mode:active,caseID:k,state:s.context});
 const isPrivate=parsed.code==='omit_personal_details';if(!isPrivate)add(s,{text,mine:true});
 if(!parsed.ok){add(s,{text:isPrivate?'בואו נמשיך בלי פרטים מזהים. ההודעה לא נשמרה בשיחה.':k==='qa'?'אין לי מקור לנושא הזה בתרגול. מה תרצו לברר לגבי בקשה, זכאות או תשלום של תשמ״ש?':k==='danny'?'לא בטוח שהבנתי. הכי דחוף לי שיהיה אוכל לילד מחר. רצית לשאול על זה, על שכר הדירה או על מי שכבר דיברתי איתו?':'אני לא בטוח למה התכוונת. רוצה לשאול על מה שסיפרתי או על מה שכבר עשיתי מול הת״ש?'});paint();return;}
 if(parsed.local){add(s,{text:parsed.local==='hello'?(k==='qa'?'היי. מה תרצו לברר על תשלומי משפחה?':'היי. תודה שעוזרים לי. מה כדאי לברר קודם?'):(k==='qa'?'בשמחה.':'תודה שעזרתם לי להבין מה לעשות.')});paint();return;}
 const waiting={text:k==='qa'?'בודק במקורות…':'רגע…',pending:true};add(s,waiting);s.pending=true;paint();
 let response;
 try{const r=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(parsed.request),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(16000)});response=await r.json();}catch{response={code:'connection'};}
 s.turns=s.turns.filter(x=>x!==waiting);s.pending=false;
 if(response.ok&&typeof response.answer==='string'){
  const baseOnly=['reviewed_sources_only','guided_public_source_only'].includes(response.capability);add(s,{text:response.answer+(baseOnly?'\n\nתשובה מהמקורות ללא Gemini.':''),refs:response.references,question:response.question,choices:response.choices});if(guided){s.context.guide=guided;s.context.guideNext=response.guideNext;s.context.topic=guided.path==='spouse'&&guided.status==='service'?'partner_service':null;}else if(parsed.request.mode!=='role_chat'&&parsed.request.mode!=='role'){delete s.context.guide;delete s.context.guideNext;}
  const priorTopic=parsed.request.topics?.[0]??(parsed.request.mode==='marriage'?'marriage':null);
  if(priorTopic)s.context.topic=priorTopic;
  if(response.replied?.length)s.context.recent=[...new Set([...response.replied,...(s.context.recent??[])])].slice(0,3);
 }else{add(s,{text:errors[response.code]??(response.code==='connection'?'אין כרגע חיבור. נסו שוב.':'לא הצלחתי לאמת תשובה לשאלה הזו. תוכלו לנסח אותה בדרך אחרת?')});}
 if(s===shell())paint();
}
$('go').addEventListener('click',()=>{void send($('question').value);});$('question').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();void send($('question').value);}});choose('qa');
