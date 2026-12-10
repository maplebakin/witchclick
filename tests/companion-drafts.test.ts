import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { companionDraftAction, companionSourceRevision, readCompanionDraft } from '../server/lib/companionPackDrafts.js';

const article = { slug: 'a-test', title: 'A test', markdown: 'A practice about change.', frontmatter: 'title: A test' };
const pack = { specVersion: 1, articleSlug: article.slug, title: 'A practice', pages: [
  { id: 'reflection', type: 'reflection', title: 'Reflect', introduction: 'Consider what changed.', prompts: ['What do you notice?'] },
] };
const body = { articleSlug: article.slug, sourceRevision: companionSourceRevision(article), pageTypes: ['reflection'], pack, expectedDraftRevision: null };

describe('independent companion draft lifecycle', () => {
  let root: string;
  beforeEach(async () => { root = await mkdtemp(path.join(tmpdir(), 'wc-companion-')); });
  afterEach(async () => { await rm(root, { recursive: true, force: true }); });
  it('loads an empty draft and generates a source-bound prompt without saving', async () => {
    const initial = await companionDraftAction(root, article, 'load', {});
    expect(initial).toMatchObject({ draft: null, stale: false });
    const generated = await companionDraftAction(root, article, 'prompt', body);
    expect(generated.prompt).toContain(article.markdown);
    expect(await readCompanionDraft(root, article.slug)).toBeNull();
  });
  it('validates without writing and saves only with explicit save', async () => {
    expect(await companionDraftAction(root, article, 'validate', body)).toMatchObject({ valid: true });
    expect(await readCompanionDraft(root, article.slug)).toBeNull();
    const result = await companionDraftAction(root, article, 'save', body);
    expect(result).toMatchObject({ valid: true, stale: false });
    expect(await readCompanionDraft(root, article.slug)).toMatchObject({ pack, sourceRevision: body.sourceRevision });
    expect(JSON.parse(await readFile(path.join(root, 'content/companion-packs/drafts/a-test.json'), 'utf8')).pack).toEqual(pack);
  });
  it('rejects competing edits and requires review of changed source', async () => {
    const saved = await companionDraftAction(root, article, 'save', body);
    await expect(companionDraftAction(root, article, 'save', body)).rejects.toMatchObject({ status: 409 });
    const changed = { ...article, markdown: 'Changed article.' };
    expect(await companionDraftAction(root, changed, 'load', {})).toMatchObject({ stale: true });
    await expect(companionDraftAction(root, changed, 'save', body)).rejects.toMatchObject({ status: 409 });
    const update = { ...body, sourceRevision: companionSourceRevision(changed), expectedDraftRevision: saved.draft?.revision };
    await expect(companionDraftAction(root, changed, 'save', update)).rejects.toMatchObject({ status: 409 });
    expect(await companionDraftAction(root, changed, 'save', { ...update, reviewedSourceChange: true })).toMatchObject({ stale: false, valid: true });
  });
  it('rejects invalid content and unsafe article identifiers', async () => {
    const invalid = await companionDraftAction(root, article, 'save', { ...body, pack: { ...pack, articleSlug: 'other' } });
    expect(invalid).toMatchObject({ valid: false });
    expect(await readCompanionDraft(root, article.slug)).toBeNull();
    await expect(readCompanionDraft(root, '../other')).rejects.toMatchObject({ status: 400 });
  });
});
