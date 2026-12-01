/**
 * Фотоотчёт: ежемесячная ротация листов. Вставляется в таблицу через
 * «Расширения → Apps Script» (см. README.md в этой папке).
 *
 * Схема:
 *   «Фото»            — сюда пишет бот, не трогаем;
 *   <Month>_<год>     — лист месяца (December_2026): формула FILTER по «Фото», только строки этого месяца;
 *   прошлые месяцы    — те же листы, но формулы заменены значениями («заморожены»).
 * Приложение само определяет текущий месяц по дате и читает лист <Month>_<год>.
 */

const PHOTO_SHEET = 'Фото';
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
const MONTH_SHEET_RE = /^([A-Z][a-z]+)_(\d{4})$/;
const HEADERS = ['Дата', 'Наименование конструкции и изделий', 'Заказчик', '', 'Ссылка на фото', 'Фото ID'];
const TRIGGER_HANDLER = 'monthlyJob';

// ---------- меню ----------

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Фотоотчёт')
    .addItem('Новый месяц (заморозить прошлый + создать текущий)', 'menuNewMonth')
    .addSeparator()
    .addItem('Создать лист текущего месяца', 'menuCreateMonth')
    .addItem('Заморозить прошлый месяц', 'menuFreezePrev')
    .addItem('Проверить итоги', 'menuCheckTotals')
    .addSeparator()
    .addItem('Включить автозапуск 1-го числа', 'menuEnableTrigger')
    .addItem('Выключить автозапуск', 'menuDisableTrigger')
    .addToUi();
}

function menuNewMonth() { alert_(newMonth_(new Date())); }
function menuCreateMonth() { alert_(createMonthSheet_(new Date())); }
function menuFreezePrev() { alert_(freezeMonth_(addMonths_(new Date(), -1))); }
function menuCheckTotals() { alert_(checkTotals_()); }

function menuEnableTrigger() {
  disableTrigger_();
  ScriptApp.newTrigger(TRIGGER_HANDLER).timeBased().onMonthDay(1).atHour(0).nearMinute(5).create();
  alert_('Автозапуск включён: 1-го числа каждого месяца около 00:05.');
}

function menuDisableTrigger() {
  alert_(disableTrigger_() ? 'Автозапуск выключен.' : 'Автозапуск и не был включён.');
}

/** Вызывается триггером; без окон. Ошибки уходят владельцу письмом от Apps Script. */
function monthlyJob() {
  const log = newMonth_(new Date());
  console.log(log);
}

// ---------- логика ----------

function newMonth_(now) {
  const parts = [];
  parts.push(freezeMonth_(addMonths_(now, -1)));
  parts.push(createMonthSheet_(now));
  return parts.join('\n');
}

/** Создаёт лист месяца даты `date`, если его ещё нет. Оформление берёт у последнего прошлого месяца. */
function createMonthSheet_(date) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const photo = ss.getSheetByName(PHOTO_SHEET);
  if (!photo) throw new Error('Нет листа «' + PHOTO_SHEET + '»');

  const name = sheetName_(date);
  if (ss.getSheetByName(name)) return 'Лист ' + name + ' уже есть.';

  const tpl = latestMonthSheetBefore_(ss, date);
  let sh;
  if (tpl) {
    sh = tpl.copyTo(ss);          // переносит форматирование, ширины, закрепление
    sh.setName(name);
    sh.clearContents();
  } else {
    sh = ss.insertSheet(name);
  }
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  sh.getRange('D1').setFormula('=TEXTJOIN(" ", TRUE, "Общий вес", SUM(D2:D), "кг")');
  sh.getRange('A2').setFormula(mirrorFormula_(date));

  ss.setActiveSheet(sh);
  ss.moveActiveSheet(photo.getIndex() + 1);  // сразу после «Фото»
  return 'Создан лист ' + name + (tpl ? ' (оформление из ' + tpl.getName() + ').' : '.');
}

/** Заменяет формулы листа месяца значениями. Сначала ограничивает FILTER этим месяцем. */
function freezeMonth_(date) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const name = sheetName_(date);
  const sh = ss.getSheetByName(name);
  if (!sh) return 'Лист ' + name + ' не найден — замораживать нечего.';
  if (!sh.getRange('A2').getFormula() && !sh.getRange('D1').getFormula()) {
    return 'Лист ' + name + ' уже заморожен.';
  }

  if (sh.getRange('A2').getFormula()) sh.getRange('A2').setFormula(mirrorFormula_(date));
  SpreadsheetApp.flush();
  const before = sumWeights_(sh);

  const all = sh.getDataRange();
  all.copyTo(all, SpreadsheetApp.CopyPasteType.PASTE_VALUES, false);
  SpreadsheetApp.flush();

  const after = sumWeights_(sh);
  if (before !== after) {
    throw new Error('Заморозка ' + name + ': сумма изменилась (' + before + ' → ' + after + ')');
  }
  return 'Заморожен ' + name + ': ' + (sh.getLastRow() - 1) + ' строк, ' + after + ' кг.';
}

function checkTotals_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const lines = [];
  let bad = 0;
  ss.getSheets().forEach(function (sh) {
    if (!MONTH_SHEET_RE.test(sh.getName())) return;
    const m = String(sh.getRange('D1').getDisplayValue()).replace(/\s/g, '').match(/(\d+)/);
    const header = m ? Number(m[1]) : null;
    const sum = sumWeights_(sh);
    const ok = header === sum;
    if (!ok) bad++;
    lines.push((ok ? 'OK  ' : 'ОШИБКА  ') + sh.getName() + ': строки ' + sum + ' кг, заголовок ' + (header === null ? '—' : header));
  });
  lines.push(bad ? '\nРасхождений: ' + bad : '\nВсе итоги сходятся.');
  return lines.join('\n');
}

// ---------- вспомогательное ----------

function mirrorFormula_(date) {
  const mm = ('0' + (date.getMonth() + 1)).slice(-2);
  const yyyy = date.getFullYear();
  // Дата в «Фото» — строка «дд.мм.гггг чч:мм»
  return '=IFERROR(FILTER(\'' + PHOTO_SHEET + '\'!A2:F, REGEXMATCH(\'' + PHOTO_SHEET + '\'!A2:A&"", "^\\d\\d\\.' + mm + '\\.' + yyyy + ' ")), "")';
}

function sheetName_(date) {
  return MONTHS_EN[date.getMonth()] + '_' + date.getFullYear();
}

function addMonths_(date, n) {
  return new Date(date.getFullYear(), date.getMonth() + n, 1);
}

function latestMonthSheetBefore_(ss, date) {
  const limit = date.getFullYear() * 12 + date.getMonth();
  let best = null;
  let bestKey = -1;
  ss.getSheets().forEach(function (sh) {
    const m = sh.getName().match(MONTH_SHEET_RE);
    const idx = m ? MONTHS_EN.indexOf(m[1]) : -1;
    if (idx < 0) return;
    const key = Number(m[2]) * 12 + idx;
    if (key < limit && key > bestKey) { best = sh; bestKey = key; }
  });
  return best;
}

function sumWeights_(sh) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  return sh.getRange(2, 4, n, 1).getValues().reduce(function (s, r) {
    return s + (typeof r[0] === 'number' ? r[0] : 0);
  }, 0);
}

function disableTrigger_() {
  let removed = false;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === TRIGGER_HANDLER) { ScriptApp.deleteTrigger(t); removed = true; }
  });
  return removed;
}

function alert_(text) {
  SpreadsheetApp.getUi().alert('Фотоотчёт', text, SpreadsheetApp.getUi().ButtonSet.OK);
}
