import type { Locale } from '@repo/mailer';

// The email a sender gets when the team answers. {name} is the portal's name.
export const REPLY_WORDS: Record<Locale, { subject: string; replied: string; view: string }> = {
  en: {
    subject: 'New reply: {subject}',
    replied: '{name} replied to your request.',
    view: 'View your request',
  },
  de: {
    subject: 'Neue Antwort: {subject}',
    replied: '{name} hat auf Ihre Anfrage geantwortet.',
    view: 'Anfrage ansehen',
  },
  uk: {
    subject: 'Нова відповідь: {subject}',
    replied: '{name}: є відповідь на ваш запит.',
    view: 'Переглянути запит',
  },
  ru: {
    subject: 'Новый ответ: {subject}',
    replied: '{name}: на ваш запрос ответили.',
    view: 'Открыть запрос',
  },
  'zh-CN': {
    subject: '新回复：{subject}',
    replied: '{name} 回复了您的请求。',
    view: '查看您的请求',
  },
  'zh-TW': {
    subject: '新回覆：{subject}',
    replied: '{name} 回覆了您的請求。',
    view: '查看您的請求',
  },
  ko: {
    subject: '새 답변: {subject}',
    replied: '{name}에서 요청에 답변했습니다.',
    view: '요청 보기',
  },
  'es-ES': {
    subject: 'Nueva respuesta: {subject}',
    replied: '{name} ha respondido a tu solicitud.',
    view: 'Ver tu solicitud',
  },
  'pt-BR': {
    subject: 'Nova resposta: {subject}',
    replied: '{name} respondeu à sua solicitação.',
    view: 'Ver sua solicitação',
  },
  fr: {
    subject: 'Nouvelle réponse : {subject}',
    replied: '{name} a répondu à votre demande.',
    view: 'Voir votre demande',
  },
  tr: {
    subject: 'Yeni yanıt: {subject}',
    replied: '{name} talebinizi yanıtladı.',
    view: 'Talebinizi görüntüleyin',
  },
  ar: { subject: 'رد جديد: {subject}', replied: 'ردّ {name} على طلبك.', view: 'عرض طلبك' },
  fa: {
    subject: 'پاسخ تازه: {subject}',
    replied: '{name} به درخواست شما پاسخ داد.',
    view: 'دیدن درخواست',
  },
  id: {
    subject: 'Balasan baru: {subject}',
    replied: '{name} membalas permintaan Anda.',
    view: 'Lihat permintaan Anda',
  },
  it: {
    subject: 'Nuova risposta: {subject}',
    replied: '{name} ha risposto alla tua richiesta.',
    view: 'Vedi la tua richiesta',
  },
};

// The first language the browser asks for that the emails are written in.
export function localeOf(acceptLanguage: string | null): Locale {
  const known = Object.keys(REPLY_WORDS) as Locale[];
  for (const entry of (acceptLanguage ?? '').split(',')) {
    const tag = entry.split(';')[0]!.trim().toLowerCase();
    if (!tag) continue;
    const found =
      known.find((locale) => locale.toLowerCase() === tag) ??
      known.find((locale) => locale.split('-')[0] === tag.split('-')[0]);
    if (found) return found;
  }
  return 'en';
}
