import JSZip from 'jszip';
import { Book, BookFormat, Chapter } from '../types';
import { detectLanguageFromText } from './offlineDict';

const COVER_ACCENTS = ['#283845', '#4a5568', '#5e4b3c', '#2c4c3b', '#3f3d56', '#5a3a31'];

function pickAccent(seed: string): string {
  let sum = 0;
  for (let i = 0; i < seed.length; i++) sum += seed.charCodeAt(i);
  return COVER_ACCENTS[sum % COVER_ACCENTS.length];
}

function stripExt(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
}

function countWords(chapters: Chapter[]): number {
  let n = 0;
  for (const ch of chapters) {
    for (const p of ch.paragraphs) {
      n += p.trim().split(/\s+/).filter(Boolean).length;
    }
  }
  return n;
}

function splitParagraphsFromText(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized
    .split(/\n{2,}/)
    .map((b) => b.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((b) => b.length > 0);
  if (blocks.length > 1) return blocks;
  return normalized
    .split('\n')
    .map((b) => b.trim())
    .filter((b) => b.length > 0);
}

function chunkIntoChapters(title: string, paragraphs: string[], chunkSize = 24): Chapter[] {
  if (paragraphs.length === 0) {
    return [{ id: 'ch-1', title: title || 'Текст', paragraphs: ['(Пустой документ)'] }];
  }
  if (paragraphs.length <= chunkSize + 8) {
    return [{ id: 'ch-1', title: title || 'Глава 1', paragraphs }];
  }
  const chapters: Chapter[] = [];
  for (let i = 0; i < paragraphs.length; i += chunkSize) {
    const idx = chapters.length + 1;
    chapters.push({
      id: `ch-${idx}`,
      title: `Часть ${idx}`,
      paragraphs: paragraphs.slice(i, i + chunkSize),
    });
  }
  return chapters;
}

function extractParagraphsFromHtml(html: string): { title?: string; paragraphs: string[] } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const titleEl = doc.querySelector('title, h1, h2');
  const title = titleEl?.textContent?.trim();

  // Remove script/style noise
  doc.querySelectorAll('script, style, nav, noscript').forEach((el) => el.remove());

  const nodes = doc.querySelectorAll('p, h1, h2, h3, blockquote, li');
  const paragraphs: string[] = [];
  nodes.forEach((node) => {
    const txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt.length > 1) {
      paragraphs.push(txt);
    }
  });

  if (paragraphs.length === 0 && doc.body?.textContent) {
    return { title, paragraphs: splitParagraphsFromText(doc.body.textContent) };
  }
  return { title, paragraphs };
}

function parseMarkdown(md: string, fallbackTitle: string): Chapter[] {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const chapters: Chapter[] = [];
  let currentTitle = fallbackTitle || 'Глава 1';
  let buffer: string[] = [];

  const flushBuffer = () => {
    const text = buffer.join('\n').trim();
    buffer = [];
    if (!text) return;
    const paras = splitParagraphsFromText(text).map((p) =>
      p
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^>\s?/, '')
        .trim()
    );
    if (paras.length > 0) {
      chapters.push({
        id: `ch-${chapters.length + 1}`,
        title: currentTitle,
        paragraphs: paras,
      });
    }
  };

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,2}\s+(.+)/);
    if (headingMatch) {
      flushBuffer();
      currentTitle = headingMatch[1].trim();
    } else {
      buffer.push(line);
    }
  }
  flushBuffer();

  return chapters.length > 0 ? chapters : chunkIntoChapters(fallbackTitle, splitParagraphsFromText(md));
}

function parseTxt(text: string, fallbackTitle: string): Chapter[] {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const chapterRegex = /^(chapter|глава|part|часть|book|книга)\s+[\divxlcdm]+[.:]?\s*.*$/i;
  const chapters: Chapter[] = [];
  let currentTitle = fallbackTitle || 'Глава 1';
  let buffer: string[] = [];

  const flush = () => {
    const paras = splitParagraphsFromText(buffer.join('\n'));
    buffer = [];
    if (paras.length > 0) {
      chapters.push({
        id: `ch-${chapters.length + 1}`,
        title: currentTitle,
        paragraphs: paras,
      });
    }
  };

  let foundHeading = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length > 0 && trimmed.length < 90 && chapterRegex.test(trimmed)) {
      foundHeading = true;
      flush();
      currentTitle = trimmed;
    } else {
      buffer.push(line);
    }
  }
  flush();

  if (!foundHeading) {
    return chunkIntoChapters(fallbackTitle, splitParagraphsFromText(text));
  }
  return chapters.length > 0 ? chapters : chunkIntoChapters(fallbackTitle, splitParagraphsFromText(text));
}

function parseFb2(xmlString: string, fallbackTitle: string): { title: string; author: string; chapters: Chapter[] } {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlString, 'application/xml');

  const bookTitle = doc.querySelector('title-info > book-title')?.textContent?.trim() || fallbackTitle;
  const firstName = doc.querySelector('title-info > author > first-name')?.textContent?.trim() || '';
  const lastName = doc.querySelector('title-info > author > last-name')?.textContent?.trim() || '';
  const author = [firstName, lastName].filter(Boolean).join(' ') || 'Неизвестный автор';

  const body = doc.querySelector('body');
  const sections = body ? Array.from(body.querySelectorAll('section')) : [];
  const leafSections = sections.filter((s) => s.querySelectorAll('section').length === 0);

  const chapters: Chapter[] = [];
  if (leafSections.length > 0) {
    leafSections.forEach((section, idx) => {
      const titleNode = section.querySelector(':scope > title');
      const title =
        titleNode?.textContent?.replace(/\s+/g, ' ').trim() || `Глава ${idx + 1}`;
      const pNodes = Array.from(section.querySelectorAll('p'));
      const paragraphs = pNodes
        .filter((p) => !p.closest('title'))
        .map((p) => (p.textContent || '').replace(/\s+/g, ' ').trim())
        .filter(Boolean);
      if (paragraphs.length > 0) {
        chapters.push({ id: `fb2-${idx + 1}`, title, paragraphs });
      }
    });
  } else {
    const pNodes = Array.from(doc.querySelectorAll('body p'));
    const paragraphs = pNodes
      .map((p) => (p.textContent || '').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    return { title: bookTitle, author, chapters: chunkIntoChapters(bookTitle, paragraphs) };
  }

  return {
    title: bookTitle,
    author,
    chapters: chapters.length > 0 ? chapters : [{ id: 'fb2-1', title: bookTitle, paragraphs: ['Текст не найден.'] }],
  };
}

function resolveRelativePath(baseDir: string, rel: string): string {
  const cleanRel = rel.split('#')[0];
  if (!baseDir) return cleanRel;
  const parts = (baseDir + '/' + cleanRel).split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

async function parseEpub(file: File): Promise<{ title: string; author: string; chapters: Chapter[] }> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);

  const containerFile = zip.file('META-INF/container.xml');
  if (!containerFile) {
    throw new Error('Некорректный EPUB: не найден META-INF/container.xml');
  }
  const containerXml = await containerFile.async('text');
  const parser = new DOMParser();
  const containerDoc = parser.parseFromString(containerXml, 'application/xml');
  const opfPath = containerDoc.querySelector('rootfile')?.getAttribute('full-path');
  if (!opfPath) {
    throw new Error('Некорректный EPUB: отсутствует путь к OPF файлу');
  }

  const opfFile = zip.file(opfPath);
  if (!opfFile) {
    throw new Error('Не найден OPF манифест внутри EPUB');
  }

  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';
  const opfXml = await opfFile.async('text');
  const opfDoc = parser.parseFromString(opfXml, 'application/xml');

  const title =
    opfDoc.getElementsByTagName('dc:title')[0]?.textContent?.trim() ||
    opfDoc.querySelector('title')?.textContent?.trim() ||
    stripExt(file.name);
  const author =
    opfDoc.getElementsByTagName('dc:creator')[0]?.textContent?.trim() ||
    opfDoc.querySelector('creator')?.textContent?.trim() ||
    'Неизвестный автор';

  const manifestMap = new Map<string, { href: string; mediaType: string }>();
  opfDoc.querySelectorAll('manifest > item').forEach((item) => {
    const id = item.getAttribute('id');
    const href = item.getAttribute('href');
    const mediaType = item.getAttribute('media-type') || '';
    if (id && href) manifestMap.set(id, { href: decodeURIComponent(href), mediaType });
  });

  const spineIds = Array.from(opfDoc.querySelectorAll('spine > itemref'))
    .map((el) => el.getAttribute('idref'))
    .filter((id): id is string => Boolean(id));

  const chapters: Chapter[] = [];
  for (const idref of spineIds) {
    const item = manifestMap.get(idref);
    if (!item) continue;
    const path = resolveRelativePath(opfDir, item.href);
    const entry = zip.file(path) || zip.file(item.href);
    if (!entry) continue;
    const xhtml = await entry.async('text');
    const extracted = extractParagraphsFromHtml(xhtml);
    const totalChars = extracted.paragraphs.reduce((acc, p) => acc + p.length, 0);
    if (totalChars < 40) continue; // skip cover/tiny spacer docs
    chapters.push({
      id: `epub-${chapters.length + 1}`,
      title: extracted.title || `Глава ${chapters.length + 1}`,
      paragraphs: extracted.paragraphs,
    });
  }

  return {
    title,
    author,
    chapters: chapters.length > 0 ? chapters : [{ id: 'epub-1', title, paragraphs: ['Не удалось извлечь текст из глав EPUB.'] }],
  };
}

async function parsePdf(file: File): Promise<{ title: string; author: string; chapters: Chapter[] }> {
  const pdfjs = await import('pdfjs-dist');
  // Use CDN-free fake worker fallback when running in strict environments by bundling workerSrc if available
  try {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url
    ).toString();
  } catch {
    // fallback without explicit worker url
  }

  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data, useSystemFonts: true });
  const pdf = await loadingTask.promise;

  const meta = await pdf.getMetadata().catch(() => null);
  const info = (meta?.info || {}) as Record<string, unknown>;
  const title = (typeof info.Title === 'string' && info.Title.trim()) || stripExt(file.name);
  const author = (typeof info.Author === 'string' && info.Author.trim()) || 'PDF документ';

  const pagesPerChapter = 4;
  const chapters: Chapter[] = [];
  const totalPages = Math.min(pdf.numPages, 250);

  for (let start = 1; start <= totalPages; start += pagesPerChapter) {
    const end = Math.min(totalPages, start + pagesPerChapter - 1);
    const paragraphs: string[] = [];

    for (let pageNum = start; pageNum <= end; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = '';
      let lastY: number | null = null;

      for (const item of content.items) {
        if (!('str' in item)) continue;
        const text = item.str;
        const y = Array.isArray(item.transform) ? item.transform[5] : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 6) {
          if (currentLine.trim()) lines.push(currentLine.trim());
          currentLine = text;
        } else {
          currentLine += (currentLine && text && !currentLine.endsWith(' ') && !text.startsWith(' ') ? ' ' : '') + text;
        }
        if (y !== null) lastY = y;
      }
      if (currentLine.trim()) lines.push(currentLine.trim());

      // Join lines into smooth paragraphs
      let buf = '';
      for (const line of lines) {
        if (buf && (/[.!?…»"]$/.test(buf) && /^[A-ZА-ЯЁ«"]/.test(line))) {
          paragraphs.push(buf.trim());
          buf = line;
        } else {
          buf += (buf ? ' ' : '') + line;
        }
      }
      if (buf.trim()) paragraphs.push(buf.trim());
    }

    if (paragraphs.length > 0) {
      chapters.push({
        id: `pdf-${chapters.length + 1}`,
        title: start === end ? `Страница ${start}` : `Страницы ${start}–${end}`,
        paragraphs,
      });
    }
  }

  return {
    title,
    author,
    chapters: chapters.length > 0 ? chapters : [{ id: 'pdf-1', title, paragraphs: ['Текстовый слой в PDF не найден (возможно, это скан).'] }],
  };
}

export async function importBookFile(file: File): Promise<Book> {
  const nameLower = file.name.toLowerCase();
  const baseTitle = stripExt(file.name);
  let format: BookFormat = 'TXT';
  let title = baseTitle;
  let author = 'Локальный файл';
  let chapters: Chapter[] = [];

  if (nameLower.endsWith('.epub')) {
    format = 'EPUB';
    const res = await parseEpub(file);
    title = res.title;
    author = res.author;
    chapters = res.chapters;
  } else if (nameLower.endsWith('.fb2')) {
    format = 'FB2';
    const text = await file.text();
    const res = parseFb2(text, baseTitle);
    title = res.title;
    author = res.author;
    chapters = res.chapters;
  } else if (nameLower.endsWith('.pdf')) {
    format = 'PDF';
    const res = await parsePdf(file);
    title = res.title;
    author = res.author;
    chapters = res.chapters;
  } else if (nameLower.endsWith('.html') || nameLower.endsWith('.htm')) {
    format = 'HTML';
    const text = await file.text();
    const extracted = extractParagraphsFromHtml(text);
    if (extracted.title) title = extracted.title;
    chapters = chunkIntoChapters(title, extracted.paragraphs);
  } else if (nameLower.endsWith('.md')) {
    format = 'MD';
    const text = await file.text();
    chapters = parseMarkdown(text, baseTitle);
  } else {
    format = 'TXT';
    const text = await file.text();
    chapters = parseTxt(text, baseTitle);
  }

  const sampleText = chapters[0]?.paragraphs.slice(0, 3).join(' ') || '';
  const language = detectLanguageFromText(sampleText);

  return {
    id: `book-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: title || baseTitle || 'Новая книга',
    author,
    format,
    language,
    coverAccent: pickAccent(title + file.name),
    chapters,
    addedAt: Date.now(),
    lastReadAt: Date.now(),
    currentChapterIndex: 0,
    currentParagraphIndex: 0,
    progress: 0,
    wordCount: countWords(chapters),
    fileSizeBytes: file.size,
  };
}
