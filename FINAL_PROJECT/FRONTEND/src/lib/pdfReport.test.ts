import { expect, test } from 'vitest';
import { buildPdfFromJpegPages } from './pdfReport';

test('builds a valid multi-page PDF 1.4 binary with clickable URI links and xref table', () => {
  // Minimal 1x1 JPEG bytes header/footer stub for binary container validation
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
  const pdf = buildPdfFromJpegPages([
    { jpegBytes: fakeJpeg, widthPx: 1654, heightPx: 2339 },
    {
      jpegBytes: fakeJpeg,
      widthPx: 1654,
      heightPx: 2339,
      links: [{ x: 100, y: 200, w: 120, h: 40, url: 'https://www.bighaat.com/search?q=Urea&qty=2' }],
    },
  ]);

  const text = new TextDecoder('latin1').decode(pdf);
  expect(text.startsWith('%PDF-1.4')).toBe(true);
  expect(text).toContain('/Type /Pages /Count 2');
  expect(text).toContain('/Subtype /Link');
  expect(text).toContain('/URI (https://www.bighaat.com/search?q=Urea&qty=2)');
  expect(text).toContain('xref');
  expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
});
