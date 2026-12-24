/** Every notification in both languages. The reader's language is chosen when it is shown. */
export interface Bilingual {
  titleEn: string;
  titleSw: string;
  bodyEn: string;
  bodySw: string;
}

const tzs = (amount: number) => `TZS ${amount.toLocaleString('en-US')}`;
const day = (date: Date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Dar_es_Salaam' });

export const templates = {
  newAssignment: (title: string, course: string, due: Date): Bilingual => ({
    titleEn: 'New work to do', titleSw: 'Kazi mpya',
    bodyEn: `"${title}" in ${course} is due on ${day(due)}.`, bodySw: `"${title}" ya ${course} inatakiwa kabla ya ${day(due)}.`,
  }),
  dueDateChanged: (title: string, course: string, due: Date): Bilingual => ({
    titleEn: 'New due date', titleSw: 'Tarehe mpya ya mwisho',
    bodyEn: `"${title}" in ${course} is now due on ${day(due)}.`, bodySw: `"${title}" ya ${course} sasa inatakiwa kabla ya ${day(due)}.`,
  }),
  recommendationReview: (student: string, course: string): Bilingual => ({
    titleEn: 'Recommendation to review', titleSw: 'Pendekezo la kuhakiki',
    bodyEn: `The AI engine drafted a study plan for ${student} in ${course}.`, bodySw: `Injini ya AI imeandaa mpango wa kujisomea wa ${student} katika ${course}.`,
  }),
  recommendationPublished: (course: string): Bilingual => ({
    titleEn: 'Your teacher approved a study plan', titleSw: 'Mwalimu ameidhinisha mpango wako wa kujisomea',
    bodyEn: `There are new activities for you in ${course}.`, bodySw: `Una shughuli mpya za ${course}.`,
  }),
  alertReview: (student: string, course: string): Bilingual => ({
    titleEn: 'Alert to review', titleSw: 'Tahadhari ya kuhakiki',
    bodyEn: `${student} may need help in ${course}. Review the alert before the parent receives it.`, bodySw: `${student} huenda anahitaji msaada katika ${course}. Hakiki tahadhari kabla ya kumfikia mzazi.`,
  }),
  awaitingMarking: (student: string, title: string): Bilingual => ({
    titleEn: 'Work to mark', titleSw: 'Kazi ya kusahihisha',
    bodyEn: `${student} submitted "${title}".`, bodySw: `${student} amewasilisha "${title}".`,
  }),
  workMarked: (title: string, score: number): Bilingual => ({
    titleEn: 'Your work was marked', titleSw: 'Kazi yako imesahihishwa',
    bodyEn: `You scored ${Math.round(score)}% in "${title}".`, bodySw: `Umepata ${Math.round(score)}% katika "${title}".`,
  }),
  academicAlert: (student: string, message: string, messageSw: string): Bilingual => ({
    titleEn: `About ${student}'s learning`, titleSw: `Kuhusu masomo ya ${student}`, bodyEn: message, bodySw: messageSw,
  }),
  newMessage: (sender: string, student: string): Bilingual => ({
    titleEn: `Message from ${sender}`, titleSw: `Ujumbe kutoka kwa ${sender}`,
    bodyEn: `About ${student}. Open Messages to read and answer.`, bodySw: `Kuhusu ${student}. Fungua Ujumbe usome na kujibu.`,
  }),
  feedback: (student: string, teacher: string, course: string): Bilingual => ({
    titleEn: 'New teacher feedback', titleSw: 'Maoni mapya ya mwalimu',
    bodyEn: `${teacher} wrote feedback for ${student} in ${course}.`, bodySw: `${teacher} ameandika maoni kwa ${student} katika ${course}.`,
  }),
  reportPublished: (student: string, term: string): Bilingual => ({
    titleEn: 'Academic report published', titleSw: 'Ripoti ya masomo imetolewa',
    bodyEn: `${student}'s report for ${term} is ready.`, bodySw: `Ripoti ya ${student} ya ${term} iko tayari.`,
  }),
  receipt: (receipt: string, amount: number, plan: string, expiry: Date, simulated: boolean): Bilingual => ({
    titleEn: 'Payment received, AI services are on', titleSw: 'Malipo yamepokelewa, huduma za AI zimewashwa',
    bodyEn: `${simulated ? '[Simulated payment] ' : ''}Receipt ${receipt}: ${tzs(amount)} for ${plan}. Active until ${day(expiry)}.`,
    bodySw: `${simulated ? '[Malipo ya majaribio] ' : ''}Risiti ${receipt}: ${tzs(amount)} kwa ${plan}. Hai hadi ${day(expiry)}.`,
  }),
  paymentFailed: (amount: number, plan: string): Bilingual => ({
    titleEn: 'Payment was not completed', titleSw: 'Malipo hayakukamilika',
    bodyEn: `We could not verify ${tzs(amount)} for ${plan}. AI services stay off. You can try again.`, bodySw: `Hatukuweza kuthibitisha ${tzs(amount)} kwa ${plan}. Huduma za AI bado zimezimwa. Unaweza kujaribu tena.`,
  }),
  paymentLate: (amount: number, reference: string): Bilingual => ({
    titleEn: 'A late payment has arrived', titleSw: 'Malipo yaliyochelewa yamefika',
    bodyEn: `${tzs(amount)} with reference ${reference} arrived after the request had ended, and your subscription did not need it. Contact EduAI support about a refund.`,
    bodySw: `${tzs(amount)} yenye kumbukumbu ${reference} yalifika baada ya ombi kuisha, na usajili wako haukuyahitaji. Wasiliana na EduAI kuhusu kurejeshewa pesa.`,
  }),
  subscriptionEnding: (plan: string, expiry: Date): Bilingual => ({
    titleEn: 'Subscription ends soon', titleSw: 'Usajili unakaribia kuisha',
    bodyEn: `${plan} ends on ${day(expiry)}. Renew afterwards to keep AI services.`, bodySw: `${plan} unaisha tarehe ${day(expiry)}. Huisha baada ya hapo ili kuendelea na huduma za AI.`,
  }),
  subscriptionExpired: (plan: string): Bilingual => ({
    titleEn: 'Subscription expired', titleSw: 'Usajili umeisha',
    bodyEn: `${plan} has ended and AI services are off. Renew to switch them on.`, bodySw: `${plan} umeisha na huduma za AI zimezimwa. Huisha ili kuziwasha.`,
  }),
  accountApproved: (school: string): Bilingual => ({
    titleEn: 'Welcome to EduAI Tanzania', titleSw: 'Karibu EduAI Tanzania',
    bodyEn: `${school} approved your teacher account.`, bodySw: `${school} imeidhinisha akaunti yako ya ualimu.`,
  }),
  teacherWaiting: (teacher: string): Bilingual => ({
    titleEn: 'Teacher waiting for approval', titleSw: 'Mwalimu anasubiri kuidhinishwa',
    bodyEn: `${teacher} registered with your school code.`, bodySw: `${teacher} amejisajili kwa msimbo wa shule yako.`,
  }),
  parentLinked: (parent: string): Bilingual => ({
    titleEn: 'A parent can now follow your progress', titleSw: 'Mzazi anaweza kufuatilia maendeleo yako',
    bodyEn: `${parent} linked to your account. If this is a mistake, tell your school office.`, bodySw: `${parent} ameunganishwa na akaunti yako. Kama ni makosa, iambie ofisi ya shule.`,
  }),
};
