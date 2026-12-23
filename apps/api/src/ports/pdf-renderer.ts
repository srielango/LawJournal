export interface PublicationPdfInput {
  articleId: string;
  title: string;
  abstract: string;
  authors: string[];
  bodyHtml: string;
}

export interface PdfRenderResult {
  contentType: 'application/pdf' | 'text/html';
  body: Uint8Array | string;
}

export interface PdfRenderer {
  renderArticle(input: PublicationPdfInput): Promise<PdfRenderResult>;
}
