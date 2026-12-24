/* Browser-side prototype. No fetch, storage, external library or telemetry. */
const norm=x=>x.normalize('NFKC').replace(/[\u0591-\u05c7]/g,'').replace(/[׳״'"`]/g,'').replace(/[\u200e\u200f]/g,'').replace(/[‐‑–—]/g,' ').trim();
const rules={
 purpose:[/(מה (זה|המשמעות של)|מהם|מזה|למה .*נועד|מה מטרת)/,/(תשמש|תשלומי משפחה|תשלום למשפחה)/],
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
const pii=/(?:\d[ .-]?){7,}|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?:מספר זהות|תעודת זהות|מספר אישי|כתובת מגורים|שמי|קוראים לי)\s*[:\-]?\s*\S+/iu;
const unsup=(code='not_supported')=>({ok:false,code});
const fits=(text,list)=>list.every(rx=>rx.test(text));
const domain=/(תשמש|תשלומי משפחה|תשלום משפחתי|תמיכה משפחתית|סיוע (?:כלכלי )?למשפחה)/u;
const parent=/(הורים|הוריי|הורי[וה]|אמא|אבא|אם החייל|אב החייל)/u;
const partner=/(אשתי|בעלי|בת זוג|בן זוג|בני זוג|נשוי|נשואה|התחתנ|נולד|נולדה|לידה|היריון|הריון)/u;
const spouseService=/(בת שירות|בן שירות|שירות לאומי|שירות אזרחי|שירות צבאי בחובה|משרתת בחובה)/u;
const outOfDomain=/(מילואים|(?:שירות |משרת |משרתת )קבע|לפני (?:ה)?גיוס|טרם התגייס|עוד לא התגייס|מלשב)/u;
const scopedMore=[
 ['retroactive',/(רטרואקטיב|למפרע|בדיעבד|תשלום על חודשים קודמים|חודשים קודמים|על החודשים שעברו)/u],
 ['renewal',/(לחדש|חידוש|הארכ[הות]|פג תוקף|הסתיים האישור|האישור .*נגמר|מסתיי.*האישור|תוקף האישור|נחדש)/u],
 ['appeal',/(ערעור|לערער|ערר|השגה|נדחת|נדחו|דחו|דחייה|החלטה שלילית|עיון מחדש|סירבו)/u],
 ['report_change',/(השתנת|שינוי|עלתה|ירדה|הפסיק|התחיל|התגרש)/u,/(הכנס|תשמש|מקבל|קיים|אישרו|כבר|דווח|עברנו|עובד)/u],
 ['payment_query',/(תשלום|כסף|הפקדה|העברה|תשמש)/u,/(לא הגיע|לא נכנס|לא קיבל|לא התקבל|התעכב|איפה הכסף|עיכוב|חסר)/u],
 ['docs',/(מסמכ|אישור(?:ים|י )|טפס|תלוש|מה צריך להביא|מה להביא|מה מצרפים|איפה מעלים)/u],
 ['timing',/(כמה זמן|מתי יענו|מתי עונים|מתי תגיע תשובה|תוך כמה|מתי החלטה|זמן טיפול)/u],
 ['apply',/(למי פונים|ממי מבקשים|משקית תש|סגל התש|איך מגישים|איפה מגישים|איך להגיש|פתיחת בקשה|פותחים בקשה|לאן פונים|הגשת בקשה|איך מבקשים|להתחיל בקש|איך מקבלים|איך מקבל|איך מגיש|לפתוח בקשה)/u],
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
