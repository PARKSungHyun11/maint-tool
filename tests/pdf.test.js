import test from 'node:test';
import assert from 'node:assert/strict';
import { exportLogsAsPdf, exportLogsAsText, exportLogsAsJson } from '../src/app-services.js';

test('patched PDF library still exports a valid flight-log PDF', async () => {
  const previous=globalThis.document;
  const downloads=[];
  globalThis.document={ createElement:()=>({click(){downloads.push({href:this.href,download:this.download});}}) };
  try {
    await exportLogsAsPdf([{ecamMsg:'TEST LOG',faultCode:'TEST',action:'INSPECTED',refManual:'AMM TEST',fullLog:'NO DEFECT'}]);
    assert.equal(downloads.length,1);
    assert.match(downloads[0].download,/^AircraftTimer-Flight-Logs-\d+\.pdf$/);
    const data=Buffer.from(downloads[0].href.split(',')[1],'base64');
    assert.ok(data.toString('ascii').startsWith('%PDF-'));
    assert.ok(data.includes(Buffer.from('%%EOF')));
  } finally { globalThis.document=previous; }
});

test('large multi-page and multilingual flight-log exports paginate cleanly and use AircraftTime filenames', async () => {
  const previousDoc=globalThis.document;
  const previousUrl=globalThis.URL;
  const downloads=[];
  globalThis.document={ createElement:()=>({click(){downloads.push({href:this.href,download:this.download});}}) };
  globalThis.URL={ createObjectURL:()=> 'blob:test', revokeObjectURL:()=>{} };
  try {
    const hugeManual = Array.from({ length: 120 }, (_, i) => `AMM 24-00-00-${String(i).padStart(3, '0')} STEP VERIFIED — OK`).join('\n');
    const drafts = Array.from({ length: 12 }, (_, i) => ({
      ecamMsg: `ECAM #${i + 1} 한글 점검 기록`,
      faultCode: `ATA-${i + 1}`,
      action: 'REPLACED IDG FILTER & PERFORMED LEAK CHECK “NORMAL”',
      refManual: i === 0 ? hugeManual : 'AMM 24-10-00',
      fullLog: 'GROUND CHECK SATISFACTORY · 정비 완료',
    }));
    await exportLogsAsPdf(drafts);
    await exportLogsAsText(drafts);
    await exportLogsAsJson(drafts);
    assert.equal(downloads.length, 3);
    assert.match(downloads[0].download, /^AircraftTimer-Flight-Logs-\d+\.pdf$/);
    assert.match(downloads[1].download, /^AircraftTimer-Flight-Logs-\d+\.txt$/);
    assert.match(downloads[2].download, /^AircraftTimer-Backup-\d+\.json$/);
    const pdfText = Buffer.from(downloads[0].href.split(',')[1], 'base64').toString('latin1');
    const pageMatches = pdfText.match(/\/Type\s*\/Page\b/g) || [];
    assert.ok(pageMatches.length >= 4, `expected at least 4 PDF pages for 120-line + 12-draft export, got ${pageMatches.length}`);
  } finally {
    globalThis.document=previousDoc;
    globalThis.URL=previousUrl;
  }
});
