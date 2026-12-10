import { createHash, randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { validateCompanionPack, COMPANION_PAGE_TYPES } from './companionPackSchema.js';
import { buildCompanionPackPrompt } from './companionPackPrompt.js';
import { renderCompanionPdfs } from './companionWorksheet.js';
import { createCompanionZip } from './companionZip.js';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function assertCompanionSlug(slug) {
  if (typeof slug !== 'string' || slug.length > 120 || !slugPattern.test(slug)) {
    throw Object.assign(new Error('Invalid article slug.'), { status: 400 });
  }
  return slug;
}

export function companionSourceRevision(article) {
  return hash(JSON.stringify([article.slug, article.title, article.frontmatter, article.markdown]));
}

function draftPath(root, slug) {
  return path.join(root, 'content', 'companion-packs', 'drafts', assertCompanionSlug(slug) + '.json');
}

export async function readCompanionDraft(root, slug) {
  let raw;
  try {
    raw = await fs.readFile(draftPath(root, slug), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  const record = JSON.parse(raw);
  const checked = validateCompanionPack(record.pack, { articleSlug: slug, pageTypes: record.pageTypes });
  if (record.version !== 1 || typeof record.sourceRevision !== 'string' || !checked.ok) {
    throw new Error('Stored companion draft is invalid. Recover the file before saving.');
  }
  return { ...record, revision: hash(raw) };
}

function configuration(body) {
  const types = body.pageTypes;
  if (!Array.isArray(types) || types.length < 1 || types.length > 8 ||
      types.some((type) => !COMPANION_PAGE_TYPES.includes(type))) {
    throw Object.assign(new Error('Select one to eight supported worksheet types.'), { status: 400 });
  }
  return types;
}

// Call write operations under the dev API's per-article lock.
export async function companionDraftAction(root, article, action, body) {
  const articleSlug = assertCompanionSlug(article.slug);
  const sourceRevision = companionSourceRevision(article);
  const draft = await readCompanionDraft(root, articleSlug);
  if (action === 'load') {
    return { sourceRevision, articleTitle: article.title, draft, stale: !!draft && draft.sourceRevision !== sourceRevision };
  }
  const pageTypes = configuration(body);
  if (body.sourceRevision !== sourceRevision) {
    throw Object.assign(new Error('The source article changed. Reload and review it before continuing.'), { status: 409 });
  }
  if (action === 'prompt') {
    return { prompt: buildCompanionPackPrompt({
      articleSlug, articleTitle: article.title, articleMarkdown: article.markdown, pageTypes,
    }), sourceRevision };
  }
  const checked = validateCompanionPack(body.pack, { articleSlug, pageTypes });
  if (!checked.ok) return { valid: false, issues: checked.issues };
  if (action === 'validate') return { valid: true, pack: checked.data };
  if (action === 'preview' || action === 'export') {
    const format = body.format ?? 'letter';
    if (!['letter', 'a4'].includes(format)) {
      throw Object.assign(new Error('Choose US Letter or A4.'), { status: 400 });
    }
    const pageIds = action === 'preview' ? [body.pageId] : undefined;
    if (pageIds && !checked.data.pages.some((page) => page.id === body.pageId)) {
      throw Object.assign(new Error('Choose an existing worksheet.'), { status: 400 });
    }
    const files = await renderCompanionPdfs(checked.data, format, pageIds);
    const data = action === 'preview' ? files[0].data : createCompanionZip(files);
    if (data.length > 24 * 1024 * 1024) throw new Error('Rendered download exceeds the local export size limit.');
    return { valid: true, filename: action === 'preview' ? files[0].name : articleSlug + '-practice-' + format + '.zip',
      mimeType: action === 'preview' ? 'application/pdf' : 'application/zip', base64: data.toString('base64') };
  }
  if (action !== 'save') throw Object.assign(new Error('Unknown companion action.'), { status: 400 });
  if ((body.expectedDraftRevision ?? null) !== (draft?.revision ?? null)) {
    throw Object.assign(new Error('Another editor changed this draft. Reload it before saving.'), { status: 409 });
  }
  if (draft && draft.sourceRevision !== sourceRevision && body.reviewedSourceChange !== true) {
    throw Object.assign(new Error('Review the changed article and explicitly confirm before saving.'), { status: 409 });
  }
  const record = { version: 1, sourceRevision, pageTypes, pack: checked.data, updatedAt: new Date().toISOString() };
  const raw = JSON.stringify(record, null, 2) + '\n';
  const file = draftPath(root, articleSlug);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temporary = file + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(temporary, raw, { flag: 'wx' });
    await fs.rename(temporary, file);
  } finally {
    await fs.rm(temporary, { force: true });
  }
  return { valid: true, draft: { ...record, revision: hash(raw) }, sourceRevision, stale: false };
}
