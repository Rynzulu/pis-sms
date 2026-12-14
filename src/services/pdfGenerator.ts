/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const UNSUPPORTED_COLOR_REGEX = /\b(oklch|oklab|lch|lab|color-mix|color)\s*\(/i;

const COLOR_STYLE_PROPS = [
  'color',
  'background-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'column-rule-color',
  'caret-color',
  'fill',
  'stroke',
  'stop-color',
  'box-shadow',
  'text-shadow',
  'background-image',
] as const;

let colorSamplerCtx: CanvasRenderingContext2D | null = null;
const resolvedColorCache = new Map<string, string>();

/**
 * Uses a 1x1 2D canvas to convert any browser-supported CSS color
 * (including oklch, oklab, lch, lab, color-mix) into standard rgb()/rgba().
 */
function cssColorToRgba(colorExpr: string): string {
  const key = colorExpr.trim();
  const cached = resolvedColorCache.get(key);
  if (cached) return cached;

  if (typeof document === 'undefined') return 'rgb(15, 23, 42)';

  if (!colorSamplerCtx) {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    colorSamplerCtx = canvas.getContext('2d', { willReadFrequently: true });
  }

  const ctx = colorSamplerCtx;
  if (!ctx) return 'rgb(15, 23, 42)';

  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0)';
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, 1, 1);

  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  const alpha = Number((a / 255).toFixed(3));
  const resolved = alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
  resolvedColorCache.set(key, resolved);
  return resolved;
}

/**
 * Replaces every oklch(...), oklab(...), lch(...), lab(...), color-mix(...), or color(...)
 * expression (supporting nested parentheses) in a CSS value string with rgb()/rgba().
 */
function replaceUnsupportedColorFunctions(value: string): string {
  if (!value || !UNSUPPORTED_COLOR_REGEX.test(value)) return value;

  let result = '';
  let i = 0;
  const len = value.length;

  while (i < len) {
    const rest = value.slice(i);
    const match = rest.match(/^(oklch|oklab|lch|lab|color-mix|color)\s*\(/i);

    if (match) {
      const startParen = i + match[0].length - 1;
      let depth = 0;
      let j = startParen;
      while (j < len) {
        if (value[j] === '(') depth++;
        else if (value[j] === ')') {
          depth--;
          if (depth === 0) break;
        }
        j++;
      }

      if (j < len && depth === 0) {
        const fullExpr = value.slice(i, j + 1);
        result += fullExpr.includes('var(') ? 'rgba(15, 23, 42, 0.15)' : cssColorToRgba(fullExpr);
        i = j + 1;
        continue;
      }
    }

    result += value[i];
    i++;
  }

  return result;
}

/**
 * Applies resolved rgb/rgba inline styles from the live DOM tree onto html2canvas's cloned DOM
 * and strips any raw oklch/oklab rules from cloned <style> tags so html2canvas never throws.
 */
function sanitizeClonedDomColors(
  originalRoot: HTMLElement,
  clonedDoc: Document,
  sourceWindow: Window = window
): void {
  // 1. Ensure cloned root containers don't expose oklch/oklab
  clonedDoc.documentElement.style.setProperty('background-color', '#ffffff', 'important');
  clonedDoc.documentElement.style.setProperty('color', '#0f172a', 'important');
  if (clonedDoc.body) {
    clonedDoc.body.style.setProperty('background-color', '#ffffff', 'important');
    clonedDoc.body.style.setProperty('color', '#0f172a', 'important');
  }

  // 2. Sanitize any inline <style> blocks inside the cloned document
  clonedDoc.querySelectorAll('style').forEach((styleEl) => {
    const text = styleEl.textContent;
    if (text && UNSUPPORTED_COLOR_REGEX.test(text)) {
      styleEl.textContent = replaceUnsupportedColorFunctions(text);
    }
  });

  // 3. Find the cloned root matching originalRoot
  const origList: HTMLElement[] = [
    originalRoot,
    ...(Array.from(originalRoot.querySelectorAll('*')) as HTMLElement[]),
  ];

  const markerAttr = 'data-pdf-capture-root';
  let clonedRoot = clonedDoc.querySelector(`[${markerAttr}="true"]`) as HTMLElement | null;
  if (!clonedRoot && originalRoot.id) {
    clonedRoot = clonedDoc.getElementById(originalRoot.id);
  }

  if (clonedRoot) {
    // Sanitize ancestors from parentElement up to documentElement
    let origAnc: Element | null = originalRoot.parentElement;
    let clonedAnc: Element | null = clonedRoot.parentElement;
    while (origAnc && clonedAnc) {
      const ancComputed = sourceWindow.getComputedStyle(origAnc);
      const clonedStyle = (clonedAnc as HTMLElement).style;
      if (clonedStyle) {
        for (const prop of COLOR_STYLE_PROPS) {
          const val = ancComputed.getPropertyValue(prop);
          if (val && UNSUPPORTED_COLOR_REGEX.test(val)) {
            clonedStyle.setProperty(prop, replaceUnsupportedColorFunctions(val), 'important');
          }
        }
      }
      origAnc = origAnc.parentElement;
      clonedAnc = clonedAnc.parentElement;
    }

    const clonedList: Element[] = [
      clonedRoot,
      ...Array.from(clonedRoot.querySelectorAll('*')),
    ];

    const count = Math.min(origList.length, clonedList.length);
    for (let i = 0; i < count; i++) {
      const origEl = origList[i];
      const clonedEl = clonedList[i] as HTMLElement;
      const computed = sourceWindow.getComputedStyle(origEl);

      if (clonedEl.style) {
        for (const prop of COLOR_STYLE_PROPS) {
          const val = computed.getPropertyValue(prop);
          if (val && UNSUPPORTED_COLOR_REGEX.test(val)) {
            clonedEl.style.setProperty(prop, replaceUnsupportedColorFunctions(val), 'important');
          }
        }
      }
    }
  }
}

async function waitForImagesAndFonts(doc: Document, root: HTMLElement): Promise<void> {
  try {
    if ('fonts' in doc && doc.fonts?.ready) {
      await doc.fonts.ready;
    }
  } catch {
    // Ignore font loading check errors
  }

  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    images.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.onload = () => resolve();
            img.onerror = () => resolve();
            setTimeout(resolve, 2000);
          })
    )
  );
  await new Promise((resolve) => setTimeout(resolve, 60));
}

function expandCaptureLayoutInClone(clonedDoc: Document, captureWidth: number): void {
  const clonedRoot = clonedDoc.querySelector('[data-pdf-capture-root="true"]') as HTMLElement | null;
  if (!clonedRoot) return;

  clonedDoc.documentElement.style.setProperty('width', `${captureWidth}px`, 'important');
  clonedDoc.documentElement.style.setProperty('max-width', 'none', 'important');
  clonedDoc.documentElement.style.setProperty('overflow', 'visible', 'important');

  if (clonedDoc.body) {
    clonedDoc.body.style.setProperty('width', `${captureWidth}px`, 'important');
    clonedDoc.body.style.setProperty('max-width', 'none', 'important');
    clonedDoc.body.style.setProperty('margin', '0', 'important');
    clonedDoc.body.style.setProperty('padding', '0', 'important');
    clonedDoc.body.style.setProperty('overflow', 'visible', 'important');
  }

  // Un-constrain mobile modal/parent wrappers so the full card lays out at desktop width
  let anc: HTMLElement | null = clonedRoot.parentElement;
  while (anc && anc !== clonedDoc.body && anc !== clonedDoc.documentElement) {
    anc.style.setProperty('position', 'static', 'important');
    anc.style.setProperty('width', `${captureWidth}px`, 'important');
    anc.style.setProperty('min-width', `${captureWidth}px`, 'important');
    anc.style.setProperty('max-width', 'none', 'important');
    anc.style.setProperty('height', 'auto', 'important');
    anc.style.setProperty('max-height', 'none', 'important');
    anc.style.setProperty('overflow', 'visible', 'important');
    anc.style.setProperty('margin', '0', 'important');
    anc.style.setProperty('padding', '0', 'important');
    anc = anc.parentElement;
  }

  clonedRoot.style.setProperty('width', `${captureWidth}px`, 'important');
  clonedRoot.style.setProperty('min-width', `${captureWidth}px`, 'important');
  clonedRoot.style.setProperty('max-width', `${captureWidth}px`, 'important');
  clonedRoot.style.setProperty('overflow', 'visible', 'important');
  clonedRoot.style.setProperty('margin', '0', 'important');

  clonedRoot.querySelectorAll('*').forEach((el) => {
    const htmlEl = el as HTMLElement;
    htmlEl.scrollLeft = 0;
    if (!htmlEl.style) return;
    const cls = typeof htmlEl.className === 'string' ? htmlEl.className : '';
    if (cls.includes('overflow-x-auto') || cls.includes('overflow-auto')) {
      htmlEl.style.setProperty('overflow', 'visible', 'important');
      htmlEl.style.setProperty('max-width', 'none', 'important');
    }
  });
}

function getSafeRenderScale(desiredScale: number, width: number, height: number): number {
  const area = Math.max(1, width * height);
  // Keep canvas under ~14M pixels so iOS Safari / Android Chrome never clip or blank the canvas
  const maxSafeScale = Math.sqrt(14_000_000 / area);
  return Math.max(1.75, Math.min(desiredScale, maxSafeScale));
}

/**
 * Cleanly renders an HTML element to a crisp, lossless A4 PDF and triggers download
 */
export async function downloadElementAsPdf(
  element: HTMLElement,
  filename: string,
  orientation: 'p' | 'portrait' | 'l' | 'landscape' = 'portrait'
): Promise<void> {
  await waitForImagesAndFonts(document, element);
  const [{ jsPDF }, html2canvasMod] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ]);
  const html2canvas = html2canvasMod.default || html2canvasMod;

  const prevMarker = element.getAttribute('data-pdf-capture-root');
  element.setAttribute('data-pdf-capture-root', 'true');

  let canvas: HTMLCanvasElement;
  try {
    const captureWidth = Math.max(900, element.scrollWidth || 0, element.offsetWidth || 0);
    const estHeight = Math.max(element.scrollHeight || 1200, element.offsetHeight || 1200);
    const safeScale = getSafeRenderScale(3, captureWidth, estHeight);

    canvas = await html2canvas(element, {
      scale: safeScale,
      useCORS: true,
      allowTaint: false,
      logging: false,
      backgroundColor: '#ffffff',
      width: captureWidth,
      windowWidth: captureWidth,
      scrollX: 0,
      scrollY: 0,
      onclone: (clonedDoc) => {
        sanitizeClonedDomColors(element, clonedDoc, window);
        expandCaptureLayoutInClone(clonedDoc, captureWidth);
      },
    });
  } finally {
    if (prevMarker === null) {
      element.removeAttribute('data-pdf-capture-root');
    } else {
      element.setAttribute('data-pdf-capture-root', prevMarker);
    }
  }

  // Lossless PNG keeps sharp text and 1px table borders free of JPEG blur
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pdfWidth = pdf.internal.pageSize.getWidth();
  const pdfHeight = pdf.internal.pageSize.getHeight();

  const imgWidth = canvas.width;
  const imgHeight = canvas.height;

  const margin = 4;
  const maxPageWidth = pdfWidth - margin * 2;
  const maxPageHeight = pdfHeight - margin * 2;
  const targetHeight = (imgHeight * maxPageWidth) / imgWidth;

  if (targetHeight <= maxPageHeight * 1.12) {
    // Fit cleanly on a single A4 page aligned to the top while preserving exact aspect ratio
    const fitRatio = Math.min(maxPageWidth / imgWidth, maxPageHeight / imgHeight);
    const drawWidth = imgWidth * fitRatio;
    const drawHeight = imgHeight * fitRatio;
    const x = (pdfWidth - drawWidth) / 2;
    pdf.addImage(imgData, 'PNG', x, 3, drawWidth, drawHeight, undefined, 'SLOW');
  } else {
    // Multi-page slicing for genuinely tall content
    let heightLeft = targetHeight;
    let position = margin;

    pdf.addImage(imgData, 'PNG', margin, position, maxPageWidth, targetHeight, undefined, 'SLOW');
    heightLeft -= maxPageHeight;

    while (heightLeft > 0) {
      position -= maxPageHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', margin, position, maxPageWidth, targetHeight, undefined, 'SLOW');
      heightLeft -= maxPageHeight;
    }
  }

  const finalName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(finalName);
}


function sanitizeFilenamePart(raw: string): string {
  return String(raw || 'Report_Card')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Report_Card';
}

interface RenderPdfLayoutContext {
  jsPDF: typeof import('jspdf').jsPDF;
  html2canvas: any;
  pdfWidth: number;
  pdfHeight: number;
  margin: number;
  maxPageWidth: number;
  maxPageHeight: number;
  baseA4Width: number;
  desiredScale: number;
  iframe: HTMLIFrameElement;
  iframeDoc: Document;
  iframeWin: Window;
}

async function createReportIframeContext(
  cardCount: number,
  marginMm = 8
): Promise<RenderPdfLayoutContext> {
  const [{ jsPDF }, html2canvasMod] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ]);
  const html2canvas = html2canvasMod.default || html2canvasMod;

  const probe = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const pdfWidth = probe.internal.pageSize.getWidth();
  const pdfHeight = probe.internal.pageSize.getHeight();
  const rawMargin = Number(marginMm);
  const margin = Number.isFinite(rawMargin) ? Math.max(4, Math.min(25, rawMargin)) : 8;
  const maxPageWidth = pdfWidth - margin * 2;
  const maxPageHeight = pdfHeight - margin * 2;
  const desiredScale = cardCount > 25 ? 2.5 : 3;
  const baseA4Width = Math.max(480, Math.round((maxPageWidth / 25.4) * 96));

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.top = '-99999px';
  iframe.style.left = '-99999px';
  iframe.style.width = `${baseA4Width}px`;
  iframe.style.height = '1200px';
  iframe.style.border = 'none';
  iframe.style.backgroundColor = '#ffffff';
  iframe.style.zIndex = '-9999';
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  const iframeWin = iframe.contentWindow || window;
  if (!iframeDoc) {
    document.body.removeChild(iframe);
    throw new Error('Unable to initialize isolated PDF rendering frame.');
  }

  return {
    jsPDF,
    html2canvas,
    pdfWidth,
    pdfHeight,
    margin,
    maxPageWidth,
    maxPageHeight,
    baseA4Width,
    desiredScale,
    iframe,
    iframeDoc,
    iframeWin,
  };
}

async function renderHtmlCardIntoPdfPage(
  ctx: RenderPdfLayoutContext,
  html: string,
  pdf: any,
  addNewPage: boolean
): Promise<void> {
  if (addNewPage) {
    pdf.addPage();
  }

  ctx.iframe.style.width = `${ctx.baseA4Width}px`;
  ctx.iframeDoc.open();
  ctx.iframeDoc.write(html);
  ctx.iframeDoc.close();

  ctx.iframeDoc.querySelectorAll('.toolbar').forEach((el) => el.remove());

  const targetEl =
    (ctx.iframeDoc.querySelector('.report-sheet') as HTMLElement) ||
    ctx.iframeDoc.body;

  targetEl.style.padding = '0';
  targetEl.style.margin = '0';
  targetEl.style.width = `${ctx.baseA4Width}px`;
  targetEl.style.maxWidth = `${ctx.baseA4Width}px`;
  targetEl.style.boxSizing = 'border-box';

  await waitForImagesAndFonts(ctx.iframeDoc, targetEl);

  const captureWidth = Math.max(ctx.baseA4Width, targetEl.scrollWidth || ctx.baseA4Width);
  if (captureWidth > ctx.baseA4Width) {
    ctx.iframe.style.width = `${captureWidth}px`;
  }
  targetEl.style.width = `${captureWidth}px`;
  targetEl.style.maxWidth = `${captureWidth}px`;

  const targetPageHeightPx = Math.floor(captureWidth * (ctx.maxPageHeight / ctx.maxPageWidth));
  const measuredHeight = targetEl.scrollHeight || targetPageHeightPx;
  const estHeight = Math.max(measuredHeight, targetPageHeightPx);
  const safeScale = getSafeRenderScale(ctx.desiredScale, captureWidth, estHeight);

  targetEl.setAttribute('data-pdf-capture-root', 'true');

  const canvas = await ctx.html2canvas(targetEl, {
    scale: safeScale,
    useCORS: true,
    allowTaint: false,
    logging: false,
    backgroundColor: '#ffffff',
    width: captureWidth,
    windowWidth: captureWidth,
    scrollX: 0,
    scrollY: 0,
    onclone: (clonedDoc: Document) => {
      sanitizeClonedDomColors(targetEl, clonedDoc, ctx.iframeWin);
    },
  });

  const imgData = canvas.toDataURL('image/png');
  const fitRatio = Math.min(ctx.maxPageWidth / canvas.width, ctx.maxPageHeight / canvas.height);
  const drawWidth = canvas.width * fitRatio;
  const drawHeight = canvas.height * fitRatio;
  const x = (ctx.pdfWidth - drawWidth) / 2;

  pdf.addImage(imgData, 'PNG', x, ctx.margin, drawWidth, drawHeight, undefined, 'SLOW');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Renders standalone HTML report card documents in an isolated offscreen iframe
 * sized to A4 portrait proportions (794px @ 96dpi) and dynamically fitted so
 * tables and typography cover the full A4 page cleanly without clipping.
 */
export async function downloadHtmlReportCardsAsPdf(
  htmlCards: string[],
  filename: string,
  progressCallback?: (current: number, total: number) => void,
  marginMm = 8
): Promise<void> {
  if (htmlCards.length === 0) return;

  const ctx = await createReportIframeContext(htmlCards.length, marginMm);
  const pdf = new ctx.jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  try {
    for (let i = 0; i < htmlCards.length; i++) {
      if (progressCallback) progressCallback(i + 1, htmlCards.length);
      await renderHtmlCardIntoPdfPage(ctx, htmlCards[i], pdf, i > 0);
    }

    const finalName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
    pdf.save(finalName);
  } finally {
    document.body.removeChild(ctx.iframe);
  }
}

export interface FolderReportCardItem {
  html: string;
  filename: string;
}

/**
 * Renders each learner's report card into an individual A4 PDF file placed inside a named folder
 * within a downloadable ZIP archive (`<folderName>/<student_file>.pdf`).
 */
export async function downloadHtmlReportCardsToFolderZip(options: {
  items: FolderReportCardItem[];
  folderName: string;
  zipFilename?: string;
  progressCallback?: (current: number, total: number) => void;
  marginMm?: number;
}): Promise<{ folderName: string; fileCount: number }> {
  const { items, folderName, zipFilename, progressCallback, marginMm = 8 } = options;
  if (items.length === 0) {
    return { folderName, fileCount: 0 };
  }

  const safeFolder = sanitizeFilenamePart(folderName);
  const [ctx, { default: JSZip }] = await Promise.all([
    createReportIframeContext(items.length, marginMm),
    import('jszip'),
  ]);
  const zip = new JSZip();
  const folder = zip.folder(safeFolder) || zip;
  const usedNames = new Set<string>();

  try {
    for (let i = 0; i < items.length; i++) {
      if (progressCallback) progressCallback(i + 1, items.length);
      const item = items[i];
      const pdf = new ctx.jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      await renderHtmlCardIntoPdfPage(ctx, item.html, pdf, false);

      const rawBase = sanitizeFilenamePart(item.filename.replace(/\.pdf$/i, ''));
      let uniqueBase = rawBase;
      let suffix = 2;
      while (usedNames.has(uniqueBase.toLowerCase())) {
        uniqueBase = `${rawBase}_${suffix}`;
        suffix++;
      }
      usedNames.add(uniqueBase.toLowerCase());

      const pdfBuffer = pdf.output('arraybuffer');
      folder.file(`${uniqueBase}.pdf`, pdfBuffer);
    }

    const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    const outZipName = zipFilename
      ? (zipFilename.toLowerCase().endsWith('.zip') ? zipFilename : `${zipFilename}.zip`)
      : `${safeFolder}.zip`;
    triggerBlobDownload(zipBlob, outZipName);
    return { folderName: safeFolder, fileCount: items.length };
  } finally {
    document.body.removeChild(ctx.iframe);
  }
}

/**
 * Attempts to write individual PDFs directly into a user-selected OS folder when supported
 * outside an embedded frame, seamlessly falling back to downloading a zipped folder otherwise.
 */
export async function saveHtmlReportCardsToFolder(options: {
  items: FolderReportCardItem[];
  folderName: string;
  zipFilename?: string;
  progressCallback?: (current: number, total: number) => void;
  marginMm?: number;
}): Promise<{ mode: 'directory' | 'zip'; folderName: string; fileCount: number }> {
  const { items, folderName, progressCallback, marginMm = 8 } = options;
  if (items.length === 0) {
    return { mode: 'zip', folderName, fileCount: 0 };
  }

  const canPickDirectory =
    typeof window !== 'undefined' &&
    typeof (window as any).showDirectoryPicker === 'function' &&
    window.self === window.top;

  if (canPickDirectory) {
    try {
      const rootDir = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
      const safeFolder = sanitizeFilenamePart(folderName);
      const subDir = await rootDir.getDirectoryHandle(safeFolder, { create: true });
      const ctx = await createReportIframeContext(items.length, marginMm);
      const usedNames = new Set<string>();

      try {
        for (let i = 0; i < items.length; i++) {
          if (progressCallback) progressCallback(i + 1, items.length);
          const item = items[i];
          const pdf = new ctx.jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4',
            compress: true,
          });
          await renderHtmlCardIntoPdfPage(ctx, item.html, pdf, false);

          const rawBase = sanitizeFilenamePart(item.filename.replace(/\.pdf$/i, ''));
          let uniqueBase = rawBase;
          let suffix = 2;
          while (usedNames.has(uniqueBase.toLowerCase())) {
            uniqueBase = `${rawBase}_${suffix}`;
            suffix++;
          }
          usedNames.add(uniqueBase.toLowerCase());

          const fileHandle = await subDir.getFileHandle(`${uniqueBase}.pdf`, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(pdf.output('arraybuffer'));
          await writable.close();
        }
        return { mode: 'directory', folderName: safeFolder, fileCount: items.length };
      } finally {
        document.body.removeChild(ctx.iframe);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        throw err;
      }
      // Fall back to ZIP folder download if directory API is blocked or fails
    }
  }

  const zipResult = await downloadHtmlReportCardsToFolderZip(options);
  return { mode: 'zip', ...zipResult };
}

