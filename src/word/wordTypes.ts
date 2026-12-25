// Structured Word documents. Every block is edited through form fields and
// previewed as pages; the same data is exported to a real .docx file.
export type WordFont = 'sans' | 'serif';
export type WordBlockType = 'title' | 'heading' | 'text' | 'bullets' | 'numbers' | 'table' | 'cards' | 'callout' | 'signature' | 'image' | 'page-break';
export type WordHeadingLevel = 1 | 2 | 3;

export type WordBlock =
  | { id: string; type: 'title'; text: string }
  | { id: string; type: 'heading'; level: WordHeadingLevel; text: string }
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'bullets' | 'numbers'; items: string[] }
  | { id: string; type: 'table'; headers: string[]; rows: string[][] }
  | { id: string; type: 'cards'; items: { label: string; value: string }[] }
  | { id: string; type: 'callout'; title: string; text: string }
  | { id: string; type: 'signature'; items: { name: string; role: string }[] }
  | { id: string; type: 'image'; src: string; caption?: string; width?: number; pixelWidth?: number; pixelHeight?: number }
  | { id: string; type: 'page-break' };

export type WordCover = { title: string; subtitle: string; author: string; date: string };
export type WordDocument = {
  themeId: string;
  blocks: WordBlock[];
  showCover: boolean;
  cover: WordCover;
  header: string;
  footer: string;
  accent?: string;
  font?: WordFont;
  coverStyle?: WordCoverStyle;
  headingStyle?: WordHeadingStyle;
  tableStyle?: WordTableStyle;
  cardStyle?: WordCardStyle;
};
export type WordCoverStyle = 'wave' | 'blocks' | 'frame' | 'band' | 'sidebar' | 'minimal' | 'editorial' | 'poster' | 'swiss' | 'obsidian';
export type WordHeadingStyle = 'band' | 'rule' | 'marker' | 'number' | 'block';
export type WordTableStyle = 'solid' | 'soft' | 'minimal' | 'boxed';
export type WordCardStyle = 'tint' | 'solid' | 'outline' | 'dark';
export type WordDesign = {
  id: string;
  label: string;
  description: string;
  accent: string;
  secondary: string;
  ink: string;
  font: WordFont;
  coverStyle: WordCoverStyle;
  headingStyle: WordHeadingStyle;
  tableStyle: WordTableStyle;
  cardStyle: WordCardStyle;
};
export type WordTemplate = WordDesign & {
  showCover: boolean;
  cover: WordCover;
  header: string;
  footer: string;
  blocks: WordBlock[];
};

let sequence = 0;
export function newWordId() {
  sequence += 1;
  return 'wb-' + Date.now().toString(36) + '-' + sequence.toString(36);
}

export function newWordBlock(type: WordBlockType): WordBlock {
  const id = newWordId();
  switch (type) {
    case 'title': return { id, type, text: 'عنوان المستند' };
    case 'heading': return { id, type, level: 1, text: 'عنوان القسم' };
    case 'text': return { id, type, text: '' };
    case 'bullets': return { id, type, items: [''] };
    case 'numbers': return { id, type, items: [''] };
    case 'table': return { id, type, headers: ['العنوان الأول', 'العنوان الثاني', 'العنوان الثالث'], rows: [['', '', ''], ['', '', '']] };
    case 'cards': return { id, type, items: [{ label: 'العنوان', value: 'القيمة' }] };
    case 'callout': return { id, type, title: 'ملاحظة', text: '' };
    case 'signature': return { id, type, items: [{ name: '', role: '' }] };
    case 'image': return { id, type, src: '', width: 100 };
    case 'page-break': return { id, type };
  }
}

export function wordBlockLabel(block: WordBlock) {
  switch (block.type) {
    case 'title': return 'Document title';
    case 'heading': return block.level === 1 ? 'Section heading' : block.level === 2 ? 'Subheading' : 'Heading 3';
    case 'text': return 'Paragraph';
    case 'bullets': return 'Bullet list';
    case 'numbers': return 'Numbered list';
    case 'table': return 'Table';
    case 'cards': return 'Info cards';
    case 'callout': return 'Callout';
    case 'signature': return 'Signatures';
    case 'image': return 'Image';
    case 'page-break': return 'Page break';
  }
}

function blockText(block: WordBlock): string {
  switch (block.type) {
    case 'title':
    case 'heading':
    case 'text': return block.text;
    case 'bullets':
    case 'numbers': return block.items.join('\n');
    case 'table': return [...block.headers, ...block.rows.flat()].join('\n');
    case 'cards': return block.items.map(item => item.label + '\n' + item.value).join('\n');
    case 'callout': return block.title + '\n' + block.text;
    case 'signature': return block.items.map(item => item.name + '\n' + item.role).join('\n');
    case 'image': return block.caption || '';
    case 'page-break': return '';
  }
}

export function wordText(doc: WordDocument) {
  return [doc.header, doc.footer, doc.cover.title, doc.cover.subtitle, doc.cover.author, ...doc.blocks.map(blockText)].join('\n');
}

export function wordIsRtl(doc: WordDocument) {
  const text = wordText(doc);
  if (/[\u0600-\u06ff]/.test(text)) return true;
  return !/[A-Za-z]/.test(text);
}

export function cloneWordBlocks(blocks: WordBlock[]): WordBlock[] {
  return blocks.map(block => JSON.parse(JSON.stringify(block)) as WordBlock);
}

const HEX = /^#[0-9a-f]{6}$/i;
export const validHex = (value?: string) => !!value && HEX.test(value);
