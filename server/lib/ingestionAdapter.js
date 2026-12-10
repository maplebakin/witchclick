// server/lib/ingestionAdapter.js — conflict-free, deterministic normalizer
// @ts-check

import { slugify, slugifyId } from '../../scripts/lib/slug.js';
import { CONTENT_TYPES, POST_CATEGORIES, TOPIC_CLUSTERS } from './postSpecSchema.js';
import { CONTENT_TYPE_BY_PRESET } from './generatorPresets.js';

/**
 * @typedef {import('./postSpecSchema.js').PostSpecV2} PostSpecV2
 */

/**
 * @typedef {{ spec: PostSpecV2; report: string[]; warnings: string[] }} NormalizePostSpecResult
 */

/**
 * @typedef {{ allowedAffiliateKeys?: string[] }} NormalizePostSpecOptions
 */

const OPENING_HEADING = 'Opening Reflection';
const OPENING_ID = 'opening-reflection';
const VALID_AD_PLACEMENTS = new Set(['lead', 'mid', 'end']);

const AFFILIATE_SYNONYMS = {
  notebooks: 'micro-notebook',
  journal: 'ritual-journal',
  crystals: 'grounding-stone',
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function toTrimmedString(value) {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value).trim();
  return '';
}

function normalizeAffiliateKey(key) {
  const trimmed = typeof key === 'string' ? key.trim() : toTrimmedString(key);
  if (!trimmed) return null;
  const lowered = trimmed.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(AFFILIATE_SYNONYMS, lowered)) {
    return AFFILIATE_SYNONYMS[lowered];
  }
  return trimmed;
}

function sanitizeStringArray(value) {
  if (Array.isArray(value)) {
    return value.map((item) => toTrimmedString(item)).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return null;
}

function sanitizeInternalLinkHints(value) {
  if (!Array.isArray(value)) return null;
  const hints = [];
  for (const item of value) {
    if (!isPlainObject(item)) continue;
    const anchor = toTrimmedString(item.anchor);
    if (!anchor) continue;
    const rationale = toTrimmedString(item.rationale);
    const slug = toTrimmedString(item.slug);
    hints.push({ anchor, rationale, ...(slug ? { slug } : {}) });
  }
  return hints;
}

function sanitizeAffiliateHints(value, warnings, report, allowedAffiliateKeys) {
  if (!Array.isArray(value)) return null;
  const hints = [];
  const allowedSet = Array.isArray(allowedAffiliateKeys) && allowedAffiliateKeys.length
    ? new Set(allowedAffiliateKeys)
    : null;
  for (const item of value) {
    if (!isPlainObject(item)) continue;
    const originalKey = toTrimmedString(item.key);
    const key = normalizeAffiliateKey(originalKey);
    const anchor = toTrimmedString(item.anchor);
    if (!key) {
      if (warnings) warnings.push('Affiliate hint dropped: empty key after normalization.');
      continue;
    }
    if (!anchor) continue;
    if (warnings && originalKey && key !== originalKey) {
      warnings.push(`Affiliate key "${originalKey}" normalized to "${key}".`);
    }
    const rationale = toTrimmedString(item.rationale);
    if (allowedSet && !allowedSet.has(key)) {
      if (warnings) warnings.push(`Affiliate hint dropped: key "${key}" not in allowed list.`);
      if (report) report.push(`affiliateHints dropped key="${key}" (not allowed)`);
      continue;
    }
    hints.push({ key, anchor, rationale });
  }
  return hints;
}

function sanitizeEntities(value) {
  if (!Array.isArray(value)) return null;
  const entities = [];
  for (const item of value) {
    if (!isPlainObject(item)) continue;
    const type = toTrimmedString(item.type);
    const slug = slugify(item.slug || item.name || '');
    if (!type || !slug) continue;
    entities.push({ type, slug });
  }
  return entities;
}

function sanitizeAdPlacements(value) {
  if (!Array.isArray(value)) return null;
  const placements = [];
  for (const item of value) {
    const slot = toTrimmedString(item).toLowerCase();
    if (!VALID_AD_PLACEMENTS.has(slot)) continue;
    if (!placements.includes(slot)) placements.push(slot);
  }
  return placements;
}

function normalizeContentTypeValue(value) {
  const trimmed = toTrimmedString(value);
  if (!trimmed) return undefined;
  const normalized = trimmed.toLowerCase().replace(/[^a-z]/g, '');
  for (const allowed of CONTENT_TYPES) {
    const canonicalNormalized = allowed.toLowerCase().replace(/[^a-z]/g, '');
    if (normalized === canonicalNormalized) {
      return allowed;
    }
  }
  const preset = Object.entries(CONTENT_TYPE_BY_PRESET)
    .find(([key]) => key.toLowerCase() === normalized);
  return preset?.[1];
}

function normalizeCategoryValue(value) {
  const trimmed = toTrimmedString(value);
  if (!trimmed) return undefined;
  const normalized = trimmed.toLowerCase();
  for (const allowed of POST_CATEGORIES) {
    if (normalized === allowed.toLowerCase()) {
      return allowed;
    }
  }
  return undefined;
}

function normalizeClusterValue(value) {
  const trimmed = toTrimmedString(value);
  if (!trimmed) return undefined;
  const normalized = trimmed.toLowerCase();
  for (const allowed of TOPIC_CLUSTERS) {
    if (normalized === allowed.toLowerCase()) {
      return allowed;
    }
  }
  return undefined;
}

function sanitizeExternalLink(value) {
  if (!isPlainObject(value)) return undefined;
  const url = toTrimmedString(value.url);
  const anchor = toTrimmedString(value.anchor);
  const description = toTrimmedString(value.description);
  if (!url || !anchor || !description) return undefined;
  return { url, anchor, description };
}

function isOpeningHeading(value) {
  return toTrimmedString(value).toLowerCase() === OPENING_HEADING.toLowerCase();
}

function ensureOpening(outline, sections, report) {
  let movedReported = false;

  let normalizedOutline = outline.map((item) => ({ ...item }));
  if (normalizedOutline.length === 0) {
    normalizedOutline = [{ heading: OPENING_HEADING, id: OPENING_ID }];
    report.push('inserted Opening Reflection outline');
  } else {
    const idx = normalizedOutline.findIndex((item) => isOpeningHeading(item.heading));
    if (idx === -1) {
      normalizedOutline = [{ heading: OPENING_HEADING, id: OPENING_ID }, ...normalizedOutline];
      report.push('inserted Opening Reflection outline');
    } else {
      const entry = normalizedOutline[idx];
      const rest = normalizedOutline.filter((_, i) => i !== idx);
      if (idx > 0) {
        normalizedOutline = [
          { heading: OPENING_HEADING, id: entry.id ? slugifyId(entry.id, OPENING_ID) : OPENING_ID },
          ...rest,
        ];
        if (!movedReported) {
          report.push('moved Opening Reflection to first position');
          movedReported = true;
        }
      } else {
        normalizedOutline = [
          { heading: OPENING_HEADING, id: entry.id ? slugifyId(entry.id, OPENING_ID) : OPENING_ID },
          ...rest,
        ];
      }
    }
  }
  if (normalizedOutline.length) {
    normalizedOutline[0] = { heading: OPENING_HEADING, id: OPENING_ID };
  }

  let normalizedSections = sections.map((item) => ({ ...item }));
  if (normalizedSections.length === 0) {
    normalizedSections = [{ heading: OPENING_HEADING, markdown: '' }];
    report.push('inserted Opening Reflection section');
  } else {
    const idx = normalizedSections.findIndex((item) => isOpeningHeading(item.heading));
    if (idx === -1) {
      normalizedSections = [{ heading: OPENING_HEADING, markdown: '' }, ...normalizedSections];
      report.push('inserted Opening Reflection section');
    } else {
      const entry = normalizedSections[idx];
      const rest = normalizedSections.filter((_, i) => i !== idx);
      if (idx > 0) {
        normalizedSections = [
          { heading: OPENING_HEADING, markdown: typeof entry.markdown === 'string' ? entry.markdown : '' },
          ...rest,
        ];
        if (!movedReported) {
          report.push('moved Opening Reflection to first position');
          movedReported = true;
        }
      } else {
        normalizedSections = [
          { heading: OPENING_HEADING, markdown: typeof entry.markdown === 'string' ? entry.markdown : '' },
          ...rest,
        ];
      }
    }
  }
  if (normalizedSections.length) {
    const firstMarkdown = typeof normalizedSections[0].markdown === 'string' ? normalizedSections[0].markdown : '';
    normalizedSections[0] = { heading: OPENING_HEADING, markdown: firstMarkdown };
  }

  return { outline: normalizedOutline, sections: normalizedSections };
}

/**
 * @param {unknown} raw
 * @param {NormalizePostSpecOptions} [options]
 * @returns {NormalizePostSpecResult}
 */
export function normalizePostSpec(raw, options = {}) {
  const input = isPlainObject(raw) ? raw : {};
  const report = [];
  const warnings = [];

  const allowedAffiliateKeys = Array.isArray(options.allowedAffiliateKeys)
    ? options.allowedAffiliateKeys.map((key) => toTrimmedString(key)).filter(Boolean)
    : [];

  // title & aliases
  let title = toTrimmedString(input.title);
  if (!title) {
    const fromName = toTrimmedString(input.name);
    if (fromName) {
      title = fromName;
      report.push('name→title');
    }
  }
  if (!title) {
    const fromHeadline = toTrimmedString(input.headline);
    if (fromHeadline) {
      title = fromHeadline;
      report.push('headline→title');
    }
  }
  if (!title) throw new Error('Title required');

  // slug
  let slug = slugify(input.slug);
  if (!slug) {
    slug = slugify(title);
    report.push('generated slug from title');
  }

  // metaDescription & aliases
  let metaDescription = toTrimmedString(input.metaDescription);
  if (!metaDescription) {
    const fromDescription = toTrimmedString(input.description);
    if (fromDescription) {
      metaDescription = fromDescription;
      report.push('description→metaDescription');
    }
  }
  if (!metaDescription) {
    const fromMeta = toTrimmedString(input.meta);
    if (fromMeta) {
      metaDescription = fromMeta;
      report.push('meta→metaDescription');
    }
  }
  if (!metaDescription) {
    const fromSummary = toTrimmedString(input.summary);
    if (fromSummary) {
      metaDescription = fromSummary;
      report.push('summary→metaDescription');
    }
  }
  metaDescription = metaDescription || '';

  // content type
  const rawContentType = toTrimmedString(input.contentType);
  const contentType = normalizeContentTypeValue(rawContentType);
  if (contentType && rawContentType !== contentType) {
    report.push('normalized contentType');
  }

  // category
  const rawCategory = toTrimmedString(input.category);
  const category = normalizeCategoryValue(rawCategory);
  if (category && rawCategory !== category) {
    report.push('normalized category');
  }

  // cluster
  const rawCluster = toTrimmedString(input.cluster);
  const cluster = normalizeClusterValue(rawCluster);
  if (cluster && rawCluster !== cluster) {
    report.push('normalized cluster');
  }
  if (rawCluster && !cluster) {
    const message = `cluster dropped during normalization: "${rawCluster}"`;
    warnings.push(message);
    report.push('cluster dropped (invalid)');
    console.warn(`[ingest] ${message}`);
  }

  // tags & aliases
  const tagsFromCanonical = sanitizeStringArray(input.tags);
  let tags = Array.isArray(tagsFromCanonical) ? tagsFromCanonical : [];
  let tagsProvided = tagsFromCanonical !== null;
  if (!tagsProvided) {
    const fromKeywords = sanitizeStringArray(input.keywords);
    if (Array.isArray(fromKeywords) && fromKeywords.length > 0) {
      tags = fromKeywords;
      tagsProvided = true;
      report.push('keywords→tags');
    }
    if (!tagsProvided) {
      const fromLabels = sanitizeStringArray(input.labels);
      if (Array.isArray(fromLabels) && fromLabels.length > 0) {
        tags = fromLabels;
        tagsProvided = true;
        report.push('labels→tags');
      }
    }
  }
  if (!tagsProvided) {
    tags = [];
    report.push('defaulted tags=[]');
  }

  // excerpt
  const excerpt = toTrimmedString(input.excerpt);

  // outline & alias mapping
  const outlineSource = Array.isArray(input.outline) ? input.outline : [];
  let outline = [];
  let outlineAliasReported = false;
  for (const entry of outlineSource) {
    if (!isPlainObject(entry)) continue;
    let heading = toTrimmedString(entry.heading);
    if (!heading) {
      const aliasHeading = toTrimmedString(entry.title);
      if (aliasHeading) {
        heading = aliasHeading;
        if (!outlineAliasReported) {
          report.push('outline.title→outline.heading');
          outlineAliasReported = true;
        }
      }
    }
    if (!heading) continue;
    const id = slugify(entry.id || heading);
    outline.push({ heading, id: id || OPENING_ID });
  }

  // sections & alias mapping
  const sectionsSource = Array.isArray(input.sections) ? input.sections : [];
  let sections = [];
  let sectionContentAliased = false;
  let sectionBodyAliased = false;
  for (const entry of sectionsSource) {
    if (!isPlainObject(entry)) continue;
    const heading = toTrimmedString(entry.heading);
    let markdown = typeof entry.markdown === 'string' ? entry.markdown : '';
    if (!markdown) {
      const fromContent = typeof entry.content === 'string' ? entry.content : '';
      if (fromContent) {
        markdown = fromContent;
        if (!sectionContentAliased) {
          report.push('sections.content→sections.markdown');
          sectionContentAliased = true;
        }
      }
    }
    if (!markdown) {
      const fromBody = typeof entry.body === 'string' ? entry.body : '';
      if (fromBody) {
        markdown = fromBody;
        if (!sectionBodyAliased) {
          report.push('sections.body→sections.markdown');
          sectionBodyAliased = true;
        }
      }
    }
    if (!heading && !markdown) continue;
    sections.push({ heading, markdown });
  }

  // hero
  const heroImagePrompt = toTrimmedString(input.heroImagePrompt) || null;

  // arrays with defaults & reports
  const altTextsFromCanonical = sanitizeStringArray(input.altTexts);
  const altTexts = altTextsFromCanonical !== null ? altTextsFromCanonical : [];
  if (altTextsFromCanonical === null) report.push('defaulted altTexts=[]');

  const internalLinkHintsFromCanonical = sanitizeInternalLinkHints(input.internalLinkHints);
  let internalLinkHints = internalLinkHintsFromCanonical !== null ? internalLinkHintsFromCanonical : [];
  if (internalLinkHintsFromCanonical === null) report.push('defaulted internalLinkHints=[]');

  const affiliateHintsFromCanonical = sanitizeAffiliateHints(
    input.affiliateHints,
    warnings,
    report,
    allowedAffiliateKeys,
  );
  const affiliateHints = affiliateHintsFromCanonical !== null ? affiliateHintsFromCanonical : [];
  if (affiliateHintsFromCanonical === null) report.push('defaulted affiliateHints=[]');

  const adPlacementsFromCanonical = sanitizeAdPlacements(input.adPlacements);
  const adPlacements = adPlacementsFromCanonical !== null ? adPlacementsFromCanonical : [];
  if (adPlacementsFromCanonical === null) report.push('defaulted adPlacements=[]');

  const entitiesFromCanonical = sanitizeEntities(input.entities);
  const entities = entitiesFromCanonical !== null ? entitiesFromCanonical : [];
  if (entitiesFromCanonical === null) report.push('defaulted entities=[]');

  // CTA
  let cta = { type: 'none' };
  let ctaDefaulted = true;
  if (isPlainObject(input.cta)) {
    const type = toTrimmedString(input.cta.type).toLowerCase();
    if (type === 'kofi') {
      const id = toTrimmedString(input.cta.id);
      cta = id ? { type: 'kofi', id } : { type: 'kofi' };
      ctaDefaulted = false;
    } else if (type === 'download') {
      const id = toTrimmedString(input.cta.id);
      cta = id ? { type: 'download', id } : { type: 'download' };
      ctaDefaulted = false;
    } else if (type === 'none') {
      cta = { type: 'none' };
      ctaDefaulted = false;
    }
  }
  if (ctaDefaulted) report.push('cta defaulted to none');

  // externalLink
  const externalLink = sanitizeExternalLink(input.externalLink);
  if (input.externalLink !== undefined && externalLink === undefined) {
    const message = 'externalLink dropped during normalization: requires url, anchor, and description.';
    warnings.push(message);
    report.push('externalLink dropped (invalid)');
    console.warn(`[ingest] ${message}`);
  }

  // Opening Reflection enforcement
  const ensured = ensureOpening(outline, sections, report);

  const combinedMarkdown = ensured.sections.map((section) => section.markdown).join('\n');

  if (internalLinkHints.length > 0) {
    const lowerCombined = combinedMarkdown.toLowerCase();
    const filteredHints = [];
    for (const hint of internalLinkHints) {
      const anchor = hint.anchor || '';
      if (anchor && lowerCombined.includes(anchor.toLowerCase())) {
        filteredHints.push(hint);
      } else if (anchor) {
        const message = `internalLinkHint dropped: anchor "${anchor}" not found in content.`;
        report.push(message);
        warnings.push(message);
      }
    }
    internalLinkHints = filteredHints;
  }

  /** @type {PostSpecV2} */
  const spec = {
    specVersion: 2,
    title,
    slug,
    ...(category ? { category } : {}),
    ...(contentType ? { contentType } : {}),
    ...(cluster ? { cluster } : {}),
    metaDescription,
    tags,
    excerpt,
    outline: ensured.outline,
    sections: ensured.sections,
    entities,
    heroImagePrompt,
    altTexts,
    internalLinkHints,
    affiliateHints,
    ...(externalLink ? { externalLink } : {}),
    cta,
    adPlacements,
  };

  return { spec, report, warnings };
}

export default normalizePostSpec;
