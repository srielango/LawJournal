import type { PdfRenderer, PdfRenderResult, PublicationPdfInput } from '../ports/pdf-renderer.js';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Local preview renderer returning print-ready HTML until the official PDF publication template
 * is provided and Cloudflare Browser Rendering / local Chromium rendering is wired in Milestone 5.
 */
export class HtmlPdfPreviewRenderer implements PdfRenderer {
  async renderArticle(input: PublicationPdfInput): Promise<PdfRenderResult> {
    const authors = escapeHtml(input.authors.join(', '));
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(input.title)}</title>
  <style>
    @page { size: A4; margin: 24mm 20mm; }
    body { font-family: Georgia, serif; color: #111827; line-height: 1.6; max-width: 720px; margin: 0 auto; }
    h1 { font-size: 22pt; margin-bottom: 6pt; }
    .meta { font-size: 11pt; color: #4b5563; margin-bottom: 18pt; }
    .abstract { border-left: 3px solid #1e3a8a; padding-left: 12pt; margin-bottom: 18pt; font-style: italic; }
  </style>
</head>
<body>
  <article>
    <h1>${escapeHtml(input.title)}</h1>
    <div class="meta">${authors}</div>
    <section class="abstract"><strong>Abstract:</strong> ${escapeHtml(input.abstract)}</section>
    <main>${input.bodyHtml}</main>
  </article>
</body>
</html>`;

    return {
      contentType: 'text/html',
      body: html,
    };
  }
}
