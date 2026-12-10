import type { TarotPosition } from './companionPackSchema.js';
export function buildCompanionPackPrompt(options: {
  articleSlug: string; articleTitle: string; articleMarkdown: string;
  pageTypes: readonly string[]; tarotPositions?: TarotPosition[];
}): string;
