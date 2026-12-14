// PDF export via pdfmake with embedded Hebrew font (spec §5.A).
import { rtlText } from './bidi.js';
import { displayDate, formatHM } from './time.js';

const FONT_URLS = {
  regular: `${import.meta.env.BASE_URL}fonts/Rubik-Regular.ttf`,
  bold: `${import.meta.env.BASE_URL}fonts/Rubik-Bold.ttf`,
};
let pdfMakePromise = null;

async function toBase64(url) {
  const buf = await (await fetch(url)).arrayBuffer();
  let bin = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Lazily load pdfmake and register Rubik in its virtual file system. */
function loadPdfMake() {
  if (!pdfMakePromise) {
    pdfMakePromise = (async () => {
      const mod = await import('pdfmake/build/pdfmake');
      const pdfMake = mod.default || mod;
      const [regular, bold] = await Promise.all([toBase64(FONT_URLS.regular), toBase64(FONT_URLS.bold)]);
      pdfMake.addVirtualFileSystem({ 'Rubik-Regular.ttf': regular, 'Rubik-Bold.ttf': bold });
      pdfMake.setFonts({
        Rubik: { normal: 'Rubik-Regular.ttf', bold: 'Rubik-Bold.ttf', italics: 'Rubik-Regular.ttf', bolditalics: 'Rubik-Bold.ttf' },
      });
      pdfMake.setUrlAccessPolicy?.(() => false); // never fetch external resources
      // Load the same font into the page so text can be measured for wrapping.
      if (typeof FontFace !== 'undefined') {
        const face = new FontFace('RubikPdf', `url(${FONT_URLS.regular})`);
        await face.load();
        document.fonts.add(face);
      }
      return pdfMake;
    })().catch((e) => {
      pdfMakePromise = null;
      throw e;
    });
  }
  return pdfMakePromise;
}

function makeMeasure(fontSize) {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = `${fontSize}px RubikPdf`;
  return (s) => ctx.measureText(s).width;
}

export async function exportPdf(report, { title, periodLabel, fileName }) {
  const pdfMake = await loadPdfMake();
  const FS = 9;
  const measure = makeMeasure(FS);
  // Visual column order is right-to-left, so arrays are written reversed:
  // [Total, Notes, Task type, Project, Date]
  const widths = [48, 205, 75, 85, 58];
  const cell = (text, colIdx, extra = {}) => rtlText(text, { width: widths[colIdx] - 2, measure, ...extra });
  const header = ['סה"כ', 'הערות', 'סוג משימה', 'פרויקט', 'תאריך'].map((h, i) =>
    cell(h, i, { bold: true, fillColor: '#e2e8f0' }),
  );
  const body = [header];
  report.rows.forEach((r) => {
    body.push([
      cell(formatHM(r.seconds), 0),
      cell(r.notes.join('\n'), 1),
      cell(r.taskType, 2),
      cell(r.project, 3),
      cell(`${displayDate(r.date)}`, 4),
    ]);
  });
  body.push([
    cell(formatHM(report.totalSeconds), 0, { bold: true }),
    cell('סה"כ לתקופה', 1, { bold: true, colSpan: 4 }),
    '', '', '',
  ]);

  const kpi = (label, value) => ({
    stack: [rtlText(label, { fontSize: 8, color: '#64748b' }), rtlText(value, { fontSize: 13, bold: true })],
    margin: [0, 0, 0, 0],
  });

  const doc = {
    pageSize: 'A4',
    pageMargins: [40, 50, 40, 50],
    defaultStyle: { font: 'Rubik', fontSize: FS },
    info: { title },
    footer: (page, pages) => rtlText(`עמוד ${page} מתוך ${pages}`, { alignment: 'center', fontSize: 8, color: '#64748b', margin: [0, 15, 0, 0] }),
    content: [
      rtlText(title, { fontSize: 18, bold: true }),
      rtlText(periodLabel, { fontSize: 11, color: '#475569', margin: [0, 2, 0, 12] }),
      {
        // RTL: first KPI on the right
        columns: [
          kpi('ממוצע יומי (ימי עבודה)', formatHM(report.dailyAverageSeconds)),
          kpi('הפרויקט המוביל', report.topProject ? `${report.topProject.name} (${formatHM(report.topProject.seconds)})` : '-'),
          kpi('סה"כ שעות בתקופה', formatHM(report.totalSeconds)),
        ],
        columnGap: 12,
        margin: [0, 0, 0, 14],
      },
      report.rows.length
        ? {
            table: { headerRows: 1, widths, body, dontBreakRows: true },
            layout: {
              hLineColor: () => '#cbd5e1',
              vLineColor: () => '#cbd5e1',
              paddingTop: () => 3,
              paddingBottom: () => 3,
            },
          }
        : rtlText('אין רישומים בתקופה זו.'),
    ],
  };
  await pdfMake.createPdf(doc).download(fileName);
}
