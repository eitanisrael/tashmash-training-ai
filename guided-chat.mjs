import {dialogueLocal} from './dialog-local.mjs?v=20261224-5';
import {readChat,guideInput} from './guided-intake.mjs?v=20261224-5';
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
 if(refs.length){const detail=document.createElement('details'), summary=document.createElement('summary'), list=document.createElement('ul');summary.textContent=refs.length===1?'מקור':'מקורות';detail.append(summary);for(const r of refs){const li=document.createElement('li'),a=document.createElement('a');a.href=r.url;a.target='_blank';a.rel='noreferrer noopener';a.textContent=r.title+', '+r.section;li.append(a);if(typeof r.anchor==='string'&&r.anchor.length<=420){const quote=document.createElement('blockquote');quote.textContent=r.anchor;li.append(quote);}list.append(li);}detail.append(list);div.append(detail);}
 if(row.question){const p=document.createElement('p');p.textContent=row.question;div.append(p);}return div;
}
function paint(){const s=shell(),log=$('thread');log.replaceChildren(...s.turns.map(bubble));log.scrollTop=log.scrollHeight;$('go').disabled=s.pending;$('suggestions').replaceChildren();const last=s.turns.at(-1);const suggestions=s.turns.length===1?(active==='qa'?choices:cases[key()].facts.map(f=>f.ask)).map(t=>[t,t]):last.choices??[];for(const [label,t] of suggestions){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',()=>{void send(t);});$('suggestions').append(b);} log.scrollTop=log.scrollHeight;requestAnimationFrame(()=>{log.scrollTop=log.scrollHeight;});}
function choose(m){active=m;const k=key();if(!memories.has(k))memories.set(k,fresh(k));$('case-wrap').hidden=m==='qa';$('mode-qa').ariaPressed=m==='qa';$('mode-role').ariaPressed=m==='role';$('question').value='';paint();}
for(const mode of ['qa','role'])$('mode-'+mode).addEventListener('click',()=>choose(mode));$('case').addEventListener('change',()=>choose('role'));
$('clear').addEventListener('click',()=>{memories.set(key(),fresh(key()));$('question').value='';paint();$('question').focus();});
const errors={not_configured:'חלון הניסוי של Gemini סגור כרגע.',region_unavailable:'הניסוי זמין בישראל בלבד.',busy:'הרבה שאלות נכנסו עכשיו. כדאי לנסות שוב בעוד דקה.'};
async function send(value){
 const text=value.trim(),s=shell(),k=key();if(!text||s.pending)return;
 const retry=/^(?:נסה שוב|נסו שוב|שוב|אפשר שוב)[.?! ]*$/.test(text)&&s.context.retryTurn;
 const meaning=retry?s.context.retryTurn:text.replace(/^(?:לא[, ]+)?(?:רגע[, ]+)?(?:בעצם[, ]*|אני בעצם שואל(?:ת)? על[: ,]+|התכוונתי (?:לזה|לשאול)[: ,]+|התכוונתי[: ,]+|תיקון[: ,]+)\s*/, '');
 $('question').value='';const guided=guideInput(meaning,{mode:active,guide:s.context.guide,next:s.context.guideNext,reason:s.context.reason??(s.context.guide?{topics:[s.context.guide.path==='parents'?'parents':'family'],facts:[]}:null)});const parsed=guided?{ok:true,request:guided}:readChat(meaning,{mode:active,caseID:k,state:s.context});
 const isPrivate=parsed.code==='omit_personal_details';if(!isPrivate)add(s,{text,mine:true});
 const local=isPrivate?null:dialogueLocal(meaning,{mode:active,pending:s.context.localNext,guide:s.context.guide,guideNext:s.context.guideNext,caseItem:cases[k]});
 if(local){s.context.localNext=local.next;if(local.seed)Object.assign(s.context,local.seed,{continuePrompt:{question:local.question,choices:local.choices}});if(local.enter){add(s,{text:'ממשיכים לשיחה עם דני במצב חייל מדומה.'});$('case').value=local.enter;choose('role');return;}add(s,local);paint();return;}
 if(parsed.ok)s.context.localNext=null;
 if(!parsed.ok){if(!isPrivate&&k==='qa'&&!s.context.guideNext)s.context.localNext='qa_recovery';add(s,{text:isPrivate?'אפשר להמשיך בלי פרטים מזהים. ההודעה לא נשמרה בשיחה.':k==='qa'?s.context.guideNext?'אין לי תשובה לנושא הזה. אפשר להמשיך בבירור שהתחלנו.':(/צבא|צבאי|חייל|יחידה|מפקד|בסיס|שירות|תשמש/.test(meaning)?'אני מכיר את כללי תשלומי המשפחה, לא כל נושא בצבא. אם זה קשור לבקשת תשמ״ש שלך, מה בדיוק תרצה לבדוק?':'אני כאן בעיקר לשאלות על תשמ״ש. אם תרצה, אפשר להתחיל מהזכאות שלך או מאיך שמגישים בקשה.'):k==='danny'?'לא בטוח שהבנתי. הכי דחוף לי שיהיה אוכל לילד מחר. רצית לשאול על זה, על שכר הדירה או על מי שכבר דיברתי איתו?' :'אני לא בטוח למה התכוונת. רוצה לשאול על מה שסיפרתי או על מה שכבר עשיתי מול הת״ש?',...(k==='qa'&&!isPrivate&&s.context.guideNext?s.context.continuePrompt??{}:{})});paint();return;}
 if(parsed.local){add(s,{text:parsed.local==='hello'?(k==='qa'?'היי. מה תרצה לברר על תשלומי משפחה?':'היי. תודה שעוזרים לי. מה כדאי לברר קודם?'):(k==='qa'?'בשמחה.':'תודה שעזרתם לי להבין מה לעשות.')});paint();return;}
 const waiting={text:k==='qa'?'בודק במקורות…':'רגע…',pending:true};add(s,waiting);s.pending=true;paint();
 let response;
 try{const r=await fetch(endpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(parsed.request),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(18500)});response=await r.json();}catch{response={code:'connection'};}
 s.turns=s.turns.filter(x=>x!==waiting);s.pending=false;
 if(response.ok&&typeof response.answer==='string'){delete s.context.retryTurn;if(parsed.request.mode==='source_reason')s.context.reason=parsed.request;
  const baseOnly=['reviewed_sources_only','guided_public_source_only','reason_source_only'].includes(response.capability);add(s,{text:response.answer+(baseOnly?'\n\nתשובה מהמקורות ללא Gemini.':''),refs:response.references,question:response.question,choices:response.choices});if(guided?.mode==='guided'){s.context.guide=guided;s.context.guideNext=response.guideNext;s.context.continuePrompt=response.question?{question:response.question,choices:response.choices}:null;s.context.topic=guided.path==='spouse'&&guided.status==='service'?'partner_service':null;}else if(parsed.request.mode!=='role_chat'&&parsed.request.mode!=='role'){delete s.context.guide;delete s.context.guideNext;delete s.context.continuePrompt;}
  const priorTopic=parsed.request.topics?.[0]??(parsed.request.mode==='marriage'?'marriage':null);
  if(priorTopic)s.context.topic=priorTopic;
  if(response.replied?.length)s.context.recent=[...new Set([...response.replied,...(s.context.recent??[])])].slice(0,3);
 }else{
 const transient=['connection','busy','provider_unreachable','provider_error','invalid_output'].includes(response.code);
 if(transient)s.context.retryTurn=meaning;
 add(s,{text:errors[response.code]??(response.code==='connection'?'לא הצלחתי לקבל תשובה כרגע. השיחה נשמרה, ואפשר לנסות שוב או להמשיך מהמקום שעצרנו.':'לא הצלחתי לאמת תשובה לשאלה הזו. אפשר להמשיך בבירור הקודם או לנסח אותה אחרת.'),...(k==='qa'&&s.context.guideNext?s.context.continuePrompt??{}:{}),...(transient?{choices:[['נסה שוב','נסה שוב'],...(s.context.continuePrompt?.choices??[])]}:{})});}

 if(s===shell())paint();
}
$('go').addEventListener('click',()=>{void send($('question').value);});$('question').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();void send($('question').value);}});choose('qa');
