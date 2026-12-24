/* Browser-side prototype. No fetch, storage, external library or telemetry. */
const norm=x=>x.normalize('NFKC').replace(/[\u0591-\u05c7]/g,'').replace(/[׳״'"`]/g,'').replace(/[\u200e\u200f]/g,'').replace(/[‐‑–—]/g,' ').trim();
const rules={
 purpose:[/(מה (זה|המשמעות של)|מהם|מזה|למה .*נועד|מה מטרת)/,/(תשמש|תשלומי משפחה|תשלום למשפחה)/],
 parent_income:[/(הור[יה]|אבא|אמא|משפח)/,/(מרווי|מרבי|מכניס|הכנס|משכורת|עובד|עובדת|תלוש)/],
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
export function parseTyped(text,{mode,caseID,allowFacts=[]}={}){
 if(typeof text!=='string'||text.length>260||text.length<4) return unsup();
 const t=norm(text); if(pii.test(t))return unsup('omit_personal_details'); if(reject.test(t))return unsup();
 if(mode==='qa'){
  if (/(?:^| )(?:אני )?(?:נשוי|נשואה|התחתנתי|התחתנו)(?:[ ,.?]|$)/u.test(t) && /(זכו(?:ת|יו)|זכאי|זכאית|תשמש|תשלומי משפחה|מגיע|סיוע)/u.test(t)){
   const key=t.includes('לפני הגיוס')||t.includes('עוד לא התגייס')?'pre_draft':t.includes('בשירות חובה')?'mandatory':'unknown';
   const household=/(אין (?:לנו |לי )?ילד|בלי ילד)/u.test(t)?'no_child':/(יש לנו ילד|נולד לנו|נולדה לנו)/u.test(t)?'child':'unknown';
   return {ok:true,request:{mode:'marriage',service:key,household}};
  }
  const topics=Object.entries(rules).filter(([,list])=>fits(t,list)).map(([id])=>id);
  if(topics.length!==1)return unsup(topics.length>1?'clarify':'not_supported');
  return {ok:true, request:{mode:'qa',topic:topics[0]}};
 }
 if(mode==='role'&&typeof caseID==='string'){
  const ids=allowFacts.filter(f=>Object.hasOwn(factRules,f)&&factRules[f].test(t));
  if(ids.length!==1)return unsup(ids.length>1?'clarify':'not_supported');
  return {ok:true,request:{mode:'role',caseID,intent:ids[0]}};
 }
 return unsup();
}
