import { describe, expect, it } from 'vitest';
import { buildCompanionPackPrompt } from '../server/lib/companionPackPrompt.js';
import { companionSchemaDocumentation, validateCompanionPack } from '../server/lib/companionPackSchema.js';

const reflection = { id: 'a-question', type: 'reflection', title: 'A question', introduction: 'Consider what changed.', prompts: ['What do you notice?'] };
const positions = [{ label: 'Choice', question: 'What remains mine?' }];
const tarot = { id: 'choice', type: 'tarot', title: 'Choice', introduction: 'Draw a card if useful.', positions, reflection: 'What else might this suggest?' };
const pack = { specVersion: 1, articleSlug: 'a-test', title: 'A practice', pages: [reflection, tarot] };
const context = { articleSlug: 'a-test', pageTypes: ['reflection', 'tarot'], tarotPositions: positions };

describe('companion pack contract', () => {
  it('accepts an independent article-bound pack', () => {
    expect(validateCompanionPack(pack, context)).toEqual({ ok: true, data: pack });
  });
  it('rejects an incorrect article, unexpected fields, duplicate IDs or changed page order', () => {
    for (const candidate of [
      { ...pack, articleSlug: 'other' },
      { ...pack, status: 'published' },
      { ...pack, pages: [reflection, { ...tarot, id: reflection.id }] },
      { ...pack, pages: [tarot, reflection] },
      { ...pack, pages: [{ ...reflection, prompts: [] }, tarot] },
    ]) expect(validateCompanionPack(candidate, context).ok).toBe(false);
  });
  it('rejects rewritten canonical tarot positions', () => {
    expect(validateCompanionPack({ ...pack, pages: [reflection, { ...tarot,
      positions: [{ ...positions[0], question: 'What happens next?' }] }] }, context).ok).toBe(false);
  });
  it('embeds the exact exported schema and article data in a standalone prompt', () => {
    const input = { articleSlug: 'a-test', articleTitle: 'A test', articleMarkdown: 'An article about choice.', pageTypes: context.pageTypes, tarotPositions: positions };
    const prompt = buildCompanionPackPrompt(input);
    expect(prompt).toContain(companionSchemaDocumentation());
    expect(prompt).toContain(JSON.stringify(input, null, 2));
    expect(prompt).toContain('The Editorial Grimoire');
    expect(prompt).toContain('Never require mental imagery');
    expect(() => buildCompanionPackPrompt({ ...input, pageTypes: ['unknown'] })).toThrow();
  });
});
