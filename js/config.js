// Настройки приложения. Здесь меняется всё, что не требует правки кода.

// ID Google-таблицы (часть ссылки между /d/ и /edit)
export const SHEET_ID = '1qlp65ur6bxked5niY2O0Zn1Awh7vHmdBSmIv20G93TE';

// Месяцы: новые сверху, строятся автоматически от FIRST_MONTH до текущего месяца.
// Лист месяца называется <Month>_<год> (December_2026). Лист «Фото» — только для бота,
// приложение его не читает: лист текущего месяца зеркалирует «Фото» формулой.
const FIRST_MONTH = { year: 2026, month: 4 };
const MONTH_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_RU = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

function buildMonths(now = new Date()) {
  const list = [];
  let y = now.getFullYear();
  let m = now.getMonth() + 1;
  const first = FIRST_MONTH.year * 12 + FIRST_MONTH.month;
  while (y * 12 + m >= first) {
    list.push({
      key: `${y}-${String(m).padStart(2, '0')}`,
      label: `${MONTH_RU[m - 1]} ${y}`,
      sheet: `${MONTH_EN[m - 1]}_${y}`,
      current: list.length === 0,
    });
    if (--m === 0) { m = 12; y--; }
  }
  return list;
}

export const MONTHS = buildMonths();

// Сведение вариантов написания заказчика к одному. Ключи сравниваются без регистра
// и без лишних пробелов.
export const CLIENT_ALIASES = {
  'Карер': 'Карьер Тургень',
  'Карьер': 'Карьер Тургень',
  'Тургень карьер': 'Карьер Тургень',
  'Карьер Тургень': 'Карьер Тургень',
  'Алишер физ': 'Алишер (физ. лицо)',
  'Алишер физ.лицо': 'Алишер (физ. лицо)',
  'Алишер Физ.лицо': 'Алишер (физ. лицо)',
  'Алишер физ. лицо': 'Алишер (физ. лицо)',
};

export const NO_CLIENT = 'Без заказчика';

// Сколько живёт кэш листа (мс)
export const CACHE_TTL_CURRENT = 60 * 1000;
export const CACHE_TTL_ARCHIVE = 24 * 60 * 60 * 1000;

// 'drive' — показывать фото по «Фото ID» из Google Drive, 'none' — только заглушки
export const PHOTO_MODE = 'drive';
export const PHOTO_URL = {
  thumb: (id) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w300`,
  full: (id) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1600`,
};

export const FIRST_RENDER_COUNT = 60;
