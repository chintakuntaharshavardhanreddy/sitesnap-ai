import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import PDFDocument from 'pdfkit';
import archiver from 'archiver';

export async function createContactSheet(pages, outputDir, mode) {
  const tiles = [];
  const width = 320, tileHeight = 250, cols = 3;
  for (let i = 0; i < pages.length; i++) {
    const rel = pages[i].screenshots?.[mode];
    if (!rel) continue;
    const file = path.join(outputDir, rel);
    try {
      const input = await sharp(file).resize(300, 205, { fit: 'inside', withoutEnlargement: true }).png().toBuffer();
      tiles.push({ input, left: (tiles.length % cols) * width + 10, top: Math.floor(tiles.length / cols) * tileHeight + 10 });
    } catch {}
  }
  if (!tiles.length) return null;
  const rows = Math.ceil(tiles.length / cols);
  const out = path.join(outputDir, `${mode}-contact-sheet.png`);
  await sharp({ create: { width: cols * width, height: rows * tileHeight, channels: 4, background: '#ffffff' } })
    .composite(tiles).png().toFile(out);
  return out;
}

export function createPdf(pages, outputDir, target) {
  return new Promise((resolve, reject) => {
    const outPath = path.join(outputDir, 'website-report.pdf');
    const doc = new PDFDocument({ size: 'A4', margin: 38, autoFirstPage: true });
    const stream = fs.createWriteStream(outPath);
    doc.pipe(stream);
    doc.fontSize(24).fillColor('#172554').text('SiteSnap AI — Website Report');
    doc.moveDown(0.5).fontSize(9).fillColor('#475569').text(`Target: ${target}`);
    doc.text(`Pages processed: ${pages.length}`);
    doc.moveDown();
    pages.forEach((p, i) => {
      if (i > 0) doc.addPage();
      doc.fillColor('#172554').fontSize(16).text(`${i + 1}. ${p.title || 'Untitled page'}`);
      doc.moveDown(0.3).fillColor('#334155').fontSize(8).text(p.url, { link: p.url });
      if (p.error) {
        doc.moveDown().fillColor('#b91c1c').fontSize(10).text(`Capture error: ${p.error}`);
      } else if (p.screenshots?.desktop) {
        const img = path.join(outputDir, p.screenshots.desktop);
        if (fs.existsSync(img)) {
          doc.moveDown();
          doc.image(img, { fit: [515, 650], align: 'center', valign: 'center' });
        }
      }
    });
    doc.end();
    stream.on('finish', () => resolve(outPath));
    stream.on('error', reject);
  });
}

export function createZip(outputDir) {
  return new Promise((resolve, reject) => {
    const outPath = path.join(outputDir, 'sitesnap-export.zip');
    const output = fs.createWriteStream(outPath);
    const archive = archiver('zip', { zlib: { level: 6 } });
    output.on('close', () => resolve(outPath));
    archive.on('error', reject);
    archive.pipe(output);
    for (const folder of ['desktop', 'mobile']) {
      const dir = path.join(outputDir, folder);
      if (fs.existsSync(dir)) archive.directory(dir, `screenshots/${folder}`);
    }
    for (const file of ['report.json', 'website-report.pdf', 'desktop-contact-sheet.png', 'mobile-contact-sheet.png']) {
      const full = path.join(outputDir, file);
      if (fs.existsSync(full)) archive.file(full, { name: file });
    }
    archive.finalize();
  });
}
