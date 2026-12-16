export type InputMode = 'text' | 'pdf';

export interface ReportInput {
  mode: InputMode;
  text: string;
  meta: {
    fileName?: string;
    pages?: number;
    chars: number;
  };
}

export type CheckStatus = 'good' | 'warn' | 'bad';

export interface CheckItem {
  id: string;
  label: string;
  status: CheckStatus;
  detail?: {
    title: string;
    message: string;
  };
}

export interface AnalysisResult {
  score: number;
  checks: CheckItem[];
  summary?: string;
}

export interface Analyzer {
  id: string;
  name: string;
  isAI: boolean;
  isConfigured(): boolean;
  analyze(input: ReportInput): Promise<AnalysisResult>;
}

export class InputError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
