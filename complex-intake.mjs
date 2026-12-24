// This module emits a fixed case ID, never learner wording or personal details.
const partner=/(אשתי|בעלי|בת (?:ה)?זוג|בן (?:ה)?זוג|נשוי|נשואה)/, parents=/(הורים|הור[ייוה]|אמא|אבא)/, dep=/(ילד|תינוק).{0,35}(?:פרנסתו|הפרנסה|תלוי|מפרנסת)/, pay=/(תשמש|תשלומי משפחה|תשלום משפחתי|זכא|כסף)/;
const service=/(בת שירות|שירות לאומי)/, renewal=/(חידוש|חידש|לחדש|מחדשים|פג תוקף)/;
export function complexIntent(t){
 const rules=[
  ['refund',/(תשלום יתר|תשלומי יתר|שילמו יותר|קיזזו הכל|קיזזו הכול)/.test(t)&&/(תום לב|בטעות|קיזוז|מחצית)/.test(t)],
  ['public_benefits',/(חד.?פעמי|חד פעמית)/.test(t)&&/(קצבה|גמלה)/.test(t)&&/(קיזוז|תשמש|תשלומי משפחה|מענק)/.test(t)],
  ['raised_relative',/(סבא|סבתא|דודה|דוד שלי|קרוב משפחה)/.test(t)&&/(גדלתי|גרתי|עד הגיוס|בילדות)/.test(t)&&parents.test(t)],
  ['divorced_father',/(פסק דין|מזונות)/.test(t)&&/(ילד|גרוש|לא נשוי)/.test(t)],
  ['parent_shares',partner.test(t)&&parents.test(t)&&/(בנפרד|נפרדו|גרושים)/.test(t)&&/(זכא|חלק|תקרה|מחלק)/.test(t)],
  ['partner_and_parents',partner.test(t)&&parents.test(t)&&/(שניהם|שני (?:סכומים|מסלולים)|יחד|זכא|אשתי מקבלת)/.test(t)],
  ['retro_limit',/(רטרואקטיב|למפרע|בדיעבד|מתחילת השירות|מיום הגיוס)/.test(t)&&/(בקשה|הגשתי|חודשים|לפני)/.test(t)],
  ['report_before_renewal',renewal.test(t)&&/(שינוי|השתנ|התחיל|הפסיק|השתכר)/.test(t)&&/(לדווח|דווח|עדכון|לחכות|לחידוש)/.test(t)],
  ['renew_child',renewal.test(t)&&(partner.test(t)||/נולד|הלידה/.test(t))&&dep.test(t)],
  ['delay_decision_or_payment',/(הפקדה|כסף|תשלום|תשמש)/.test(t)&&/(אין (?:לנו |עדיין )?אישור|לא הגיעה החלטה|עדיין פתוחה|60 ימי|חודשיים|עיכוב בהחלטה)/.test(t)&&/(עברו|מתי|מתעכב|עיכוב|עדיין|לא קיבל|60 ימי)/.test(t)],
  ['child_allowance',/קצבת ילדים/.test(t)&&/(הכנסה|משכורת|עובד|שכר|מחשבים)/.test(t)],
  ['study_threshold',(partner.test(t)||/נישוא/.test(t))&&/(סטודנט|לומדת|לימוד)/.test(t)&&/(?:16|30|18|28) שעות/.test(t)],
  ['service_and_child',partner.test(t)&&service.test(t)&&dep.test(t)&&!/(אין לה ילד|פרנסתו לא עליה|לא תלוי)/.test(t)],
  ['work_no_dependency',(partner.test(t)||/(?:והיא|היא|לה ילד)/.test(t))&&/(עובדת|שכירה|עובד|שכיר)/.test(t)&&/(אין לה ילד שפרנסתו|הפרנסה שלו לא עליה|לא תלוי בה|אין (?:לו|לה) ילד שפרנסתו|לא שפרנסתו עליה)/.test(t)],
  ['verified_amount',/(תקר[הת]|תקרות|השכר הבסיסי|הכנסה)/.test(t)&&/(שקל|שח|מספר עדכני|סכום מסוים)/.test(t)&&/(סכום|עדכנ|בטוח|תקר[הת])/.test(t)],
  ['no_personal_decision',(partner.test(t)||/(?:אם השירות|השירות מוכר)/.test(t))&&/(להתחייב|לאשר לי|בטוח זכאי|אישור אישי)/.test(t)&&/(תשמש|זכאות|מגיע|סכום)/.test(t)]
 ];
 return rules.find(([,v])=>v)?.[0]??null;
}
