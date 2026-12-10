# Practice companions

## Local authoring

1. Start WitchClick with `npm run dev`. Open **Library → Practice companions**.
2. Select an existing article and load it. Choose worksheet types in the intended sequence.
3. Generate the prompt, copy it into an external writing assistant, then paste the returned JSON. WitchClick performs no AI requests.
4. Validate and edit the JSON. Save explicitly to persist a private draft.
5. Choose US Letter or A4, select a validated worksheet and preview its PDF. Generate a test ZIP for all sheets. Install Chromium using `npm run tools:export:install` if needed.

Drafts live in `content/companion-packs/drafts/<article-slug>.json`, not in public assets. The source revision is a digest of the source title, frontmatter and body. A changed source requires explicit review; a conflicting draft revision requires reload. Preview and export never publish or change the saved draft. The rendering engine escapes all generated content and blocks external network requests. Fonts use local system availability with serif fallbacks; embedding approved local font assets is a future improvement.

## Current limits

- One to eight standalone sheets per pack; PDF layout is a first-pass design with overflow checks. Visual acceptance in Chromium and an actual annotation app is still required.
- The existing tarot generator creates a separate article draft. A reliable canonical spread association has not yet been wired into this screen; editors must manually review related spread content. The underlying validation contract can preserve supplied canonical positions.
- Test exports are local. Public publish/unpublish, the article footer, and integration with the production static build are intentionally not enabled.
- Existing article generation is unchanged; the editorial guide is currently consumed only by the companion prompt builder.

## Acceptance before merging

Run `npm run check`, `npx vitest run tests/companion-pack.test.ts tests/companion-drafts.test.ts tests/companion-render.test.ts`, the full suite and `npm run build`. Exercise all page types in both sizes using maximum-length and realistic samples; check pagination, contrast, writing space, ZIP extraction, PDF import and draft-leak behavior. Verify keyboard-only use and failed network/clipboard recovery. No publish controls should be enabled until the approved artifact route and release safety tests are implemented.
