#!/usr/bin/env node
// scripts/audit-seo.mjs
// Audits all posts for SEO requirements compliance

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import grayMatter from 'gray-matter';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

// Editorial preferences are advisory unless a caller requests strict review.
const strict = process.argv.includes('--strict');
const defaultContentDirs = [
  'content/white-magic-curses', // legacy curses archive
  'content/posts',              // legacy meanderings path
  'src/content/posts',          // primary Astro content collection
];

function resolveContentDirs() {
  const inputDirs = process.argv.slice(2).filter(arg => arg !== '--strict');
  const dirs = inputDirs.length > 0 ? inputDirs : defaultContentDirs;
  return dirs.map((dir) => (path.isAbsolute(dir) ? dir : path.join(rootDir, dir)));
}

const contentDirs = resolveContentDirs();

function countInternalLinks(markdown) {
  // Count markdown links that point to internal paths
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  const matches = [...markdown.matchAll(linkRegex)];
  return matches.filter(m => {
    const url = m[2];
    return url.startsWith('/') || url.startsWith('./') || url.startsWith('../');
  }).length;
}

function countExternalLinks(markdown) {
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  const matches = [...markdown.matchAll(linkRegex)];
  return matches.filter(m => {
    const url = m[2];
    return url.startsWith('http://') || url.startsWith('https://');
  }).length;
}

function hasIntroSection(markdown) {
  const paragraph = markdown.trim().split(/\n\s*\n/)
    .map(block => block.replace(/^#+[^\n]*$/gm, '').trim())
    .find(Boolean);
  return (paragraph?.length ?? 0) > 100;
}

function hasConclusionSection(markdown, outline) {
  // Check for conclusion-like headings
  const conclusionKeywords = ['wrap', 'conclusion', 'closing', 'final', 'keep going', 'next steps'];
  const outlineArray = Array.isArray(outline) ? outline : [];

  const hasConclusionHeading = outlineArray.some(item => {
    const heading = typeof item === 'string' ? item : item.heading || item;
    return conclusionKeywords.some(kw => heading.toLowerCase().includes(kw));
  });

  // Also check markdown headings
  const headingRegex = /^##\s+(.+)$/gm;
  const headings = [...markdown.matchAll(headingRegex)].map(m => m[1].toLowerCase());
  const hasConclusionInMarkdown = headings.some(h =>
    conclusionKeywords.some(kw => h.includes(kw))
  );

  return hasConclusionHeading || hasConclusionInMarkdown;
}

function auditPost(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const { data, content: markdown } = grayMatter(content);

  const slug = data.slug || path.basename(filePath, '.md');
  const relativePath = path.relative(rootDir, filePath).replace(/\\/g, '/');
  const isDraft = data.draft === true || data.published === false;
  const publishCandidates = [data.publishDate, data.publishedAt, data.pubDate, data.date];
  const publishTimestamp = publishCandidates.reduce((found, candidate) => {
    if (found !== null || !candidate) return found;
    const value = +new Date(candidate);
    return Number.isNaN(value) ? null : value;
  }, null);
  const isFutureDated = publishTimestamp !== null && publishTimestamp > Date.now();
  const contentType = relativePath.startsWith('content/white-magic-curses/')
    ? 'curses_archive'
    : relativePath.startsWith('src/content/posts/') || relativePath.startsWith('content/posts/')
      ? 'post'
      : 'unknown';

  // Count links in frontmatter
  const frontmatterInternalLinks = Array.isArray(data.internalLinks) ? data.internalLinks.length : 0;

  // Count links in markdown content
  const markdownInternalLinks = countInternalLinks(markdown);
  const totalInternalLinks = frontmatterInternalLinks + markdownInternalLinks;

  const externalLinks = countExternalLinks(markdown);

  const hasIntro = hasIntroSection(markdown);
  const hasConclusion = hasConclusionSection(markdown, data.outline);
  const hasCluster = Boolean(data.cluster || data.category || data.contentType);
  const hasMeta = Boolean(data.publishedAt && data.readingMinutes);
  const hasHeroImage = Boolean(data.heroImage || data.heroImageSrc);
  const wordCount = data.wordCount || markdown.trim().split(/\s+/).filter(Boolean).length;

  return {
    slug,
    relativePath,
    contentType,
    isDraft,
    isFutureDated,
    hasIntro,
    hasConclusion,
    internalLinks: totalInternalLinks,
    externalLinks,
    hasCluster,
    hasMeta,
    hasHeroImage,
    wordCount,
    issues: [
      !hasIntro && 'Short or missing opening paragraph',
      externalLinks < 1 && 'No external Markdown link detected',
      !hasConclusion && 'No conventional closing heading detected',
      !hasCluster && 'Missing topic cluster',
      wordCount < 700 && `Word count ${wordCount} below minimum 700`,
    ].filter(Boolean)
  };
}

function main() {
  console.log('🔍 SEO Audit Report\n');
  console.log('=' .repeat(80));

  console.log('Scanning directories:');
  contentDirs.forEach((dir) => console.log(` - ${dir}`));

  const files = contentDirs.flatMap(dir => {
    if (!fs.existsSync(dir)) {
      // It's okay for a content directory not to exist (e.g., /posts is often empty)
      return [];
    }
    return fs.readdirSync(dir)
      .filter(f => f.endsWith('.md'))
      .map(f => path.join(dir, f));
  });

  if (!files.length) throw new Error('No Markdown files found for SEO review');
  const results = files.map(auditPost);

  const publishedResults = results.filter(r => !r.isDraft && !r.isFutureDated);
  const publishedPosts = publishedResults.filter(r => r.contentType === 'post');
  const publishedArchiveEntries = publishedResults.filter(r => r.contentType === 'curses_archive');

  console.log(`\n📊 Summary (${publishedPosts.length} published posts`);
  if (publishedArchiveEntries.length > 0) {
    console.log(`             + ${publishedArchiveEntries.length} public curses archive entries):\n`);
  } else {
    console.log(`):\n`);
  }

  const missingIntro = publishedResults.filter(r => !r.hasIntro).length;
  const missingConclusion = publishedResults.filter(r => !r.hasConclusion).length;
  const postsWithoutInternalLinks = publishedResults.filter(r => r.internalLinks === 0).length;
  const missingExternalLinks = publishedResults.filter(r => r.externalLinks < 1).length;
  const missingCluster = publishedResults.filter(r => !r.hasCluster).length;
  const lowWordCount = publishedResults.filter(r => r.wordCount < 700).length;

  console.log(`  ⚠️  Short or missing opening paragraph: ${missingIntro} posts`);
  console.log(`  ⚠️  No conventional closing heading detected: ${missingConclusion} posts`);
  console.log(`  ℹ️  Posts with no internal links (informational): ${postsWithoutInternalLinks}`);
  console.log(`  ⚠️  Missing external link: ${missingExternalLinks} posts`);
  console.log(`  ⚠️  Missing topic cluster: ${missingCluster} posts`);
  console.log(`  ⚠️  Low word count (<700): ${lowWordCount} posts`);

  console.log(`\n\n📋 Posts needing attention:\n`);

  const postsWithIssues = publishedResults.filter(r => r.issues.length > 0);

  postsWithIssues.slice(0, 20).forEach(result => {
    console.log(`\n  📄 ${result.slug}`);
    result.issues.forEach(issue => {
      console.log(`     • ${issue}`);
    });
  });

  if (postsWithIssues.length > 20) {
    console.log(`\n  ... and ${postsWithIssues.length - 20} more posts with issues`);
  }

  console.log('\n' + '='.repeat(80));
  const compliantCount = publishedResults.filter(r => r.issues.length === 0).length;
  console.log(`\n✅ ${compliantCount} content files are fully compliant`);
  console.log(`⚠️  ${postsWithIssues.length} content files have suggestions\n`);

  if (publishedResults.length === 0) {
    console.log('ℹ️  No published posts found to audit (drafts and scheduled posts are ignored).');
    return;
  }

  if (postsWithIssues.length > 0) {
    if (strict) {
      console.error('Strict SEO review failed.');
      process.exitCode = 1;
    } else {
      console.log('Editorial suggestions only. Run npm run audit:seo -- --strict to enforce them.');
    }
  } else {
    console.log('🎉 SEO audit passed with no issues.');
  }
}

main();
