import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createMagazinePdf(title, subtitle, issueNumber, pagesCount = 40) {
  const allObjects = [];
  
  // Obj 1: Catalog
  allObjects.push('<< /Type /Catalog /Pages 2 0 R >>');
  
  // Obj 2: Pages placeholder
  allObjects.push('');
  
  // Obj 3: Font F1 (Helvetica)
  allObjects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  
  // Obj 4: Font F2 (Helvetica-Bold)
  allObjects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const kids = [];
  for (let i = 1; i <= pagesCount; i++) {
    const pageObjNum = 5 + (i - 1) * 2;
    const contentObjNum = pageObjNum + 1;
    kids.push(pageObjNum + ' 0 R');

    const cleanTitle = title.replace(/[()\\\\]/g, '');
    const cleanSubtitle = subtitle.replace(/[()\\\\]/g, '');

    const textStream = 
      'BT\n' +
      '/F2 22 Tf\n' +
      '50 760 Td\n' +
      '(' + cleanTitle + ') Tj\n' +
      '/F1 13 Tf\n' +
      '0 -26 Td\n' +
      '(' + cleanSubtitle + ') Tj\n' +
      '/F1 10 Tf\n' +
      '0 -18 Td\n' +
      '(Imam Shah Waliullah Dehlawi Research Institute - Dhaka, Bangladesh) Tj\n' +
      '/F2 14 Tf\n' +
      '0 -40 Td\n' +
      '(Issue No: ' + issueNumber + ' | Page ' + i + ' of ' + pagesCount + ') Tj\n' +
      '/F1 11 Tf\n' +
      '0 -24 Td\n' +
      '(Monthly Al-Furqan: Islamic Research, Reform and Thought Journal) Tj\n' +
      '0 -20 Td\n' +
      '(Editor-in-Chief: Dr. Shahidul Islam Faruqi) Tj\n' +
      '0 -20 Td\n' +
      '(Executive Director: Shaykh Muhammad Salman) Tj\n' +
      '0 -35 Td\n' +
      '(Selected Academic & Reformative Articles:) Tj\n' +
      '0 -20 Td\n' +
      '(1. Guidance of the Holy Quran and Sunnah in Contemporary Times) Tj\n' +
      '0 -18 Td\n' +
      '(2. Thought and Methodology of Imam Shah Waliullah Dehlawi) Tj\n' +
      '0 -18 Td\n' +
      '(3. Objectives of Islamic Shariah - Maqasid al-Shariah) Tj\n' +
      '0 -18 Td\n' +
      '(4. Islamic Intellectual Heritage vs Modern Secularism) Tj\n' +
      '0 -18 Td\n' +
      '(5. Socio-Moral Revival and Educational Principles) Tj\n' +
      '0 -50 Td\n' +
      '(ISWDRI Publications - All Rights Reserved | iswdri.org) Tj\n' +
      'ET\n';

    allObjects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + contentObjNum + ' 0 R >>');
    allObjects.push('<< /Length ' + textStream.length + ' >>\nstream\n' + textStream + 'endstream');
  }

  // Fill in Obj 2: Pages
  allObjects[1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pagesCount + ' >>';

  let out = '%PDF-1.4\n%\\xe2\\xe3\\xcf\\xd3\n';
  const offsets = [];
  for (let i = 0; i < allObjects.length; i++) {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += (i + 1) + ' 0 obj\n' + allObjects[i] + '\nendobj\n';
  }

  const startxref = Buffer.byteLength(out, 'latin1');
  out += 'xref\n0 ' + (allObjects.length + 1) + '\n';
  out += '0000000000 65535 f \n';
  for (const off of offsets) {
    out += String(off).padStart(10, '0') + ' 00000 n \n';
  }
  out += 'trailer\n<< /Size ' + (allObjects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + startxref + '\n%%EOF\n';
  return Buffer.from(out, 'latin1');
}

const outDir = path.join(__dirname, '..', 'public', 'magazines');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// 1. September 2026 (41 pages)
const pdfSep = createMagazinePdf(
  'Monthly Al-Furqan - September 2026',
  'Issue September 2026 - Preparatory Issue 1 (Rabi al-Awwal 1448)',
  '01',
  41
);
fs.writeFileSync(path.join(outDir, 'al-furqan-2026-09.pdf'), pdfSep);
console.log('Created al-furqan-2026-09.pdf');

// 2. October 2026 (40 pages)
const pdfOct = createMagazinePdf(
  'Monthly Al-Furqan - October 2026',
  'Issue October 2026 - Rabi al-Thani 1448',
  '02',
  40
);
fs.writeFileSync(path.join(outDir, 'al-furqan-2026-10.pdf'), pdfOct);
console.log('Created al-furqan-2026-10.pdf');

// 3. November 2026 (40 pages)
const pdfNov = createMagazinePdf(
  'Monthly Al-Furqan - November 2026',
  'Issue November 2026 - Jumada al-Ula 1448',
  '03',
  40
);
fs.writeFileSync(path.join(outDir, 'al-furqan-2026-11.pdf'), pdfNov);
console.log('Created al-furqan-2026-11.pdf');
