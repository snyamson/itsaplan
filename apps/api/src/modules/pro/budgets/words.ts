import type { Locale } from '@repo/mailer';
import type { BudgetPeriod } from './period';

export interface BudgetWords {
  // {name} and {percent}.
  subject: string;
  // {name}, {spent}, {limit} and {period}.
  spent: string;
  stops: string;
  eachPerson: string;
  periods: Record<BudgetPeriod, string>;
}

export const BUDGET_WORDS: Record<Locale, BudgetWords> = {
  en: {
    subject: 'AI budget at {percent}%: {name}',
    spent: '{name} has spent {spent} of its {limit} budget for this {period}.',
    stops: 'Once the budget is spent, the agents it covers start no new runs.',
    eachPerson: 'One person',
    periods: { day: 'day', week: 'week', month: 'month' },
  },
  de: {
    subject: 'KI-Budget bei {percent} %: {name}',
    spent: 'Verbrauch von {name}: {spent} von {limit} (Zeitraum: {period}).',
    stops: 'Ist das Budget aufgebraucht, starten die betroffenen Agenten keine neuen Läufe.',
    eachPerson: 'Eine Person',
    periods: { day: 'Tag', week: 'Woche', month: 'Monat' },
  },
  uk: {
    subject: 'Бюджет ШІ на {percent}%: {name}',
    spent: '{name}: витрачено {spent} з бюджету {limit} (період: {period}).',
    stops: 'Коли бюджет вичерпано, агенти, яких він стосується, не починають нових запусків.',
    eachPerson: 'Одна людина',
    periods: { day: 'день', week: 'тиждень', month: 'місяць' },
  },
  ru: {
    subject: 'Бюджет ИИ на {percent}%: {name}',
    spent: '{name}: потрачено {spent} из бюджета {limit} (период: {period}).',
    stops:
      'Когда бюджет израсходован, агенты, на которых он распространяется, не начинают новых запусков.',
    eachPerson: 'Один человек',
    periods: { day: 'день', week: 'неделя', month: 'месяц' },
  },
  'zh-CN': {
    subject: 'AI 预算已用 {percent}%：{name}',
    spent: '{name}本{period}已使用 {spent}，预算为 {limit}。',
    stops: '预算用完后，其涵盖的智能体将不再开始新的运行。',
    eachPerson: '某位成员',
    periods: { day: '日', week: '周', month: '月' },
  },
  'zh-TW': {
    subject: 'AI 預算已用 {percent}%：{name}',
    spent: '{name}本{period}已使用 {spent}，預算為 {limit}。',
    stops: '預算用完後，其涵蓋的代理程式將不再開始新的執行。',
    eachPerson: '某位成員',
    periods: { day: '日', week: '週', month: '月' },
  },
  ar: {
    subject: 'ميزانية الذكاء الاصطناعي عند {percent}%: {name}',
    spent: '{name}: تم إنفاق {spent} من ميزانية {limit} (الفترة: {period}).',
    stops: 'عند نفاد الميزانية، لا يبدأ الوكلاء المشمولون بها أي عمليات تشغيل جديدة.',
    eachPerson: 'أحد الأشخاص',
    periods: { day: 'يوم', week: 'أسبوع', month: 'شهر' },
  },
  fa: {
    subject: 'بودجه هوش مصنوعی به {percent}% رسید: {name}',
    spent: '{name}: {spent} از بودجه {limit} هزینه شده است (دوره: {period}).',
    stops: 'پس از تمام شدن بودجه، عامل‌های زیر پوشش آن اجرای تازه‌ای آغاز نمی‌کنند.',
    eachPerson: 'یک نفر',
    periods: { day: 'روز', week: 'هفته', month: 'ماه' },
  },
  fr: {
    subject: 'Budget IA à {percent} % : {name}',
    spent: '{name} : {spent} dépensés sur un budget de {limit} (période : {period}).',
    stops: 'Une fois le budget épuisé, les agents concernés ne lancent plus aucune exécution.',
    eachPerson: 'Une personne',
    periods: { day: 'jour', week: 'semaine', month: 'mois' },
  },
  'pt-BR': {
    subject: 'Orçamento de IA em {percent}%: {name}',
    spent: '{name}: {spent} gastos de um orçamento de {limit} (período: {period}).',
    stops: 'Quando o orçamento acaba, os agentes abrangidos não iniciam novas execuções.',
    eachPerson: 'Uma pessoa',
    periods: { day: 'dia', week: 'semana', month: 'mês' },
  },
  id: {
    subject: 'Anggaran AI mencapai {percent}%: {name}',
    spent: '{name}: {spent} terpakai dari anggaran {limit} (periode: {period}).',
    stops: 'Setelah anggaran habis, agen yang tercakup tidak memulai eksekusi baru.',
    eachPerson: 'Satu orang',
    periods: { day: 'hari', week: 'minggu', month: 'bulan' },
  },
  it: {
    subject: 'Budget IA al {percent}%: {name}',
    spent: '{name}: spesi {spent} su un budget di {limit} (periodo: {period}).',
    stops: 'Quando il budget è esaurito, gli agenti coperti non avviano nuove esecuzioni.',
    eachPerson: 'Una persona',
    periods: { day: 'giorno', week: 'settimana', month: 'mese' },
  },
  'es-ES': {
    subject: 'Presupuesto de IA al {percent} %: {name}',
    spent: '{name}: gastados {spent} de un presupuesto de {limit} (periodo: {period}).',
    stops: 'Cuando se agota el presupuesto, los agentes que cubre no inician nuevas ejecuciones.',
    eachPerson: 'Una persona',
    periods: { day: 'día', week: 'semana', month: 'mes' },
  },
  ko: {
    subject: 'AI 예산 {percent}% 사용: {name}',
    spent: '{name}: 예산 {limit} 중 {spent}를 사용했습니다(기간: {period}).',
    stops: '예산을 모두 사용하면 해당 에이전트는 새 실행을 시작하지 않습니다.',
    eachPerson: '한 사람',
    periods: { day: '일', week: '주', month: '월' },
  },
  tr: {
    subject: 'Yapay zekâ bütçesi %{percent} düzeyinde: {name}',
    spent: '{name}: {limit} bütçenin {spent} kadarı harcandı (dönem: {period}).',
    stops: 'Bütçe tükendiğinde, kapsadığı ajanlar yeni çalıştırma başlatmaz.',
    eachPerson: 'Bir kişi',
    periods: { day: 'gün', week: 'hafta', month: 'ay' },
  },
};
