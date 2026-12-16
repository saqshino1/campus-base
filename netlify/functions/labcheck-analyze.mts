import type { Config } from '@netlify/functions';
import { getAnalyzer, getFallbackAnalyzer } from '../lib/labcheck/analyzers/index.ts';
import { readReportInput } from '../lib/labcheck/extract.ts';
import { InputError } from '../lib/labcheck/types.ts';

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

export default async (req: Request) => {
  if (req.method !== 'POST') {
    return json({ ok: false, error: 'POST で送信してください。' }, 405);
  }

  let input;
  try {
    input = await readReportInput(req);
  } catch (err) {
    if (err instanceof InputError) return json({ ok: false, error: err.message }, err.status);
    return json({ ok: false, error: 'リクエストを読み取れませんでした。' }, 400);
  }

  let analyzer = getAnalyzer();
  let notice: string | undefined;

  if (!analyzer.isConfigured()) {
    notice = 'AI解析の設定（APIキー）が未完了のため、簡易ルール検査で実行しました。';
    analyzer = getFallbackAnalyzer();
  }

  try {
    let result;
    try {
      result = await analyzer.analyze(input);
    } catch (err) {
      if (!analyzer.isAI) throw err;
      console.error('AI analyzer failed:', err instanceof Error ? err.message : 'unknown error');
      notice = 'AI解析に失敗したため、簡易ルール検査で実行しました。';
      analyzer = getFallbackAnalyzer();
      result = await analyzer.analyze(input);
    }

    return json({
      ok: true,
      mode: input.mode,
      source: input.meta,
      analyzer: {
        id: analyzer.id,
        name: analyzer.name,
        isAI: analyzer.isAI,
      },
      result,
      notice,
    });
  } catch (err) {
    console.error('Analysis failed:', err instanceof Error ? err.message : 'unknown error');
    return json(
      { ok: false, error: '解析中にエラーが発生しました。時間をおいて再度お試しください。' },
      500,
    );
  }
};

export const config: Config = {
  path: '/api/labcheck/analyze',
};
