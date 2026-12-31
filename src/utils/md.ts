import { CalloutIcon } from "../types";
import markdownTable from "markdown-table";

import AbortController from "abort-controller";
import fetch from "node-fetch";

const longestBacktickRun = (text: string): number => {
  const runs = text.match(/`+/g);
  return runs ? Math.max(...runs.map((run) => run.length)) : 0;
};

export const escapeMarkdown = (text: string): string => {
  const urlPattern = /(https?:\/\/[^\s<>]+|www\.[^\s<>]+)/;
  return text
    .split(urlPattern)
    .map((part, i) => (i % 2 === 1 ? part : escapeMarkdownSyntax(part)))
    .join("");
};

const escapeMarkdownSyntax = (text: string): string => {
  return (
    text
      .replace(/([\\`*_[\]<>~|&])/g, "\\$1")
      .replace(/(^|\n)([ \t]*)([#>+=-])/g, "$1$2\\$3")
      .replace(/(^|\n)([ \t]*\d+)([.)])/g, "$1$2\\$3")
  );
};

export const escapeHtml = (text: string): string => {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
};

export const inlineCode = (text: string) => {
  const fence = "`".repeat(longestBacktickRun(text) + 1);
  const needsPadding =
    text.startsWith("`") ||
    text.endsWith("`") ||
    (text.startsWith(" ") && text.endsWith(" ") && text.trim() !== "");
  const content = needsPadding ? ` ${text} ` : text;
  return `${fence}${content}${fence}`;
};

export const inlineEquation = (text: string) => {
  return `$${text}$`;
};

export const bold = (text: string) => {
  return `**${text}**`;
};

export const italic = (text: string) => {
  return `_${text}_`;
};

export const strikethrough = (text: string) => {
  return `~~${text}~~`;
};

export const underline = (text: string) => {
  return `<u>${text}</u>`;
};

/**
 * Whether emphasis delimiters around `text` are parsed as emphasis, given the
 * characters just outside them ("" for the start or end of the text).
 * See https://spec.commonmark.org/0.31.2/#emphasis-and-strong-emphasis
 */
export const canUseDelimiters = (
  text: string,
  before: string,
  after: string,
  delimiter: "*" | "_" | "~",
): boolean => {
  // Parsers disagree on whether non-ASCII symbols count as punctuation, so
  // take the stricter reading on each side.
  const isBoundary = (char: string) =>
    char === "" || /^[\s\p{P}$+<=>^`|~]$/u.test(char);
  const isPunctuation = (char: string) => /^[\p{P}\p{S}]$/u.test(char);

  const chars = Array.from(text);
  const sideWorks = (outer: string, inner: string) =>
    isBoundary(outer) || (delimiter !== "_" && !isPunctuation(inner));
  return (
    sideWorks(before, chars[0]) && sideWorks(after, chars[chars.length - 1])
  );
};

export const link = (text: string, href: string) => {
  return `[${text}](${href})`;
};

export const codeBlock = (text: string, language?: string) => {
  if (!text) return "";
  // Ensure a valid language, default to "plaintext" if missing
  let lang =
    language && language.trim() ? language.toLowerCase() : "plaintext";
  if (lang === "plain text") lang = "text";
  const fence = "`".repeat(Math.max(3, longestBacktickRun(text) + 1));
  const code = text.replace(/^(?:[ \t]*\r?\n)+/, "").replace(/\s+$/, "");
  return `${fence}${lang}
${code}
${fence}`;
};

export const equation = (text: string) => {
  return `$$
${text}
$$`;
};

export const heading1 = (text: string) => {
  return `# ${text}`;
};

export const heading2 = (text: string) => {
  return `## ${text}`;
};

export const heading3 = (text: string) => {
  return `### ${text}`;
};

export const quote = (text: string) => {
  // the replace is done to handle multiple lines
  return `> ${text.replace(/\n/g, "  \n> ")}`;
};

export const callout = (text: string, icon?: CalloutIcon) => {
  let emoji: string | undefined;
  if (icon?.type === "emoji") {
    emoji = icon.emoji;
  }

  // the replace is done to handle multiple lines
  const formattedText = text.replace(/\n/g, "  \n> ");
  const formattedEmoji = emoji ? emoji + " " : "";
  const headingMatch = formattedText.match(/^(#{1,6})\s+([.*\s\S]+)/);
  if (headingMatch) {
    const headingLevel = headingMatch[1].length;
    const headingContent = headingMatch[2];
    return `> ${"#".repeat(headingLevel)} ${formattedEmoji}${headingContent}`;
  }
  return `> ${formattedEmoji}${formattedText}`;
};

export const bullet = (text: string, count?: number) => {
  let renderText = text.trim();
  return count ? `${count}. ${renderText}` : `- ${renderText}`;
};

export const todo = (text: string, checked: boolean) => {
  return checked ? `- [x] ${text}` : `- [ ] ${text}`;
};

// One deadline for the whole download. node-fetch's own `timeout` option misses
// a response that stalls right after `Content-Encoding: deflate` headers.
const download = async (
  href: string,
  timeoutMs: number,
): Promise<ArrayBuffer> => {
  // imported, since AbortController is only global from Node 15
  const controller = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`network timeout at: ${href}`));
      controller.abort();
    }, timeoutMs);
  });
  const body = async () => {
    // the package's AbortSignal type lacks the newer `reason` fields
    const signal = controller.signal as AbortSignal;
    const res = await fetch(href, { signal });
    return res.arrayBuffer();
  };
  try {
    return await Promise.race([body(), deadline]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export const image = async (
  alt: string,
  href: string,
  convertToBase64: boolean = false,
  timeoutMs: number = 30000,
): Promise<string> => {
  // In case the user does not want to convert the images to Base64
  // or the image is already base64
  if (!convertToBase64 || href.startsWith("data:")) {
    if (href.startsWith("data:")) {
      // Extract base64 data, i.e. the string after 'data:mime/type;base64,'
      const base64 = href.split(",").pop();

      // This overrides incorrect data: string format to png
      // so that browsers can correctly render the data
      return `![${alt}](data:image/png;base64,${base64})`;
    }

    return `![${alt}](${href})`;
  } else {
    // Otherwise, download the image and convert it to base64
    const buf = await download(href, timeoutMs);

    const base64 = Buffer.from(buf).toString("base64");

    return `![${alt}](data:image/png;base64,${base64})`;
  }
};

export const addTabSpace = (text: string, n = 0) => {
  const tab = "    ";
  for (let i = 0; i < n; i++) {
    if (text.includes("\n")) {
      const multiLineText = text.split(/(?:^|\n)/).join(`\n${tab}`);
      text = tab + multiLineText;
    } else text = tab + text;
  }
  return text;
};

export const divider = () => {
  return "---";
};

export const toggle = (summary?: string, children?: string) => {
  if (!summary) return children || "";
  return `<details>
<summary>${summary}</summary>
${children || ""}
</details>\n\n`;
};

// A pipe ends the cell even inside code or a URL, unless a backslash escapes it.
// See https://github.github.com/gfm/#example-200
const escapeCellPipes = (cell: string) =>
  cell.replace(/(\\*)\|/g, (match, slashes: string) =>
    slashes.length % 2 === 1 ? match : `${slashes}\\|`,
  );

export const table = (cells: string[][]) => {
  return markdownTable(cells.map((row) => row.map(escapeCellPipes)));
};
