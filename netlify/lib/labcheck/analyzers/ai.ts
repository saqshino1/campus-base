import type { Analyzer, AnalysisResult, ReportInput } from '../types.ts';

export class AIAnalyzer implements Analyzer {
  id = 'ai';
  name = 'AI解析';
  isAI = true;

  isConfigured() {
    return Boolean(process.env.LABCHECK_AI_API_KEY);
  }

  async analyze(_input: ReportInput): Promise<AnalysisResult> {
    throw new Error('AI analyzer is not implemented yet');
  }
}
