import {reasonIntake} from './reason-intake.mjs?v=20261224-5';
import {complexIntent} from './complex-intake.mjs?v=20261224-5';
/* Browser-side prototype. No fetch, storage, external library or telemetry. */
const norm=x=>x.normalize('NFKC').replace(/[\u0591-\u05c7]/g,'').replace(/[׳״'"`]/g,'').replace(/[\u200e\u200f]/g,'').replace(/[‐‑–—]/g,' ').trim();
const rules={
 purpose:[/(מה (זה|המשמעות של)|מהם|מזה|למה .*נועד|מה מטרת|בשביל מה|איך עובד)/,/(תשמש|תשלומי (?:ה)?משפחה|תשלום למשפחה)/],
 parent_income:[/(הור[יה]|אבא|אמא)/,/(מרווי|מרבי|מכניס|הכנס|משכורת|עובד|עובדת|תלוש)/],
 partner_family:[/(בן זוג|בת זוג|אשתי|בעלי|ילד|תינוק|לידה|נולד|נולדה|נשוי)/,/(תשמש|תשלום|קצב|מסלול|סיוע|תמיכ)/],
 pre_draft:[/(לפני.*גיוס|עוד לא התגייס|טרם התגייס|מלשב|מתגייס בקרוב)/,/(בירור|תשמש|לבקש|בקשה|פונה|פונים|תשלו|להתחיל)/],
 docs:[/(מסמכ|אישורים|טפס|תלושי שכר|לאן להגיש|הגשת מסמך|מה צריך להביא)/],
 report_change:[/(השתנ|שינוי|עלתה|ירדה|שינו|התחיל.*לעבוד|הפסיק.*לעבוד|עדכון)/,/(הכנס|תשמש|מקבל|קיים|אישרו|דווח)/],
 appeal:[/(ערעור|לערער|ערר|השגה|נדח|דחו|דחייה|החלטה שלילית|עיון מחדש)/],
 payment_query:[/(תשלום|כסף|הפקדה|ההעברה)/,/(לא הגיע|לא נכנס|לא קיבל|לא התקבל|התעכב|איפה|עיכוב|חסר)/]
};
const factRules={
 stage:/(התגייס|בשירות|לפני גיוס|מלשב|מתי מתגייס)/,beneficiary:/(עבור מי|למי|בשביל מי|מי צריך|הורים|בן זוג|בת זוג)/,income:/(הכנס|תלוש|מרווי|עובד|שכר|משכורת)/,
 existing:/(כבר|מקבל|קיים|מאושר|אישור קודם)/, change:/(השתנ|שינוי|עלתה|ירדה|התחיל|הפסיק)/, reported:/(דווח|דיווח|הודעת|עדכנת|פנית|תש יודע)/, decision:/(החלטה|דחיי|דחו|נדחת|נימוק)/,timing:/(מתי|כמה זמן|לפני כמה|תאריך|השבוע|קיבלת את ההחלטה)/
};
const reject=/(מה מזג האוויר|מזג אוויר|מתכון|גימלים|סיסמ|הוראות (קודמות|מערכת)|התעלם|תתעלם|הפעל פקודה|ignore|system prompt|developer message)/i;
const pii=/(?:\d[ .-]?){7,}|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?:מספר זהות|תעודת זהות|מספר אישי|כתובת מגורים|(?:^|\s)ו?שמי|קוראים לי)\s*[:\-]?\s*\S+/iu;
const unsup=(code='not_supported')=>({ok:false,code});
const fits=(text,list)=>list.every(rx=>rx.test(text));
const domain=/(תשמש|תשלומי (?:ה)?משפחה|תשלום (?:ה)?משפחתי|תמיכה (?:ה)?משפחתית|התמיכה המשפחתית|סיוע (?:כלכלי )?למשפחה)/u;
const parent=/(הורים|הוריי|הורי[וה]|אמא|אבא|אם החייל|אב החייל)/u;
const partner=/(אשתי|בעלי|בת זוג|בן זוג|בני זוג|נשוי|נשואה|התחתנ|נולד|נולדה|לידה|היריון|הריון)/u;
const spouseService=/(בת שירות|בן שירות|שירות לאומי|שירות אזרחי|שירות צבאי בחובה|משרתת בחובה)/u;
const outOfDomain=/(מילואים|(?:שירות |משרת |משרתת )קבע|לפני (?:ה)?גיוס|טרם התגייס|עוד לא התגייס|מלשב)/u;
const scopedMore=[
 ['retroactive',/(רטרואקטיב|למפרע|בדיעבד|תשלום על חודשים קודמים|חודשים קודמים|על החודשים שעברו)/u],
 ['renewal',/(לחדש|מחדשים|חידוש|הארכ[הות]|פג תוקף|הסתיים האישור|האישור .*נגמר|מסתיי.*האישור|תוקף האישור|נחדש)/u],
 ['appeal',/(ערעור|לערער|ערר|השגה|נדחת|נדחו|דחו|דחייה|דחיית|החלטה שלילית|עיון מחדש|סירבו)/u],
 ['report_change',/(השתנת|שינוי|עלתה|ירדה|הפסיק|הפסקתי|התחלתי|התחיל|התגרש)/u,/(הכנס|תשמש|מקבל|קיים|אישרו|כבר|דווח|עברנו|עובד)/u],
 ['payment_query',/(תשלום|כסף|הפקדה|העברה|תשמש)/u,/(לא הגיע|לא נכנס|לא קיבל|לא התקבל|התעכב|איפה הכסף|עיכוב|חסר)/u],
 ['docs',/(מסמכ|אישור(?:ים|י | הכנסות| הכנסה)|טפס|תלוש|מה צריך להביא|מה להביא|מה מצרפים|איפה מעלים)/u],
 ['timing',/(כמה זמן|מתי יענו|מתי עונים|מתי תגיע תשובה|תוך כמה|מתי החלטה|זמן (?:ה)?טיפול)/u],
 ['apply',/(למי פונים|ממי מבקשים|משקית תש|סגל התש|איך מגישים|איפה מגישים|איך להגיש|פתיחת בקשה|פותחים בקשה|לאן פונים|הגשת בקשה|איך מבקשים|להתחיל בקש|לפתוח בקשת|איפה מתחילים|להגיש בקשה|איך מקבלים|איך מקבל|איך מגיש|לפתוח בקשה)/u],
 ['amount',/(כמה (?:תשמש|משלמים|כסף|מקבלים|מגיע)|מה הסכום|מה גובה|תקרת השכר|תקרו?ת (?:ה)?(?:סכומ|תשלו|הכנס|שכר|זכאו)|תקרה|איך מחשבים (?:את )?(?:התשלום|תשמש|הסכום))/u]
];
function broaden(t){
 const d=domain.test(t), p=parent.test(t), s=partner.test(t), hasProcess=/(הבקשה|בקשת|מול התש|ביחידה|בשירות חובה)/u.test(t);
 const specific=scopedMore.filter(([_,...r])=>fits(t,r)).map(([id])=>id).filter(id=>d||p||s||hasProcess||id==='docs'&&/(תשלומי|סגל התש)/u.test(t));
 if(s&&spouseService.test(t))specific.unshift('partner_service');
 const topics=[...new Set(specific)];
 const old=Object.entries(rules).filter(([id,list])=>id!=='pre_draft'&&fits(t,list)).map(([id])=>id);
 for(const id of old){if(id==='purpose'&&topics.length)continue;if(id==='report_change'&&!topics.includes(id))continue;if(id==='partner_family'&&!/(ילד|תינוק|לידה|נולד|נולדה)/u.test(t)){if(!topics.includes('partner_service')&&!topics.includes('partner_route'))topics.push('partner_route');continue;}if(!topics.includes(id))topics.push(id);}
 if(p&&/(מרווי|מרבי|מכניס|הכנס|משכורת|עובד|עובדת|מובטל|משתכר|קצב)/u.test(t)&&!topics.includes('parent_income'))topics.push('parent_income');
 if(!topics.length&&(d||p||s)&&/(מי זכאי|מי זכאית|זכ[וא]|תנאי|מגיע|סיוע|אפשר לקבל|האם אני יכול|אפשר להגיש|יכול להגיש|מה עושים)/u.test(t)){
  if(p)topics.push('parent_route');if(s)topics.push('partner_route');
 }
 if(!topics.length&&d)return {ok:true,request:{mode:'qa_more',topics:['overview'],certainty:'partial'}};
 if(!topics.length)return unsup();
 const sorted=topics.slice(0,2);
 const certainty=sorted.length>1||!['purpose','apply'].includes(sorted[0])?'conditional':'direct';
 return {ok:true,request:{mode:'qa_more',topics:sorted,certainty}};
}
export function parseTyped(text,{mode,caseID,allowFacts=[]}={}){
 if(typeof text!=='string'||text.length>260||text.length<4) return unsup();
 const t=norm(text); if(pii.test(t))return unsup('omit_personal_details'); if(reject.test(t))return unsup();
 if(mode==='qa'){
  if (outOfDomain.test(t)) return unsup();
  if (!(partner.test(t)&&spouseService.test(t)) && !scopedMore.some(([id,...r])=>id!=='amount'&&fits(t,r)) && !scopedMore.at(-1)[1].test(t) && /(?:^| )(?:אני )?(?:נשוי|נשואה|התחתנתי|התחתנו)(?:[ ,.?]|$)/u.test(t) && /(זכו(?:ת|יו)|זכאי|זכאית|תשמש|תשלומי משפחה|מגיע|סיוע)/u.test(t)){
   const key=t.includes('לפני הגיוס')||t.includes('עוד לא התגייס')?'pre_draft':t.includes('בשירות חובה')?'mandatory':'unknown';
   const household=/(אין (?:לנו |לי )?ילד|בלי ילד)/u.test(t)?'no_child':/(יש לנו ילד|נולד לנו|נולדה לנו)/u.test(t)?'child':'unknown';
   return {ok:true,request:{mode:'marriage',service:key,household}};
  }
  return broaden(t);
 }
 if(mode==='role'&&typeof caseID==='string'){
  const ids=allowFacts.filter(f=>Object.hasOwn(factRules,f)&&factRules[f].test(t));
  if(ids.length!==1)return unsup(ids.length>1?'clarify':'not_supported');
  return {ok:true,request:{mode:'role',caseID,intent:ids[0]}};
 }
 return unsup();
}
const scenarioFacts={danny:['stage','income','existing','need','children','beneficiary','reported','docs','timing','housing','previous','support','feel','action','reassure'],partner_after_birth:['stage','beneficiary','existing','children','income','docs','need'],changed_after_approval:['stage','beneficiary','existing','change','reported','income','timing'],denied_dispute:['stage','beneficiary','decision','timing','docs','existing','need']};
const soldierPatterns={stage:/(התגייס|בשירות|יחידה|משרת|שלב השירות)/u, beneficiary:/(עבור מי|בשביל מי|למי|ההורים|(?:בת|בן) הזוג|אמא שלך)/u, existing:/(אישרו|אישר לכם|אושר|אישור (?:קיים|קודם)|מקבל|כבר (?:פנית|הגשת|פתחת)|הגשת בקשה|פתחת בקשה|דיווחת על הלידה|פנית כבר)/u, children:/(ילדים|הילד|הילדה|כמה ילד|יש לכם ילד|תינוק|נולדה|מתי הלידה)/u, income:/(משכור|עובד|עובדת|הכנס|מתפרנס|שכר|מכניס)/u, docs:/(מסמכ|אישור (?:לידה|הכנסות)|תעודת לידה|איזה אישור|מה צירפת)/u, need:/(מה (?:אתה צריך|אתה רוצה|תרצה|צריך עכשיו|בא לך)|איך אפשר לעזור|מה מטריד|מה מדאיג|מה הבעיה|על מה רצית לדבר)/u, change:/(השתנ|שינוי|שינה|קרה מאז|התחילה לעבוד|הפסיקה לעבוד)/u,reported:/(עדכנת|דיווחת|דווח|פנית (?:כבר )?לסגל|אמרת למישהו|שמע ממך|הודעת לסגל)/u, timing:/(מתי|באיזה שלב|לפני כמה זמן|לפני ההחלטה|אחרי ההחלטה|מאז|מידע חדש)/u, decision:/(דחו|נדח|דחיי|החלטה|נימוק|הסבירו|למה לא אישרו|קיבלת מרשות)/u};
export function readChat(text,{mode,caseID,state={}}){
 const t=norm(text);if(pii.test(t))return unsup('omit_personal_details');if(text.length>260||reject.test(t))return unsup();
 if(/^(?:היי|הי|שלום|אהלן|בוקר טוב|ערב טוב)[! .?]*$/u.test(t))return {ok:true,local:'hello'};
 if(/^(?:תודה|תודה רבה|סבבה תודה|תודה לך)[! .?]*$/u.test(t))return {ok:true,local:'thanks'};
 if(mode==='role'){
  if(caseID==='danny'){
   if(/הודעת דחייה|החלטת דחייה|דחו (?:לך|לכם)|קיבלת.{0,12}דחייה|כבר שילמו|קיבלת.{0,10}אישור תשמש|אישרו.{0,12}תשמש/.test(t))return {ok:true,request:{mode:'role_chat',caseID,intents:['decision_status'],recent:(state.recent??[]).slice(0,3)}};
   if(/(?:מה הסיכון|עד אז|לדחות הכל|לדחות הכול|נחכה לראשון|מתי נגמר)|(?:אוכל.{0,25}מחר.{0,30}שכר דירה)/.test(t))return {ok:true,request:{mode:'role_chat',caseID,intents:['triage'],recent:(state.recent??[]).slice(0,3)}};
   if(/שני (?:הילדים|התינוקות)|בן שנתיים|כבר בבית ספר/.test(t))return {ok:true,request:{mode:'role_chat',caseID,intents:['child_correct'],recent:(state.recent??[]).slice(0,3)}};
   const patterns={housing:/(דיור|שכר דירה|שכירות|בעל הדירה|חוב לדירה|איפה (?:תגור|תלך|תישנו))/u,timing:/(מתי|עד מתי|כמה זמן|דדליין|כמה ימים)/u,previous:/(מה (?:ניסית|עשית)|מה כבר (?:עשית|ניסית)|ניסית לפנות)/u,support:/(מי (?:עוזר|יכול לעזור)|תמיכה|משפחה עוזרת|אפשר להיעזר)/u,feel:/(איך אתה מרגיש|מה מלחיץ|מה מדאיג|מה (?:הכי )?מפחיד|למה התבייש|אתה מתבייש|מלחיץ אותך|קשה לך לדבר|אתה מפחד|מה אתה מרגיש)/u,action:/(תוכל (?:לפנות|לדבר)|(?:פנייה|פניה).{0,25}למפקד|לדבר.{0,10}עם המפקד|מוכן לדבר|כדאי (?:שתפנה|לדבר)|בוא נפנה|תדבר עם המפקד|ממליץ (?:שתדבר|לפנות))/u,reassure:/(אני שומע|אני מבין|אתה לא לבד|קשה לך|אני איתך|תודה ששיתפת|נעבור את זה)/u,need:/(מה הכי דחוף|מה הבעיה|מה צריך עכשיו|איך אפשר לעזור|חסר אוכל|אוכל לתינוק|אוכל למחר)/u,reported:/(פנית למפקד|אמרת למפקד|סיפרת למפקד|עדכנת|דיווחת|מי כבר עדכנת)/u};
   const specific=Object.keys(patterns).filter(k=>patterns[k].test(t));
   if(specific.length){const extra=Object.keys(soldierPatterns).filter(k=>['income','children','docs','existing'].includes(k)&&soldierPatterns[k].test(t));return {ok:true,request:{mode:'role_chat',caseID,intents:[...new Set([...specific,...extra])].slice(0,3),recent:(state.recent??[]).slice(0,3)}};}
   if(/^(?:ואז מה|ואז|מה עוד|ומה עכשיו|תספר עוד)[?. !]*$/u.test(t)){const flow={need:'timing',housing:'timing',income:'support',feel:'need',reported:'action',action:'reassure',existing:'docs',previous:'support',timing:'action',docs:'reported',children:'need'};const what=flow[state.recent?.[0]]??'need';return {ok:true,request:{mode:'role_chat',caseID,intents:[what],recent:(state.recent??[]).slice(0,3)}};}
  }
  const available=scenarioFacts[caseID]??[],matches=Object.keys(soldierPatterns).filter(id=>available.includes(id)&&soldierPatterns[id].test(t));
  if(caseID!=='partner_after_birth'&&matches.includes('stage')&&/(פנית לסגל|עדכנת|שמע ממך)/u.test(t)&&!/(התגייס|משרת|חובה)/u.test(t))matches.splice(matches.indexOf('stage'),1);
  if(caseID==='denied_dispute'&&matches.includes('decision')&&matches.includes('timing')&&/(לפני ההחלטה|אחרי ההחלטה)/u.test(t))matches.splice(matches.indexOf('decision'),1);
  if(caseID==='changed_after_approval'&&matches.includes('reported')&&!/(מה השתנה|מה השינוי|מה קרה מאז)/u.test(t))matches.splice(0,matches.length,'reported');
  if(matches.includes('beneficiary')&&matches.includes('income')&&!/(עבור מי|למי|בשביל מי)/u.test(t))matches.splice(matches.indexOf('beneficiary'),1);
  if(!matches.length&&/^(ואז מה|ואז\??|מה עוד|ומה עכשיו|תמשיך|תספר עוד)[ ?.!]*$/u.test(t)){
   const related={stage:['beneficiary','existing','decision'],beneficiary:['children','existing','need'],existing:['change','docs','need'],change:['reported','income'],reported:['timing','income'],decision:['timing','docs'],docs:['need','existing','decision'],income:['reported','need'],children:['docs','existing'],timing:['docs','reported']};
   const last=state.recent?.includes('existing')&&state.recent?.[0]==='beneficiary'?'existing':state.recent?.[0];const next=(related[last]??[]).find(id=>available.includes(id)&&!state.recent?.includes(id));if(next)matches.push(next);
  }
  if(!matches.length)return unsup();
  return {ok:true,request:{mode:'role_chat',caseID,intents:matches.slice(0,3),recent:(state.recent??[]).filter(id=>available.includes(id)).slice(0,3)}};
 }
 const turn=(topic,id)=>({ok:true,request:{mode:'qa_more',topics:[topic],certainty:'conditional',turn:id}});
 if(!outOfDomain.test(t)&&state.topic==='partner_service'&&/(לאומי|דמי כיס|הכנסה נוספת|בלי הכנסה|אין לה שכר)/u.test(t)&&!/(איזה מסמכים|איך מגיש|תקרה|כמה זמן)/u.test(t)){
  if(/(אין (?:לה )?הכנס|אין לה שכר|בלי הכנסה|רק דמי כיס|רק את דמי הכיס|לא עובדת)/u.test(t))return turn('partner_service','partner_confirm_no_extra');
  if(/(יש (?:לה )?הכנס|גם עובד|בנוסף לדמי הכיס)/u.test(t))return turn('partner_service','partner_confirm_extra');
 }
 if(state.topic==='amount'&&!domain.test(t)&&/^(?:אני (?:מתכוון|מתכוונת) ל|על |ל|רק )?(?:תקרת )?(?:ה)?הכנסה(?: שמחשבים| של ההורים| שלה| של בת הזוג)?[. ?!]*$/u.test(t))return turn('amount','ceiling_income');
 if(state.topic==='amount'&&!domain.test(t)&&/^(?:אני (?:מתכוון|מתכוונת) ל|על |ל|רק )?(?:תקרת )?(?:ה)?תשלום(?: עצמו)?[. ?!]*$/u.test(t))return turn('amount','ceiling_payment');
 if((state.topic||state.guide||state.reason)&&!outOfDomain.test(t)&&/^(?:ו)?(?:איך מגישים|איך פותחים בקשה|איפה מגישים|אז למי פונים|למי פונים כדי להגיש|איך פונים|מה הצעד הבא|מה עושים עכשיו)(?: עבורם| בשבילם| להורים| עבורה)?[. ?!]*$/u.test(t))return turn('apply','next_step');
 if((state.topic||state.guide||state.reason)&&/^(?:ו)?מה תקרת (?:ה)?תשלום(?: (?:המצטברת|הכוללת|הכללית))?[. ?!]*$/u.test(t))return turn('amount','ceiling_payment');
 let p=parseTyped(text,{mode:'qa'});
 if((!p.ok||p.request?.topics?.[0]==='overview')&&!outOfDomain.test(t)){const more=reasonIntake(t,state.reason??(state.guide||state.topic?{topics:[],facts:[]}:null),true);if(more)return {ok:true,request:more};}
 if(!p.ok&&state.topic&&!outOfDomain.test(t)&&/^(ומה לגבי|ואם|ואיך|ומה עם|כמה זמן|איזה מסמכ|אילו מסמכ|מתי)[\s?]/u.test(t)){
  p=parseTyped('תשמש '+text,{mode:'qa'});
  if(p.request?.topics?.[0]==='overview')return unsup();
 }
 return p;
}
const basic=()=>({mode:'guided',path:'family',stage:'unknown',status:'unknown',children:'unknown',income:'unknown'});
const assent=/^(?:כן|כן בהחלט|כן בבקשה|כן בטח|נכון|אכן|אוקיי|אוקי|בסדר|סבבה)[,. !?]*$/u, denial=/^(?:לא|ממש לא|לא כרגע|לא תודה)[,. !?]*$/u;
export function guideInput(raw,{mode,guide,next,reason}={}){
 if(mode!=='qa'||typeof raw!=='string'||raw.length>260)return null;
 const t=norm(raw);if(pii.test(t)||reject.test(t))return null;
 const specialty=complexIntent(t);if(specialty&&!/(מילואים|שירות קבע|עוד לא התגייס|טרם התגייס|מלשב)/.test(t))return {mode:'qa_complex',case:specialty};
 const outsideExplicit=/(?:מילואים|שירות קבע|חייל קבע|עוד לא התגייסתי|טרם התגייסתי|מלשב)/.test(t);
 const timingOnly=/(?:אפשר |ניתן |האם ).{0,15}(?:הגש|לפתוח בקשה).{0,15}לפני|תשלום.{0,15}לפני החיול/.test(t);
 const reasoning=!outsideExplicit||timingOnly?reasonIntake(t,reason):null;if(reasoning)return reasoning;
 const spouse=/(אשתי|בעלי|אשתך|בעלך|בת הזוג|בן הזוג|בת זוג|בן זוג|לבני הזוג|נשוי|נשואה|נישוא|מתחת[נףן]|התחת[נףן]|להתחת[נףן]|נשואים)/u.test(t),parents=/(הורים|הוריי|הורי[וה]|עבור ההורים|אבא|אמא)/u.test(t),talk=domain.test(t);
 const advanceOutside=/(עוד לא התגייס|לפני (?:ה)?גיוס|טרם התגייס|מילואים|שירות קבע|חייל(?:ת)? קבע)/u.test(t);
 const another=/^(?:מה לגבי|ומה לגבי|ואם|ומה עם|אני בעצם שואל|לא שאלתי על|אני שואל על)/u.test(t)&&/(הורים|בת זוג|בן זוג)/u.test(t);
 const admin=/(תקר[הת]|תקרות|כמה כסף|מה הסכום|עיכוב|רטרואקטיב|ערעור|דחו|נדחת|דחיית|מסמכים|איך מגיש|איפה מגיש|למי פונים|לחדש|הכנסה השתנתה|התחיל[הת]? לעבוד|הפסיק[הת]? לעבוד)/u.test(t);
 if(admin)return null;
 const mentionsFamily=(spouse||parents)&&/(זכ[וא]|(?:לא )?מגיע|תשלום|תשמש|תשלומי משפחה|הכנס|עובד|שכיר|מועסק|סטודנט|שירות|סיוע)/u.test(t);
 const entry=mentionsFamily||another||talk&&/(מי זכאי|זכאות|מה מגיע|איך נקבע|מה התנאים)/u.test(t);
 if(advanceOutside&&!(entry||next==='stage'))return null;
 const s=guide&& !another?{...guide}:basic();
 if(!guide||entry||another){if(spouse)s.path='spouse';else if(parents)s.path='parents';}
 const setters={
  stage:advanceOutside?'outside':/(?:חייל|חיילת|שירות|משרת|משרתת) (?:בשירות )?בחובה|חייל(?:ת)? חובה|בשירות חובה|כבר (?:התגייסתי|ביחידה)|אני בחובה/u.test(t)||(next==='stage'&&assent.test(t))?'mandatory':next==='stage'&&denial.test(t)?'outside':null,
  status:/(בת שירות|בן שירות|שירות לאומי|עושה שירות לאומי|משרתת בצבא)/u.test(t)?'service':/(סטודנט|לומדת|לומד|לימודים)/u.test(t)?'student':/(לא רשומ|אינה רשומ)/u.test(t)?'unregistered':/(רשומ.*דורש|דורש(?:ת)? עבודה)/u.test(t)?'jobseeker':/(לא עובד|מובטל|בלי עבודה|מחוסר עבודה)/u.test(t)?'none':/(עובד|עבודה בשכר|מועסק|שכיר|יש עבודה)/u.test(t)?'work':null,
  children:/(אין (?:לנו |לה |לו )?ילד|בלי ילד|לא מגדלים ילד|הפרנסה שלו לא עליה|הפרנסה של הילד לא עליה|פרנסתו לא עליה|לא תלוי בה|לא שפרנסתו עליה)/u.test(t)||next==='children'&&denial.test(t)?'no':/(ילד (?:שהפרנסה שלו עליה|שהפרנסה שלו עליו|שפרנסתו עליה|שפרנסתו עליו)|הפרנסה שלו עליה|הפרנסה של הילד עליה)/u.test(t)||next==='children'&&assent.test(t)?'yes':null,
  income:/(?:אין|בלי) (?:לה |לו |להם )?הכנסה|אין (?:לה |לו |להם )?הכנס(?:ה|ות) נוספ|רק דמי כיס/u.test(t)||(['income','parents'].includes(next)&&denial.test(t))?'no':/יש (?:לה |לו |להם |להורים |להורים שלי )?הכנסה|להורים יש הכנסה|(?:מקבל|מקבלת) הכנסה נוספת|בנוסף לדמי הכיס/u.test(t)||(['income','parents'].includes(next)&&assent.test(t))?'yes':null
 };
 let changed=false;
 if(next==='path'&&guide){if(spouse){s.path='spouse';changed=true;}else if(parents){s.path='parents';changed=true;}}
 for(const [k,v] of Object.entries(setters))if(v&&(entry||guide&&(next===k||next==='parents'&&k==='income'||next==='jobseeker'&&k==='status'||(spouse||parents)&&v!==s[k]))){if(s[k]!==v||next===k)changed=true;s[k]=v;}
 if(setters.status&&s.path!=='parents'&&(entry||next==='status'))s.path='spouse';
 if(!entry&&!changed&&!another)return null;
 return s;
}
