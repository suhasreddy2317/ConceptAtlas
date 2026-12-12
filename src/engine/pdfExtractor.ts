import * as pdfjsLib from 'pdfjs-dist';
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;

export async function extractTextFromPdf(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Group text items by Y coordinate to preserve deterministic line breaks
    const linesByY = new Map<number, Array<{ x: number; str: string }>>();

    for (const item of textContent.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const transform = item.transform as number[];
      const x = transform[4] ?? 0;
      const y = Math.round((transform[5] ?? 0) / 4) * 4;
      const existing = linesByY.get(y) ?? [];
      existing.push({ x, str: item.str });
      linesByY.set(y, existing);
    }

    const sortedYs = Array.from(linesByY.keys()).sort((a, b) => b - a);
    const lines = sortedYs.map((y) => {
      const segments = (linesByY.get(y) ?? []).sort((a, b) => a.x - b.x);
      return segments.map((s) => s.str).join(' ').replace(/\s+/g, ' ').trim();
    });

    pageTexts.push(lines.filter(Boolean).join('\n'));
  }

  return pageTexts.filter(Boolean).join('\n\n');
}
