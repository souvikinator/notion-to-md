import { NotionAnnotationType } from '../../../../types/notion';
import { AnnotationTransformer } from '../../../../types/renderer';

function wrapMarkdown(text: string, marker: string): string {
  const content = text.trim();
  if (!content) return text;

  // Keep the original whitespace outside the delimiters, including on nested annotations.
  return text.replace(content, () => `${marker}${content}${marker}`);
}

export const annotationTransformers: Partial<
  Record<NotionAnnotationType, AnnotationTransformer>
> = {
  bold: {
    transform: async ({ text, metadata }) =>
      metadata?.html ? `<strong>${text}</strong>` : wrapMarkdown(text, '**'),
  },

  italic: {
    transform: async ({ text, metadata }) =>
      metadata?.html ? `<i>${text}</i>` : wrapMarkdown(text, '*'),
  },

  strikethrough: {
    transform: async ({ text, metadata }) =>
      metadata?.html ? `<strike>${text}</strike>` : wrapMarkdown(text, '~~'),
  },

  code: {
    transform: async ({ text, metadata }) =>
      metadata?.html ? `<code>${text}</code>` : wrapMarkdown(text, '`'),
  },

  underline: {
    transform: async ({ text }) => `<u>${text}</u>`,
  },

  link: {
    transform: async ({ text, link, metadata }) => {
      if (!link?.url) return text;
      return !metadata?.html
        ? `[${text}](${link.url})`
        : `<a href="${link.url}">${text}</a>`;
    },
  },

  equation: {
    transform: async ({ text, metadata }) =>
      metadata?.html ? `<code>${text}</code>` : wrapMarkdown(text, '$'),
  },
};
