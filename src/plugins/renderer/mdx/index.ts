import { BaseRendererPlugin } from '../../../core/renderer/index';
import { blockTransformers } from './transformers/blocks';
import { annotationTransformers } from './transformers/annotations';
import { createDefaultVariableResolvers } from './resolvers';
import { databasePropertyTransformers } from './transformers/database-properties';
import { formatAsMarkdownTable, transformDatabaseToTable } from './helpers';
import {
  NotionPageProperties,
  NotionPageProperty,
  NotionRichTextItem,
} from '../../../types/notion';

export interface FrontmatterConfig {
  include?: string[];
  exclude?: string[];
  rename?: Record<string, string>;
  defaults?: Record<string, any>;
  transform?: Record<
    string,
    (
      property: NotionPageProperty,
      allProperties: NotionPageProperties,
    ) => string
  >;
}

export type FrontmatterOptions = boolean | FrontmatterConfig;

export interface MDXRendererConfig {
  frontmatter?: FrontmatterOptions;
}

export class MDXRenderer extends BaseRendererPlugin {
  protected override joinRichText(
    richText: NotionRichTextItem[],
    parts: string[],
  ): string {
    if (
      this.context.transformers.annotations.code !== annotationTransformers.code
    ) {
      return super.joinRichText(richText, parts);
    }

    // Touching backticks form a single delimiter. Separate them without adding text.
    let endsInCode = false;
    return parts
      .map((part, index) => {
        if (!part) return part;
        const code = richText[index].annotations.code;
        const separate = endsInCode && code && part.startsWith('`');
        endsInCode = code && part.endsWith('`');
        return separate ? '<wbr />' + part : part;
      })
      .join('');
  }

  protected template = `{{{frontmatter}}}{{{imports}}}{{{content}}}`;

  constructor(config: MDXRendererConfig = {}) {
    super();

    // Store configuration in metadata
    this.addMetadata('config', config);

    // Initialize transformers
    this.createBlockTransformers(blockTransformers);
    this.createAnnotationTransformers(annotationTransformers);
    this.createPropertyTransformers(databasePropertyTransformers);

    // register utilities if any
    this.addUtil('formatAsMarkdownTable', formatAsMarkdownTable);
    this.addUtil('transformDatabaseToTable', transformDatabaseToTable);

    // Initialize resolvers
    const resolvers = createDefaultVariableResolvers();
    Object.entries(resolvers).forEach(([name, resolver]) => {
      this.addVariable(name, resolver);
    });
  }
}
