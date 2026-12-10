import { z } from 'zod';

// Keep the exported JSON Schema and ingestion validation derived from this contract.
const text = (max) => z.string().trim().min(1).max(max);
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120);
const prompts = z.array(text(180)).min(1).max(4);
const base = { id: slug, title: text(80), introduction: text(240) };

export const COMPANION_PAGE_TYPES = [
  'reflection', 'exploration', 'ritual', 'tarot', 'integration', 'notes',
];

const PageSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...base, type: z.literal('reflection'), prompts }),
  z.strictObject({ ...base, type: z.literal('exploration'), prompts }),
  z.strictObject({
    ...base, type: z.literal('ritual'),
    materials: z.array(text(100)).max(5),
    steps: z.array(text(180)).min(1).max(5),
    adaptation: text(240),
    reflection: text(180),
  }),
  z.strictObject({
    ...base, type: z.literal('tarot'),
    positions: z.array(z.strictObject({ label: text(45), question: text(160) })).min(1).max(5),
    reflection: text(180),
  }),
  z.strictObject({ ...base, type: z.literal('integration'), prompts }),
  z.strictObject({ ...base, type: z.literal('notes') }),
]);

export const CompanionPackSchema = z.strictObject({
  specVersion: z.literal(1),
  articleSlug: slug,
  title: text(100),
  pages: z.array(PageSchema).min(1).max(8),
});

export function companionSchemaDocumentation() {
  return JSON.stringify(z.toJSONSchema(CompanionPackSchema, { io: 'input' }), null, 2);
}

// Context is trusted local admin state, never inferred from the generated payload.
export function validateCompanionPack(raw, context) {
  const result = CompanionPackSchema.safeParse(raw);
  if (!result.success) return { ok: false, issues: result.error.issues };
  const data = result.data;
  const issues = [];
  const add = (path, message) => issues.push({ code: 'custom', path, message });
  if (data.articleSlug !== context.articleSlug) {
    add(['articleSlug'], 'Pack must belong to the selected article.');
  }
  const ids = new Set();
  data.pages.forEach((page, index) => {
    if (ids.has(page.id)) add(['pages', index, 'id'], 'Page IDs must be unique.');
    ids.add(page.id);
  });
  if (context.pageTypes) {
    const actual = data.pages.map((page) => page.type);
    if (JSON.stringify(actual) !== JSON.stringify(context.pageTypes)) {
      add(['pages'], 'Page types and order must match the selected configuration.');
    }
  }
  if (context.tarotPositions) {
    for (const [index, page] of data.pages.entries()) {
      if (page.type !== 'tarot') continue;
      const matches = page.positions.length === context.tarotPositions.length &&
        page.positions.every((p, i) => p.label === context.tarotPositions[i].label &&
          p.question === context.tarotPositions[i].question);
      if (!matches) {
        add(['pages', index, 'positions'], 'Preserve the existing article tarot spread exactly.');
      }
    }
  }
  return issues.length ? { ok: false, issues } : { ok: true, data };
}
