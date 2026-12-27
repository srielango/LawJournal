import { Fragment, type ReactNode } from 'react';
import type { TiptapDoc, TiptapMark, TiptapNode } from '@lawjournal/shared';

function isSafeHref(href: unknown): href is string {
  if (typeof href !== 'string') return false;
  try {
    const parsed = new URL(href);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function applyMarks(text: string, marks: TiptapMark[] | undefined, key: string): ReactNode {
  if (!marks || marks.length === 0) return text;

  return marks.reduce<ReactNode>((acc, mark, index) => {
    const markKey = `${key}-m${index}`;
    switch (mark.type) {
      case 'bold':
        return <strong key={markKey}>{acc}</strong>;
      case 'italic':
        return <em key={markKey}>{acc}</em>;
      case 'strike':
        return <s key={markKey}>{acc}</s>;
      case 'code':
        return (
          <code
            key={markKey}
            className="rounded bg-stone-100 px-1 py-0.5 font-mono text-[0.9em] text-stone-800"
          >
            {acc}
          </code>
        );
      case 'link':
        return isSafeHref(mark.attrs?.href) ? (
          <a
            key={markKey}
            href={mark.attrs.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-900 underline decoration-blue-300 hover:decoration-blue-900"
          >
            {acc}
          </a>
        ) : (
          <Fragment key={markKey}>{acc}</Fragment>
        );
      default:
        return <Fragment key={markKey}>{acc}</Fragment>;
    }
  }, text);
}

function renderNode(node: TiptapNode, key: string): ReactNode {
  const children = node.content?.map((child, idx) => renderNode(child, `${key}-${idx}`));

  switch (node.type) {
    case 'text':
      return (
        <Fragment key={key}>
          {applyMarks(node.text ?? '', node.marks, key)}
        </Fragment>
      );
    case 'paragraph':
      return (
        <p key={key} className="leading-relaxed text-stone-800">
          {children && children.length > 0 ? children : <br />}
        </p>
      );
    case 'heading': {
      const rawLevel = node.attrs?.level;
      const level = typeof rawLevel === 'number' ? rawLevel : 2;
      if (level <= 2) {
        return (
          <h2 key={key} className="pt-4 font-serif text-xl font-bold text-stone-900">
            {children}
          </h2>
        );
      }
      if (level === 3) {
        return (
          <h3 key={key} className="pt-3 font-serif text-lg font-semibold text-stone-900">
            {children}
          </h3>
        );
      }
      return (
        <h4 key={key} className="pt-2 font-serif text-base font-semibold text-stone-900">
          {children}
        </h4>
      );
    }
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="border-l-4 border-blue-900 pl-4 font-serif italic text-stone-700"
        >
          {children}
        </blockquote>
      );
    case 'bulletList':
      return (
        <ul key={key} className="list-disc space-y-1 pl-6 text-stone-800">
          {children}
        </ul>
      );
    case 'orderedList':
      return (
        <ol key={key} className="list-decimal space-y-1 pl-6 text-stone-800">
          {children}
        </ol>
      );
    case 'listItem':
      return <li key={key}>{children}</li>;
    case 'horizontalRule':
      return <hr key={key} className="my-6 border-stone-200" />;
    case 'hardBreak':
      return <br key={key} />;
    default:
      return <Fragment key={key}>{children}</Fragment>;
  }
}

interface TiptapDocumentRendererProps {
  doc: TiptapDoc;
}

/**
 * Deterministic JSON-to-JSX renderer for published Tiptap manuscripts.
 * Avoids dangerouslySetInnerHTML entirely.
 */
export function TiptapDocumentRenderer({ doc }: TiptapDocumentRendererProps) {
  if (!doc.content || doc.content.length === 0) {
    return (
      <p className="text-sm italic text-stone-500">
        No formatted article body is available for this entry.
      </p>
    );
  }

  return (
    <div className="space-y-4 text-[15px]">
      {doc.content.map((node, index) => renderNode(node, `root-${index}`))}
    </div>
  );
}
