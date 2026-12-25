/**
 * The Markdown a Journal piece may use, and nothing else: paragraphs, one kind of heading, quotations,
 * code, pictures with a caption, and in a line emphasis, code and links. That is what the reader has a look for.
 * It becomes plain data, never HTML, so nothing in a piece can turn into markup or a script. Whatever is not
 * known is refused with its line, and not guessed at.
 */
import { file, hidden, isWeb, rawHtml } from './schemas.ts';

export type Inline = string | { strong: Inline[] } | { em: Inline[] } | { code: string } | { link: Inline[]; href: string };
export type Block =
  | { p: Inline[] }
  | { heading: Inline[] }
  | { quote: Inline[] }
  | { image: string; alt: string; caption?: string }
  | { code: string };

/** Stands for a picture that is still to come. Only the samples have one. */
export const EMPTY = 'empty';

/** Within the site, to a web page, or an email address. */
const leads = (href: string) => /^\/(?![\/\\])[\w\-./#]*$/.test(href) || /^mailto:[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(href) || isWeb(href);

/** Where a mark closes again, past escapes, code and the longer mark. */
const close = (text: string, from: number, mark: '*' | '**') => {
  for (let i = from; i < text.length; i++) {
    if (text[i] === '\\') i++;
    else if (text[i] === '`') { const end = text.indexOf('`', i + 1); if (end < 0) return -1; i = end; }
    else if (text.startsWith('**', i)) {
      if (mark === '**') { if (text[i - 1] !== ' ' && i > from) return i; } else { const end = close(text, i + 2, '**'); if (end < 0) return -1; i = end + 1; }
    } else if (mark === '*' && text[i] === '*' && text[i - 1] !== ' ' && i > from) return i;
  }
  return -1;
};

const inline = (text: string): Inline[] => {
  const parts: Inline[] = [];
  const say = (more: string) => { if (typeof parts.at(-1) === 'string') parts[parts.length - 1] += more; else parts.push(more); };
  for (let i = 0; i < text.length;) {
    const rest = text.slice(i), one = text[i];
    if (one === '\\') {
      if (!/^\\[!-\/:-@[-`{-~]/.test(rest)) throw new Error('has a backslash that stands before nothing');
      say(rest[1]); i += 2;
    } else if (one === '`') {
      const end = text.indexOf('`', i + 1);
      if (end <= i + 1) throw new Error('has code that does not close, or more than one ` in a row');
      parts.push({ code: text.slice(i + 1, end) }); i = end + 1;
    } else if (rest.startsWith('![')) throw new Error('has a picture within a line. It needs a paragraph of its own');
    else if (one === '[') {
      const found = rest.match(/^\[((?:\\.|[^\\[\]])+)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)/);
      if (found) {
        if (!leads(found[2])) throw new Error(`has a link that is not allowed: ${found[2].slice(0, 60)}`);
        parts.push({ link: inline(found[1]), href: found[2] }); i += found[0].length;
      } else {
        if (/^\[[^\]]*\]\s?[(\[]/.test(rest) || /^\[\^/.test(rest)) throw new Error('has a link that cannot be read. Write [words](https://address)');
        say(one); i++;
      }
    } else if (one === '*') {
      const mark = rest.startsWith('**') ? '**' : '*', from = i + mark.length;
      if ((from === text.length || text[from] === ' ') && (i === 0 || text[i - 1] === ' ')) { say(mark); i = from; continue; }
      const end = text[from] === ' ' || text[from] === '*' ? -1 : close(text, from, mark);
      if (end < 0) throw new Error('has a * that does not close. For the sign itself write \\*');
      const inner = inline(text.slice(from, end));
      parts.push(mark === '*' ? { em: inner } : { strong: inner }); i = end + mark.length;
    } else {
      if (one === '_' && !/\w$/.test(text.slice(0, i)) && /^_+[^\s_].*?_(?!\w)/.test(rest)) throw new Error('has _emphasis_. Write *emphasis*, or \\_ for the sign itself');
      if (rest.startsWith('~~')) throw new Error('has text struck through, which the reader has no look for');
      if (one === '<' && rawHtml.test(rest.slice(0, 2))) throw new Error('has raw HTML. For the sign itself write \\<');
      if (/^&(#\w+|\w+);/.test(rest)) throw new Error('has a coded character. Write the character itself');
      say(one); i++;
    }
  }
  return parts;
};

const refused: [RegExp, string][] = [
  [/^( {4}|\t)/, 'begins far to the right. Code goes between ``` lines'],
  [/^#(?!# )/, 'is a heading of another size. There is one: ## Heading'],
  [/^([-+*]|\d+[.)])(\s|$)/, 'is a list, which the reader has no look for'],
  [/^\|/, 'is a table, which the reader has no look for'],
  [/^(\*{3,}|-{2,}|_{3,}|=+|~{3,}|:{3,}|\+{3,})/, 'is a mark that is not used here'],
  [/^\[[^\]]+\]:/, 'is a link kept apart. Write [words](https://address)'],
  [/^(import\s*(["'{*(]|\w+\s*,|\w+\s+from\s)|export\s+(default|const|let|var|function|class|async|type|\{|\*))/, 'is an import or export. A piece is plain Markdown, never MDX'],
];

/** Reads a body. `sample` allows the empty place for a picture. */
export const blocksOf = (body: string, { sample = false } = {}): Block[] => {
  const lines = body.replace(/\r\n/g, '\n').split('\n'), blocks: Block[] = [];
  const at = <T>(line: number, make: () => T): T => { try { return make(); } catch (error) { throw new Error(`line ${line + 1} of the text ${(error as Error).message}`); } };
  for (let i = 0; i < lines.length; i++) at(i, () => { if (hidden.test(lines[i])) throw new Error('has a character that cannot be seen'); });
  for (let i = 0; i < lines.length;) {
    if (!lines[i].trim()) { i++; continue; }
    const first = i, line = lines[i];
    if (line.startsWith('```')) {
      const code: string[] = [];
      at(first, () => { if (!/^```[\w-]*$/.test(line)) throw new Error('must begin code with ``` and at most the name of its language'); });
      for (i++; lines[i] !== '```'; i++) { if (i >= lines.length) at(first, () => { throw new Error('begins code that does not end'); }); code.push(lines[i]); }
      i++;
      blocks.push({ code: code.join('\n') });
    } else if (line.startsWith('![')) {
      blocks.push(at(first, () => {
        const found = line.trim().match(/^!\[([^\[\]\\]+)\]\((\S+?)(?: "([^"\\]+)")?\)$/);
        if (!found || lines[i + 1]?.trim()) throw new Error('must be a picture alone: ![what it shows](name.webp "A caption, if any")');
        const [, alt, image, caption] = found;
        if ([alt, caption ?? ''].some((words) => rawHtml.test(words))) throw new Error('has raw HTML');
        if (!(sample && image === EMPTY) && !file.safeParse(image).success) throw new Error(`names a picture that is not allowed: ${image.slice(0, 60)}`);
        return { image, alt, ...(caption && { caption }) };
      }));
      i++;
    } else if (line.startsWith('## ')) {
      if (lines[i + 1]?.trim()) at(i + 1, () => { throw new Error('follows a heading without an empty line'); });
      blocks.push({ heading: at(first, () => inline(line.slice(3).trim())) });
      i++;
    } else {
      const quoted = line.startsWith('>'), words: string[] = [];
      for (; lines[i]?.trim(); i++) at(i, () => {
        if (lines[i].startsWith('>') !== quoted) throw new Error('mixes a quotation with other text. Put an empty line between them');
        const own = quoted ? lines[i].slice(1).replace(/^ /, '') : lines[i];
        if (!own.trim()) throw new Error('divides a quotation. It has one paragraph');
        for (const [sign, why] of refused) if (sign.test(own)) throw new Error(why);
        if (/^(>|```|!\[|## )/.test(own)) throw new Error('needs an empty line before it');
        words.push(own.trim());
      });
      blocks.push(at(first, () => ({ [quoted ? 'quote' : 'p']: inline(words.join(' ')) }) as Block));
    }
  }
  if (!blocks.length) throw new Error('there is no text');
  return blocks;
};

/** The pictures a body names. */
export const picturesIn = (blocks: Block[]) => blocks.flatMap((block) => ('image' in block && block.image !== EMPTY ? [block.image] : []));
