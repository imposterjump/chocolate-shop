import 'server-only';
import { dayToDb, dubaiDay, dubaiMinute } from '@/lib/dates';
import { exactMoney } from '@/lib/money';
import { zip } from './zip';

// A real Excel file and no CSV: where Windows is set to Arabic, Excel expects semicolons and puts a CSV with commas into
// a single column. Such a file is a zip archive with a few pages of XML, written here by hand instead of by a package

/** Money is whole fils, a time is shown as it is in Dubai. */
type Kind = 'text' | 'number' | 'money' | 'time';
type Value = string | number | Date | null;
type Column<Row> = [title: string, kind: Kind, of: (row: Row) => Value];
type Steps<Row> = AsyncIterable<Row[]> | Promise<Row[]>[];
/** Where the cells are, "$A$1:$F$20", is only known when all of them are written. */
type Sheet = { name: string; xml: AsyncIterable<string>; area: () => string };

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const LINK = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

/** How cells look: plain, a title, money, a time. LOOK says which place each has in the list. */
const LOOKS = `${HEAD}<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd\\ hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`;
const LOOK = { text: 0, title: 1, number: 0, money: 2, time: 3 };
const WIDTH = { text: 28, number: 11, money: 16, time: 23 }; // the longest title fits, with the arrow beside it

const MARKS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
/** Without what XML does not know: a single such character, and Excel calls the whole file broken. */
const escaped = (text: string) =>
  text
    .replace(/[^\t\n\r\x20-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replace(/[&<>"]/g, (mark) => MARKS[mark] ?? '');

/** 0 is A, 26 is AA. */
const letters = (n: number): string =>
  (n < 26 ? '' : letters(Math.floor(n / 26) - 1)) + String.fromCharCode(65 + (n % 26));

/** Excel counts days, midnight is a whole number. 1 January 1970 was day 25,569. */
const dayOf = (at: Date) => dayToDb(dubaiDay(at)).getTime() / 86_400_000 + 25_569 + dubaiMinute(at) / 1440;

/** Words stay words here, "=HYPERLINK(…)" too: only another kind of cell is a formula. */
function cell(value: Value, look: keyof typeof LOOK, place: string) {
  if (value === null || value === '') return '';
  const start = `<c r="${place}" s="${LOOK[look]}"`;
  if (typeof value === 'string') {
    return `${start} t="inlineStr"><is><t>${escaped(value)}</t></is></c>`;
  }
  const number = value instanceof Date ? dayOf(value) : look === 'money' ? exactMoney(value) : value;
  return `${start}><v>${number}</v></c>`;
}

/** The titles stay in sight and have the arrows to sort and filter. Below them the rows, as they come from the database. */
export function sheet<Row>(name: string, isRtl: boolean, columns: Column<Row>[], steps: Steps<Row>): Sheet {
  let at = 1;
  const last = letters(columns.length - 1);
  async function* xml() {
    const widths = columns.map(
      ([, kind], n) => `<col min="${n + 1}" max="${n + 1}" width="${WIDTH[kind]}" customWidth="1"/>`,
    );
    const titles = columns.map(([title], n) => cell(title, 'title', `${letters(n)}1`));
    yield `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView${isRtl ? ' rightToLeft="1"' : ''} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.join('')}</cols><sheetData><row r="1">${titles.join('')}</row>`;
    for await (const rows of steps) {
      const lines = rows.map((row) => {
        at++;
        const cells = columns.map(([, kind, of], n) => cell(of(row), kind, `${letters(n)}${at}`));
        return `<row r="${at}">${cells.join('')}</row>`;
      });
      yield lines.join('');
    }
    yield `</sheetData><autoFilter ref="A1:${last}${at}"/></worksheet>`;
  }
  return { name, xml: xml(), area: () => `$A$1:$${last}$${at}` };
}

/** One Excel file with these sheets. */
export function toExcel(sheets: Sheet[]) {
  const link = (id: number, type: string, to: string) =>
    `<Relationship Id="r${id}" Type="${LINK}/${type}" Target="${to}"/>`;
  const links = (all: string) => `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${all}</Relationships>`;
  const type = (part: string, kind: string) => `<Override PartName="/xl/${part}" ContentType="${TYPE}.${kind}+xml"/>`;
  const each = (of: (n: number, sheet: Sheet) => string) => sheets.map((sheet, i) => of(i + 1, sheet)).join('');

  const types = `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${type('workbook.xml', 'sheet.main')}${type('styles.xml', 'styles')}${each((n) => type(`worksheets/sheet${n}.xml`, 'worksheet'))}`;
  const inside = `${each((n) => link(n, 'worksheet', `worksheets/sheet${n}.xml`))}${link(sheets.length + 1, 'styles', 'styles.xml')}`;
  // Without the hidden names Excel can crash when somebody sorts. They need the sheets to be written first
  function* book() {
    const names = each((n, { name }) => `<sheet name="${escaped(name)}" sheetId="${n}" r:id="r${n}"/>`);
    const filters = each(
      (n, { name, area }) =>
        `<definedName name="_xlnm._FilterDatabase" localSheetId="${n - 1}" hidden="1">'${escaped(name)}'!${area()}</definedName>`,
    );
    yield `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${LINK}"><bookViews><workbookView/></bookViews><sheets>${names}</sheets><definedNames>${filters}</definedNames></workbook>`;
  }
  return zip([
    { name: '[Content_Types].xml', text: [`${HEAD}<Types xmlns="${PACKAGE}/content-types">${types}</Types>`] },
    { name: '_rels/.rels', text: [links(link(1, 'officeDocument', 'xl/workbook.xml'))] },
    { name: 'xl/_rels/workbook.xml.rels', text: [links(inside)] },
    { name: 'xl/styles.xml', text: [LOOKS] },
    ...sheets.map(({ xml }, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, text: xml })),
    { name: 'xl/workbook.xml', text: book() },
  ]);
}
