import type { Analyzer, AnalysisResult, CheckItem, ReportInput } from '../types.ts';

const SECTIONS = [
  { key: '目的', pattern: /(目的|Purpose|Objective)/i },
  { key: '方法', pattern: /(方法|手順|Method|Procedure)/i },
  { key: '結果', pattern: /(結果|Result)/i },
  { key: '考察', pattern: /(考察|Discussion)/i },
];

const UNIT =
  '(?:mm|cm|km|m|mg|kg|g|μg|µg|ms|s|min|h|mL|ml|L|mol|M|N|Pa|kPa|MPa|J|kJ|W|kW|V|mV|A|mA|Ω|Hz|kHz|K|℃|°C|°|%|rad|cd|lx|T|C|F|eV|ppm|nm|μm|µm)';
const NUMBER_WITH_UNIT = new RegExp(`\\d(?:[\\d.,]*\\d)?\\s?${UNIT}(?![A-Za-z])`, 'g');
const DECIMAL = /(?<![\d.])\d+\.\d+(?![\d.])/g;

function sectionCheck(text: string): CheckItem {
  const missing = SECTIONS.filter((s) => !s.pattern.test(text)).map((s) => s.key);
  if (missing.length === 0) return { id: 'structure', label: 'レポートの構成', status: 'good' };
  return {
    id: 'structure',
    label: 'レポートの構成',
    status: missing.length >= 2 ? 'bad' : 'warn',
    detail: {
      title: '見出しが見つからない項目があります',
      message: `「${missing.join('」「')}」に当たる見出しや記述が見つかりませんでした。必要な項目がそろっているか確認してください。`,
    },
  };
}

function sigFigCheck(text: string): CheckItem {
  const decimals = text.match(DECIMAL) ?? [];
  if (decimals.length < 2) {
    return {
      id: 'sigfig',
      label: '有効数字',
      status: 'warn',
      detail: {
        title: '数値がほとんど見つかりません',
        message: '測定値や計算結果の数値が少ないため、有効数字を確認できませんでした。',
      },
    };
  }
  const long = decimals.filter((d) => d.replace('.', '').replace(/^0+/, '').length >= 6);
  if (long.length === 0) return { id: 'sigfig', label: '有効数字', status: 'good' };
  return {
    id: 'sigfig',
    label: '有効数字',
    status: 'warn',
    detail: {
      title: '桁数の多い数値があります',
      message: `例：${long.slice(0, 3).join('、')}。計算機の出力をそのまま書いていないか、測定精度に合った有効数字になっているか確認してください。`,
    },
  };
}

function unitCheck(text: string): CheckItem {
  const decimals = (text.match(DECIMAL) ?? []).length;
  const withUnit = (text.match(NUMBER_WITH_UNIT) ?? []).length;
  if (decimals === 0 && withUnit === 0) {
    return {
      id: 'units',
      label: '単位の記載',
      status: 'warn',
      detail: {
        title: '数値が見つかりません',
        message: '単位を確認できる数値が見つかりませんでした。',
      },
    };
  }
  const ratio = withUnit / Math.max(decimals, 1);
  if (ratio >= 0.6) return { id: 'units', label: '単位の記載', status: 'good' };
  return {
    id: 'units',
    label: '単位の記載',
    status: ratio < 0.3 ? 'bad' : 'warn',
    detail: {
      title: '単位の付いていない数値が多い可能性があります',
      message: '測定値・計算結果に単位が付いているか、本文と表で単位が一致しているか確認してください。',
    },
  };
}

function figureCheck(text: string): CheckItem {
  const mentions = text.match(/(図|表|グラフ|Fig\.?|Table)\s?\d*/gi) ?? [];
  if (mentions.length === 0) {
    return {
      id: 'figures',
      label: '図表の参照',
      status: 'warn',
      detail: {
        title: '図表への言及が見つかりません',
        message: '図や表を使う場合は、本文中で「図1」「表1」のように参照し、軸ラベル・単位・凡例を記載してください。',
      },
    };
  }
  return {
    id: 'figures',
    label: '図表の参照',
    status: 'warn',
    detail: {
      title: '確認：軸ラベル・凡例',
      message: '図表の言及が見つかりました。横軸・縦軸の名称と単位、凡例、図表番号とキャプションを確認してください。',
    },
  };
}

function discussionCheck(text: string): CheckItem {
  const idx = text.search(/(考察|Discussion)/i);
  if (idx < 0) {
    return {
      id: 'discussion',
      label: '考察と実験結果',
      status: 'bad',
      detail: {
        title: '考察が見つかりません',
        message: '実験結果をもとにした考察を書いてください。',
      },
    };
  }
  const part = text.slice(idx, idx + 3000);
  const grounded = /\d/.test(part) || /(結果|測定|値|図|表|誤差)/.test(part.slice(2));
  if (grounded) return { id: 'discussion', label: '考察と実験結果', status: 'good' };
  return {
    id: 'discussion',
    label: '考察と実験結果',
    status: 'warn',
    detail: {
      title: '根拠の明確さ',
      message: '考察の中で、測定値や図表など実験結果への言及が少ないようです。根拠を示して説明できているか見直してください。',
    },
  };
}

function styleCheck(text: string): CheckItem {
  const desu = (text.match(/(です|ます)[。．]/g) ?? []).length;
  const dearu = (text.match(/(である|だ|た)[。．]/g) ?? []).length;
  if (desu > 0 && dearu > 0 && Math.min(desu, dearu) / Math.max(desu, dearu) > 0.15) {
    return {
      id: 'style',
      label: '文体の統一',
      status: 'warn',
      detail: {
        title: '文体が混在している可能性',
        message: '「です・ます」調と「である」調が混ざっています。レポートでは「である」調に統一するのが一般的です。',
      },
    };
  }
  return { id: 'style', label: '文体の統一', status: 'good' };
}

const POINTS = { good: 1, warn: 0.6, bad: 0.2 } as const;

export class RuleBasedAnalyzer implements Analyzer {
  id = 'rule-based';
  name = '簡易ルール検査';
  isAI = false;

  isConfigured() {
    return true;
  }

  async analyze(input: ReportInput): Promise<AnalysisResult> {
    const t = input.text;
    const checks = [
      sectionCheck(t),
      sigFigCheck(t),
      unitCheck(t),
      figureCheck(t),
      discussionCheck(t),
      styleCheck(t),
    ];
    const score = Math.round(
      (checks.reduce((sum, c) => sum + POINTS[c.status], 0) / checks.length) * 100,
    );
    return {
      score,
      checks,
      summary: '見出し・数値・単位などのパターンを機械的に確認した結果です。内容の正しさは判定していません。',
    };
  }
}
