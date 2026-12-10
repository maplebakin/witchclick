import { describe, expect, it } from 'vitest';
import { renderCompanionWorksheet } from '../server/lib/companionWorksheet.js';
import { createCompanionZip } from '../server/lib/companionZip.js';
import type { CompanionPack, CompanionPage } from '../server/lib/companionPackSchema.js';

const base = { id: 'first', title: 'A <question>', introduction: 'Consider "this" & that.' };
const pages: CompanionPage[] = [
  { ...base, type: 'reflection', prompts: ['What do you notice?'] },
  { ...base, id: 'explore', type: 'exploration', prompts: ['What else?'] },
  { ...base, id: 'ritual', type: 'ritual', materials: [], steps: ['Choose an object.'], adaptation: 'Use a word instead.', reflection: 'What changed?' },
  { ...base, id: 'tarot', type: 'tarot', positions: [{ label: 'Choice', question: 'What remains mine?' }], reflection: 'What else?' },
  { ...base, id: 'integrate', type: 'integration', prompts: ['Return when useful.'] },
  { ...base, id: 'notes', type: 'notes' },
];
const pack: CompanionPack = { specVersion: 1, articleSlug: 'a-test', title: 'A practice', pages };

describe('print worksheet templates', () => {
  it('renders all supported worksheet types with independent source context', () => {
    for (const page of pages) {
      const html = renderCompanionWorksheet(pack, page);
      expect(html).toContain('Keep for your practice');
      expect(html).toContain('witchclick.space/post/a-test');
      expect(html).toContain('class="grid"');
      expect(html).toContain('A &lt;question&gt;');
      expect(html).not.toContain('A <question>');
      expect(html).not.toMatch(/<script|<link[^>]+href/i);
    }
  });
  it('supports two standard paper sizes and tarot card placement', () => {
    expect(renderCompanionWorksheet(pack, pages[0]!, 'a4')).toContain('210mm 297mm');
    const tarot = renderCompanionWorksheet(pack, pages[3]!);
    expect(tarot).toContain('8.5in 11in');
    expect(tarot).toContain('class="card-slot"');
    expect(tarot).toContain('What remains mine?');
  });
});

describe('standalone PDF ZIP packaging', () => {
  it('writes a local file record, matching central directory and end record', () => {
    const data = Buffer.from('%PDF-1.7\nexample');
    const zip = createCompanionZip([{ name: 'first.pdf', data }]);
    expect(zip.readUInt32LE(0)).toBe(0x04034b50);
    const length = zip.readUInt16LE(26);
    expect(zip.subarray(30, 30 + length).toString()).toBe('first.pdf');
    expect(zip.subarray(30 + length, 30 + length + data.length)).toEqual(data);
    const end = zip.length - 22;
    expect(zip.readUInt32LE(end)).toBe(0x06054b50);
    expect(zip.readUInt16LE(end + 10)).toBe(1);
    const central = zip.readUInt32LE(end + 16);
    expect(zip.readUInt32LE(central)).toBe(0x02014b50);
    expect(zip.readUInt32LE(central + 16)).toBe(zip.readUInt32LE(14));
    expect(zip.readUInt32LE(central + 42)).toBe(0);
  });
  it('rejects unsafe names, duplicate names and non-PDF content', () => {
    const data = Buffer.from('%PDF-1.7');
    expect(() => createCompanionZip([{ name: '../bad.pdf', data }])).toThrow();
    expect(() => createCompanionZip([{ name: 'good.pdf', data }, { name: 'good.pdf', data }])).toThrow();
    expect(() => createCompanionZip([{ name: 'good.pdf', data: Buffer.from('not pdf') }])).toThrow();
  });
});
