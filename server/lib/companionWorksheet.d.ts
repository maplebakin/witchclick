import type { CompanionPack, CompanionPage } from './companionPackSchema.js';
export function renderCompanionWorksheet(pack: CompanionPack, page: CompanionPage, format?: 'letter' | 'a4'): string;
export function renderCompanionPdfs(pack: CompanionPack, format?: 'letter' | 'a4', pageIds?: string[]): Promise<{ name: string; data: Buffer }[]>;
