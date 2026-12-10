import { describe, expect, it } from 'vitest';
import { validateStructure } from '../server/lib/structureValidation.js';
import { prepareSpecForPersistence } from '../server/lib/specPreparation.js';
import type { PostSpecV2 } from '../src/lib/postSpecSchema';

function createBaseSpec(): PostSpecV2 {
  return {
    specVersion: 2,
    title: 'Test Ritual',
    slug: 'test-ritual',
    contentType: 'ritual',
    metaDescription: 'm'.repeat(150),
    tags: ['rituals', 'focus', 'tea', 'calm'],
    excerpt: 'A short excerpt.',
    outline: [{ heading: 'Opening Reflection', id: 'opening-reflection' }],
    sections: [
      { heading: 'Opening Reflection', markdown: 'Magic focus introduction sets the scene.' },
      { heading: 'Quick Ritual', markdown: 'Quick steps for focus and journal practice.' },
      { heading: 'Deep Ritual', markdown: 'A deeper dive for magic and mindful focus journaling.' },
      { heading: 'Checklist', markdown: 'Summary points for magic focus practice.' },
      { heading: 'Reflection Prompt', markdown: 'Journal about your magic focus journey.' },
    ],
    entities: [],
    heroImagePrompt: null,
    altTexts: [],
    internalLinkHints: [
      { anchor: 'magic', rationale: 'Link to magic overview.' },
      { anchor: 'focus', rationale: 'Link to focus guide.' },
      { anchor: 'journal', rationale: 'Link to journaling prompts.' },
    ],
    affiliateHints: [],
    cta: { type: 'none' },
    adPlacements: [],
  };
}

describe('validateStructure contentType handling', () => {
  it('defaults contentType to ritual when missing', () => {
    const spec = createBaseSpec();
    delete spec.contentType;

    const result = validateStructure(spec, 0);

    expect(result.errors).toHaveLength(0);
    expect(spec.contentType).toBe('ritual');
  });

  it('requires variants for ritual posts', () => {
    const spec = createBaseSpec();
    spec.sections = spec.sections.filter(
      (section: PostSpecV2["sections"][number]) => !/Quick|Deep/.test(section.heading),
    );

    const result = validateStructure(spec, 0);

    expect(result.errors).toContain('Ritual posts require a Quick/Low-Energy variant section.');
    expect(result.errors).toContain('Ritual posts require a Deep variant section.');
  });

  it('allows non-ritual posts without ritual variants', () => {
    const spec = createBaseSpec();
    spec.contentType = 'story';
    spec.sections = spec.sections.filter(
      (section: PostSpecV2["sections"][number]) => !/Quick|Deep/.test(section.heading),
    );

    const result = validateStructure(spec, 0);

    expect(result.errors).toHaveLength(0);
  });
});

describe('frontmatter persistence', () => {
  it('drops external-link metadata when URL fragments leak into its text fields', () => {
    const spec = createBaseSpec();
    spec.outline = spec.sections.map((section: PostSpecV2["sections"][number], index: number) => ({
      heading: section.heading,
      id: index === 0 ? 'opening-reflection' : section.heading.toLowerCase().replace(/\s+/g, '-'),
    }));
    spec.externalLink = {
      url: 'https://example.com/reference',
      anchor: 'reference](https://example.com%22,%22anchor%22:%22reference)',
      description: 'Background reading.',
    };

    const prepared = prepareSpecForPersistence(spec, {
      cwd: process.cwd(),
      postsDirectories: ['/tmp/test-posts'],
    });

    expect(prepared.spec.externalLink).toBeUndefined();
    expect(prepared.warnings).toContain('Removed malformed externalLink metadata from raw spec.');
  });

  it('persists category and contentType to frontmatter for ritual posts', () => {
    const spec = createBaseSpec();
    spec.category = 'meandering';
    spec.contentType = 'ritual';
    spec.outline = [
      { heading: 'Opening Reflection', id: 'opening-reflection' },
      { heading: 'Quick Ritual', id: 'quick-ritual' },
      { heading: 'Deep Ritual', id: 'deep-ritual' },
      { heading: 'Checklist', id: 'checklist' },
      { heading: 'Reflection Prompt', id: 'reflection-prompt' },
    ];

    const prepared = prepareSpecForPersistence(spec, {
      cwd: process.cwd(),
      postsDirectories: ['/tmp/test-posts'],
    });

    expect(prepared.frontmatter.category).toBe('meandering');
    expect(prepared.frontmatter.contentType).toBe('ritual');
    expect(prepared.post.contents).toContain('category: "meandering"');
    expect(prepared.post.contents).toContain('contentType: "ritual"');
  });

  it('persists default category when not specified', () => {
    const spec = createBaseSpec();
    delete spec.category;
    spec.contentType = 'ritual';
    spec.outline = [
      { heading: 'Opening Reflection', id: 'opening-reflection' },
      { heading: 'Quick Ritual', id: 'quick-ritual' },
      { heading: 'Deep Ritual', id: 'deep-ritual' },
      { heading: 'Checklist', id: 'checklist' },
      { heading: 'Reflection Prompt', id: 'reflection-prompt' },
    ];

    const prepared = prepareSpecForPersistence(spec, {
      cwd: process.cwd(),
      postsDirectories: ['/tmp/test-posts'],
    });

    expect(prepared.frontmatter.contentType).toBe('ritual');
  });

  it('persists story contentType without ritual requirements', () => {
    const spec = createBaseSpec();
    spec.contentType = 'story';
    spec.sections = [
      { heading: 'Opening Reflection', markdown: 'Story introduction sets the scene.' },
      { heading: 'The Journey', markdown: 'The narrative unfolds with sensory details.' },
      { heading: 'Gentle Takeaway', markdown: 'A brief closing reflection.' },
    ];
    spec.outline = [
      { heading: 'Opening Reflection', id: 'opening-reflection' },
      { heading: 'The Journey', id: 'the-journey' },
      { heading: 'Gentle Takeaway', id: 'gentle-takeaway' },
    ];

    const prepared = prepareSpecForPersistence(spec, {
      cwd: process.cwd(),
      postsDirectories: ['/tmp/test-posts'],
    });

    expect(prepared.frontmatter.contentType).toBe('story');
    expect(prepared.post.contents).toContain('contentType: "story"');
  });
});

function prepareSpread(headings: string[], internalLinkHints: PostSpecV2['internalLinkHints'] = []) {
  const spec = createBaseSpec();
  return prepareSpecForPersistence({
    ...spec,
    contentType: 'grimoireTarot',
    outline: headings.map((heading) => ({ heading, id: heading.toLowerCase().replaceAll(' ', '-') })),
    sections: headings.map((heading) => ({
      heading,
      markdown: 'Try [an unhurried return](/post/permission-to-rest).',
    })),
    internalLinkHints,
  }, { cwd: process.cwd(), postsDirectories: ['/tmp/test-posts'] });
}

describe('generated tarot spread ingestion', () => {
  const headings = ['Opening Reflection', 'Spread Layout', 'Interpretive Depth', 'Reading Tips', 'Reflection Questions'];

  it('accepts the editorial tarot alias and preserves explicit link targets without creating placeholder posts', () => {
    const hint = { anchor: 'an unhurried return', slug: 'permission-to-rest', rationale: 'Related reflection.' };
    const prepared = prepareSpread(headings, [hint]);
    expect(prepared.spec.contentType).toBe('tarotSpread');
    expect(prepared.spec.internalLinkHints).toEqual([hint]);
    expect(prepared.frontmatter.internalLinks).toEqual([{ slug: hint.slug, anchor: hint.anchor }]);
    expect(prepared.postStubs).toEqual([]);
  });

  it('reports a missing reflection section even when Opening Reflection is present', () => {
    expect(() => prepareSpread(headings.slice(0, -1))).toThrow('Tarot spreads require a Reflection Questions section.');
  });

  it('drops hints whose anchor appears only in a heading before enforcing body links', () => {
    const prepared = prepareSpread(headings, [{ anchor: 'Reading Tips', rationale: 'Heading only.' }]);
    expect(prepared.spec.internalLinkHints).toEqual([]);
    expect(prepared.warnings).toContain('internalLinkHint dropped: anchor "Reading Tips" not found in content.');
  });
});
