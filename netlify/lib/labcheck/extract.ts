import { extractText, getDocumentProxy } from 'unpdf';
import { InputError, type ReportInput } from './types.ts';

export const MAX_TEXT_CHARS = 30_000;
export const MAX_PDF_BYTES = 4 * 1024 * 1024;

function normalize(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').trim();
}

function fromText(raw: unknown): ReportInput {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new InputError('レポート本文が空です。');
  }
  const text = normalize(raw);
  if (text.length > MAX_TEXT_CHARS) {
    throw new InputError(`本文が長すぎます（最大 ${MAX_TEXT_CHARS.toLocaleString()} 文字）。`, 413);
  }
  return { mode: 'text', text, meta: { chars: text.length } };
}

async function fromPdf(file: File): Promise<ReportInput> {
  if (file.size === 0) throw new InputError('PDFファイルが空です。');
  if (file.size > MAX_PDF_BYTES) {
    throw new InputError('PDFファイルが大きすぎます（最大 4MB）。', 413);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) {
    throw new InputError('PDFファイルとして読み込めませんでした。');
  }

  let pages = 0;
  let text = '';
  try {
    const pdf = await getDocumentProxy(bytes);
    const result = await extractText(pdf, { mergePages: true });
    pages = result.totalPages;
    text = normalize(String(result.text));
  } catch {
    throw new InputError(
      'PDFの読み取りに失敗しました。パスワード付きや破損したPDFでないか確認してください。',
      422,
    );
  }

  if (!text) {
    throw new InputError(
      'PDFから文字を取り出せませんでした。スキャン画像のPDFは現在未対応です。「文章を入力」から本文を貼り付けてください。',
      422,
    );
  }

  return {
    mode: 'pdf',
    text: text.slice(0, MAX_TEXT_CHARS),
    meta: { fileName: file.name, pages, chars: text.length },
  };
}

export async function readReportInput(req: Request): Promise<ReportInput> {
  const type = req.headers.get('content-type') ?? '';

  if (type.includes('multipart/form-data')) {
    const form = await req.formData();
    const file = form.get('file');
    if (file && typeof file !== 'string') return fromPdf(file);
    return fromText(form.get('text'));
  }

  if (type.includes('application/json')) {
    let body: { mode?: string; text?: unknown };
    try {
      body = await req.json();
    } catch {
      throw new InputError('リクエストの形式が正しくありません。');
    }
    return fromText(body.text);
  }

  throw new InputError('対応していない送信形式です。', 415);
}
