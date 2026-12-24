// Local conversation controls. Nothing here is sent to the provider.
const tnorm=s=>s.normalize('NFKC').replace(/[\u0591-\u05c7׳״'"`\u200e\u200f]/g,'').replace(/[,،]+/g,' ').replace(/[?!.]+$/,'').replace(/ +/g,' ').trim();
const yes=/^(כן|כן בבקשה|כן בטח|בטח|נכון|אכן|יאללה|אוקי|אוקיי|בסדר|סבבה)$/;
const no=/^(לא|לא[, ]+תודה|לא כרגע|ממש לא)$/;
const meta=/^(?:רגע |אז )?(?:מי (?:זה|זאת|זו) (?:ה)?דמות|מי (?:ה)?דמות|מי (?:זה )?דני|מי אתה|מי את|מה התרחיש|על מי התרגול|עם מי מדברים|איז(?:ו|ה) דמות (?:זה|זו|יש|אתה|אתם))(?: כאן| בתרגול)?$/;
const start=/^(?:תעביר(?: אותי)? ל(?:דני|חייל המדומה)|בוא נדבר עם דני|אפשר לדבר עם דני|פתח(?: את)? (?:ה)?תרגול עם דני|תתחיל(?: את)? (?:ה)?תרגול עם דני)$/;
const child=/^(?:ו?מה (?:עם|לגבי)|ו?אם יש|ו?מה אם יש|ו?אם יש לי) (?:ה)?(?:ילד|תינוק)(?: בבית| קטן| אחד)?$/;
export function dialogueLocal(text,{mode,pending,guide,guideNext,caseItem}={}){
 const t=tnorm(text);
 if(mode==='qa'&&start.test(t))return {enter:'danny',next:null};
 if(meta.test(t)){
  if(mode==='role')return {text:caseItem?.opening??'זה מקרה בדיוני לתרגול.',next:null};
  return {text:'דני הוא חייל חובה בדיוני, נשוי ואבא לתינוק. הוא מתקשה לשלם שכירות ולדאוג לאוכל לתינוק. במצב חייל מדומה אפשר לדבר איתו ולתרגל איך לברר מה הוא צריך.',question:'לעבור לשיחה עם דני?',next:'offer_danny',choices:[['כן, לעבור לדני','כן'],['לא, להישאר כאן','לא']]};
 }
 if(mode==='qa'&&pending==='offer_danny'&&yes.test(t))return {enter:'danny',next:null};
 if(mode==='qa'&&pending==='offer_danny'&&no.test(t))return {text:'נשארים בשאלות ותשובות. אפשר לברר כאן גם את הכלל שרלוונטי למקרה של דני.',question:'מה לברר על תשלומי משפחה?',next:'qa_recovery'};
 if(mode==='qa'&&child.test(t))return {text:'לפי הפקודה, אם בת הזוג היא אם לילד שפרנסתו עליה, יש מסלול לתשלום מלא. עצם זה שיש ילד לא מספיק לקבוע שהמסלול חל.',question:'האם הפרנסה של הילד עליה?',refs:[{url:'https://www.idf.il/media/rlel3g1f/350210.pdf',title:'פקודת מטכ״ל 35.0210',section:'חוקת התשלומים, פרק ב, סעיף 1'}],seed:{guide:{mode:'guided',path:'spouse',stage:guide?.stage??'unknown',status:guide?.status??'unknown',children:'unknown',income:guide?.income??'unknown'},guideNext:'children'},choices:[['כן, הפרנסה עליה','כן'],['לא, הפרנסה לא עליה','לא']],next:null};
 if(mode==='qa'&&(yes.test(t)||no.test(t))&&guideNext==='status')return {text:'כדי לבחור את הסעיף הנכון צריך לדעת מה המצב שלה או שלו.',question:'עובד/ת, בשירות, בלימודים או לא עובד/ת?',choices:[['בת שירות','בת שירות לאומי'],['עובדת','בת הזוג עובדת'],['לומדת','בת הזוג סטודנטית'],['לא עובדת','בת הזוג לא עובדת']],next:null};
 if(mode==='qa'&&(yes.test(t)||no.test(t))&&guideNext==='path')return {text:'יש שני מסלולים שונים.',question:'לברר עבור בת או בן זוג, או עבור הורים?',choices:[['בת זוג','לבת הזוג'],['הורים','עבור ההורים']],next:null};
 if(mode==='qa'&&(yes.test(t)||no.test(t))&&!guideNext){
  if(pending==='qa_recovery')return {text:'אפשר להתחיל מנושא אחד.',question:'לברר על זכאות לבת זוג, זכאות להורים או על בקשה שכבר הוגשה?',choices:[['בת זוג','אני נשוי, למה אני זכאי?'],['הורים','אני חייל חובה, ההורים זכאים לתשמ״ש?'],['הגשת בקשה','איך מגישים בקשת תשמ״ש?']],next:'qa_recovery'};
  return {text:'אין לי כאן שאלה קודמת של כן או לא.',question:'מה תרצה לבדוק: זכאות, הגשת בקשה או תשלום?',next:'qa_recovery'};
 }
 return null;
}
