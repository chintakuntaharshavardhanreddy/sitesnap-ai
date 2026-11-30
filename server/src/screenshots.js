import fs from 'node:fs/promises';
import path from 'node:path';

export async function captureScreenshot(page, outputDir, pageNumber, mode) {
  const dir = path.join(outputDir, mode);
  await fs.mkdir(dir, { recursive: true });
  const filename = `page-${String(pageNumber).padStart(3, '0')}.png`;
  const fullPath = path.join(dir, filename);
  await page.screenshot({
    path: fullPath,
    fullPage: true,
    type: 'png',
    animations: 'disabled',
    timeout: 30000
  });
  return `${mode}/${filename}`;
}
