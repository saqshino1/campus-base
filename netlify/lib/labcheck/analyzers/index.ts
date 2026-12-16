import type { Analyzer } from '../types.ts';
import { AIAnalyzer } from './ai.ts';
import { RuleBasedAnalyzer } from './rule-based.ts';

const ruleBased = new RuleBasedAnalyzer();
const ai = new AIAnalyzer();

export function getFallbackAnalyzer(): Analyzer {
  return ruleBased;
}

export function getAnalyzer(): Analyzer {
  const mode = (process.env.LABCHECK_ANALYZER ?? 'rule-based').toLowerCase();
  if (mode === 'ai') return ai;
  return ruleBased;
}
