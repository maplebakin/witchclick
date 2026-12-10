import type { z } from 'zod';
export const COMPANION_PAGE_TYPES: readonly ['reflection', 'exploration', 'ritual', 'tarot', 'integration', 'notes'];
export type CompanionPageType = typeof COMPANION_PAGE_TYPES[number];
export type TarotPosition = { label: string; question: string };
type Base = { id: string; title: string; introduction: string };
export type CompanionPage = Base & (
  { type: 'reflection' | 'exploration' | 'integration'; prompts: string[] } |
  { type: 'ritual'; materials: string[]; steps: string[]; adaptation: string; reflection: string } |
  { type: 'tarot'; positions: TarotPosition[]; reflection: string } |
  { type: 'notes' }
);
export type CompanionPack = { specVersion: 1; articleSlug: string; title: string; pages: CompanionPage[] };
export type CompanionIssue = { path: PropertyKey[]; message: string; code: string };
export type CompanionContext = { articleSlug: string; pageTypes?: readonly string[]; tarotPositions?: TarotPosition[] };
export const CompanionPackSchema: z.ZodType<CompanionPack>;
export function companionSchemaDocumentation(): string;
export function validateCompanionPack(raw: unknown, context: CompanionContext): { ok: true; data: CompanionPack } | { ok: false; issues: CompanionIssue[] };
