// Print-only design system. No remote assets, model-provided HTML or layout instructions.
const sizes = { letter: ['8.5in', '11in'], a4: ['210mm', '297mm'] };
const names = { reflection: 'Guided reflection', exploration: 'Personal exploration',
  ritual: 'Practical ritual', tarot: 'Tarot spread', integration: 'Integration journal', notes: 'Open notes' };
const esc = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function writing(label = '') {
  return '<section class="writing">' + (label ? '<h2>' + esc(label) + '</h2>' : '') +
    '<div class="grid" aria-hidden="true"></div></section>';
}

function contentFor(page) {
  switch (page.type) {
    case 'reflection':
    case 'exploration':
    case 'integration':
      return page.prompts.map(writing).join('');
    case 'notes':
      return writing();
    case 'ritual':
      return '<section class="instruction">' +
        (page.materials.length ? '<h2>Gather, if useful</h2><p>' + page.materials.map(esc).join(' · ') + '</p>' : '') +
        '<h2>Practice</h2><ol>' + page.steps.map((step) => '<li>' + esc(step) + '</li>').join('') +
        '</ol><h2>Adapt it</h2><p>' + esc(page.adaptation) + '</p></section>' + writing(page.reflection);
    case 'tarot':
      return '<section class="instruction"><div class="cards" style="--count:' + page.positions.length + '">' +
        page.positions.map((_, index) => '<div class="card-slot"><span>' + (index + 1) + '</span></div>').join('') +
        '</div><ol class="positions">' + page.positions.map((position) =>
          '<li><strong>' + esc(position.label) + '.</strong> ' + esc(position.question) + '</li>').join('') +
        '</ol></section>' + writing(page.reflection);
    default:
      throw new Error('Unsupported worksheet type.');
  }
}

// Call with schema-validated data. Each worksheet is independently usable.
export function renderCompanionWorksheet(pack, page, format = 'letter') {
  if (!Object.hasOwn(sizes, format)) throw new Error('Unsupported paper size.');
  const [width, height] = sizes[format];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${esc(page.title)} | WitchClick</title>
<style>
@page { size: ${width} ${height}; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; color: #332a32; background: #fffefa; }
body { font: 12pt/1.35 "Cormorant Garamond", Georgia, serif; }
.sheet { width: ${width}; height: ${height}; padding: .58in .65in .47in;
  display: grid; grid-template-rows: auto minmax(0,1fr) auto; gap: .16in; }
header { padding-bottom: .12in; border-bottom: 1px solid #ae899c; }
.brand { display: flex; justify-content: space-between; align-items: center; gap: 12pt;
  font: 9pt/1.3 "Cinzel", Georgia, serif; letter-spacing: .12em; color: #775467; text-transform: uppercase; }
h1 { font: 600 25pt/1.14 "Cinzel", Georgia, serif; margin: 10pt 0 6pt; overflow-wrap: anywhere; }
h2 { font: 600 12pt/1.35 "Cormorant Garamond", Georgia, serif; margin: 0 0 5pt; overflow-wrap: anywhere; }
p { margin: 0 0 6pt; overflow-wrap: anywhere; }
.content { min-height: 0; display: flex; flex-direction: column; gap: .14in; }
.writing { min-height: .95in; flex: 1 1 0; display: flex; flex-direction: column; }
.grid { flex: 1 1 auto; min-height: .55in; border: .6pt solid #d3c4ca; border-radius: 4pt;
  background-image: radial-gradient(circle, #d8c9d0 .55pt, transparent .7pt);
  background-size: 15pt 15pt; background-position: 7.5pt 7.5pt; }
.instruction { flex: 0 0 auto; }
ol { padding-left: 19pt; margin: 0 0 9pt; }
li { padding-left: 2pt; margin-bottom: 4pt; overflow-wrap: anywhere; }
.cards { display: grid; grid-template-columns: repeat(var(--count), minmax(0, 1fr)); gap: 7pt;
  justify-items: center; margin: 0 0 8pt; }
.card-slot { width: 100%; max-width: .88in; aspect-ratio: 2/3; border: 1pt solid #aa879c;
  border-radius: 5pt; display: grid; place-items: center; color: #775467; font-size: 16pt; }
footer { border-top: .7pt solid #d3c4ca; padding-top: 7pt; color: #775467;
  display: flex; justify-content: space-between; gap: 12pt; font-size: 9pt; overflow-wrap: anywhere; }
footer span { min-width: 0; }
</style></head><body><article class="sheet">
<header><div class="brand"><span>WitchClick</span><span>${esc(names[page.type])}</span></div>
<h1>${esc(page.title)}</h1><p>${esc(page.introduction)}</p></header>
<main class="content">${contentFor(page)}</main>
<footer><span>${esc(pack.title)} · Keep for your practice</span><span>witchclick.space/post/${esc(pack.articleSlug)}</span></footer>
</article></body></html>`;
}

export async function renderCompanionPdfs(pack, format = 'letter', pageIds) {
  const chosen = pageIds === undefined ? pack.pages : pack.pages.filter((page) => pageIds.includes(page.id));
  if (!chosen.length || (pageIds && chosen.length !== pageIds.length)) throw new Error('Unknown worksheet selection.');
  if (!Object.hasOwn(sizes, format)) throw new Error('Unsupported paper size.');
  const { chromium } = await import('playwright');
  const browser = await chromium.launch().catch(() => {
    throw new Error('Chromium is unavailable. Run npm run tools:export:install.');
  });
  const files = [];
  try {
    const tab = await browser.newPage({ viewport: { width: 816, height: 1056 } });
    await tab.route('**/*', (route) => route.abort());
    await tab.emulateMedia({ media: 'print' });
    for (const page of chosen) {
      await tab.setContent(renderCompanionWorksheet(pack, page, format), { waitUntil: 'load' });
      await tab.evaluate(async () => { await document.fonts.ready; });
      const overflow = await tab.evaluate(() => {
        const sheet = document.querySelector('.sheet');
        const main = document.querySelector('.content');
        if (!sheet || !main) return true;
        const bottom = main.getBoundingClientRect().bottom;
        return sheet.scrollHeight > sheet.clientHeight + 1 ||
          main.scrollHeight > main.clientHeight + 1 ||
          Array.from(main.children).some((element) => element.getBoundingClientRect().bottom > bottom + 1);
      });
      if (overflow) throw new Error('Worksheet "' + page.title + '" does not fit on one page. Shorten its text and try again.');
      const data = await tab.pdf({ preferCSSPageSize: true, printBackground: true });
      files.push({ name: page.id + '.pdf', data });
    }
    return files;
  } finally {
    await browser.close();
  }
}
