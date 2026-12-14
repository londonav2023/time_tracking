// Excel export via SheetJS (spec §5.B). Generated fully in the browser.
import { displayDate } from './time.js';

const excelSerialDate = (dateStr) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000;
};

export async function exportExcel(report, { title, fileName }) {
  const XLSX = await import('xlsx');
  const header = ['תאריך', 'יום', 'פרויקט', 'סוג משימה', 'הערות', 'משך (שעות:דקות)'];
  const ws = XLSX.utils.aoa_to_sheet([header]);
  report.rows.forEach((r, i) => {
    const row = i + 2;
    ws[`A${row}`] = { t: 'n', v: excelSerialDate(r.date), z: 'dd/mm/yyyy', w: displayDate(r.date) };
    ws[`B${row}`] = { t: 's', v: r.day };
    ws[`C${row}`] = { t: 's', v: r.project };
    ws[`D${row}`] = { t: 's', v: r.taskType };
    ws[`E${row}`] = { t: 's', v: r.notes.join('\n') };
    // Native numeric duration: fraction of a day, formatted [h]:mm so SUM works.
    ws[`F${row}`] = { t: 'n', v: r.seconds / 86400, z: '[h]:mm' };
  });
  const last = report.rows.length + 1;
  const totalRow = last + 1;
  ws[`E${totalRow}`] = { t: 's', v: 'סה"כ' };
  ws[`F${totalRow}`] = {
    t: 'n',
    v: report.totalSeconds / 86400,
    f: report.rows.length ? `SUM(F2:F${last})` : undefined,
    z: '[h]:mm',
  };
  ws['!ref'] = `A1:F${totalRow}`;
  ws['!cols'] = [{ wch: 12 }, { wch: 8 }, { wch: 24 }, { wch: 18 }, { wch: 60 }, { wch: 16 }];
  ws['!autofilter'] = { ref: `A1:F${last}` };

  // Summary sheet: hours per project.
  const sum = XLSX.utils.aoa_to_sheet([['פרויקט', 'משך (שעות:דקות)']]);
  report.projectTotals.forEach((p, i) => {
    sum[`A${i + 2}`] = { t: 's', v: p.name };
    sum[`B${i + 2}`] = { t: 'n', v: p.seconds / 86400, z: '[h]:mm' };
  });
  const sLast = report.projectTotals.length + 1;
  sum[`A${sLast + 1}`] = { t: 's', v: 'סה"כ' };
  sum[`B${sLast + 1}`] = { t: 'n', v: report.totalSeconds / 86400, f: sLast > 1 ? `SUM(B2:B${sLast})` : undefined, z: '[h]:mm' };
  sum['!ref'] = `A1:B${sLast + 1}`;
  sum['!cols'] = [{ wch: 30 }, { wch: 16 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'פירוט');
  XLSX.utils.book_append_sheet(wb, sum, 'סיכום לפי פרויקט');
  wb.Workbook = { Views: [{ RTL: true }] }; // right-to-left sheets
  wb.Props = { Title: title };
  XLSX.writeFile(wb, fileName);
}
