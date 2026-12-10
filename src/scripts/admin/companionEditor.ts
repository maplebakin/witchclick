type Draft = { revision: string; sourceRevision: string; pageTypes: string[]; pack: unknown };
type LoadResult = { articleTitle: string; sourceRevision: string; draft: Draft | null; stale: boolean };
type Validation = { valid: boolean; pack?: unknown; filename?: string; mimeType?: string; base64?: string; issues?: { path: (string | number)[]; message: string }[]; draft?: Draft };
const defaults = ['reflection', 'exploration', 'integration'];

export function initCompanionEditor() {
  const root = document.querySelector<HTMLElement>('[data-companion-editor]');
  if (!root || root.dataset.initialized) return;
  root.dataset.initialized = 'true';
  const get = <T extends HTMLElement>(selector: string) => {
    const node = root.querySelector<T>(selector);
    if (!node) throw new Error('Missing companion editor control: ' + selector);
    return node;
  };
  const article = get<HTMLSelectElement>('[data-article]');
  const load = get<HTMLButtonElement>('[data-load]');
  const status = get<HTMLElement>('[data-status]');
  const loaded = get<HTMLElement>('[data-loaded]');
  const workspace = get<HTMLFieldSetElement>('[data-workspace]');
  const prompt = get<HTMLTextAreaElement>('[data-prompt]');
  const copy = get<HTMLButtonElement>('[data-copy]');
  const pack = get<HTMLTextAreaElement>('[data-pack]');
  const issues = get<HTMLElement>('[data-issues]');
  const format = get<HTMLSelectElement>('[data-format]');
  const previewPage = get<HTMLSelectElement>('[data-preview-page]');
  const preview = get<HTMLButtonElement>('[data-preview]');
  const download = get<HTMLAnchorElement>('[data-download]');
  const iframe = get<HTMLIFrameElement>('[data-pdf-preview]');
  let renderedUrl: string | null = null;
  const reviewRow = get<HTMLElement>('[data-review-row]');
  const reviewed = get<HTMLInputElement>('[data-reviewed]');
  const types = Array.from(root.querySelectorAll<HTMLInputElement>('[data-page-type]'));
  const api = root.dataset.api || 'http://localhost:8787';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (root.dataset.key) headers['X-WC-Dev-Key'] = root.dataset.key;

  let currentSlug = '';
  let sourceRevision = '';
  let draftRevision: string | null = null;
  let pageOrder = [...defaults];
  let dirty = false;
  let busy = false;
  let libraryReady = false;

  function updateControls() {
    article.disabled = busy || !libraryReady;
    load.disabled = busy || !libraryReady || !article.value;
    workspace.disabled = busy || !currentSlug;
    reviewed.disabled = busy;
    copy.disabled = busy || !prompt.value;
    preview.disabled = busy || !previewPage.value;
  }
  function clearIssues() {
    issues.hidden = true;
    issues.textContent = '';
  }
  function showIssues(result: Validation) {
    issues.textContent = (result.issues || []).map((issue) =>
      (issue.path.join('.') || 'Pack') + ': ' + issue.message).join('\n');
    issues.hidden = false;
    status.textContent = 'Review the validation issues below.';
  }
  async function request<T>(endpoint: string, payload: unknown): Promise<T> {
    const response = await fetch(api + endpoint, {
      method: 'POST', headers, body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.error || 'Request failed.');
    return result as T;
  }
  async function run(operation: () => Promise<void>) {
    if (busy) return;
    busy = true;
    clearIssues();
    updateControls();
    try {
      await operation();
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      busy = false;
      updateControls();
    }
  }
  function setTypes(order: string[]) {
    pageOrder = [...order];
    for (const input of types) input.checked = order.includes(input.value);
  }
  function clearRender() {
    if (renderedUrl) URL.revokeObjectURL(renderedUrl);
    renderedUrl = null;
    download.hidden = true;
    download.removeAttribute('href');
    iframe.hidden = true;
    iframe.removeAttribute('src');
  }
  function clearPreviewSelection() {
    previewPage.replaceChildren(new Option('Validate JSON to list worksheets', ''));
    clearRender();
    updateControls();
  }
  function setPreviewPages(value: unknown) {
    if (!value || typeof value !== 'object' || !('pages' in value) || !Array.isArray(value.pages)) return;
    const previous = previewPage.value;
    previewPage.replaceChildren();
    for (const page of value.pages) {
      if (typeof page?.id === 'string' && typeof page?.title === 'string') {
        previewPage.add(new Option(page.title, page.id));
      }
    }
    if (Array.from(previewPage.options).some((option) => option.value === previous)) previewPage.value = previous;
    updateControls();
  }
  function invalidatePrompt() {
    prompt.value = '';
    copy.disabled = true;
  }
  function context() {
    if (!currentSlug) throw new Error('Load an article first.');
    return { articleSlug: currentSlug, sourceRevision, pageTypes: pageOrder };
  }
  async function loadArticle() {
    if (!article.value) return;
    if (dirty && !window.confirm('Discard unsaved companion changes and load the selected article?')) {
      article.value = currentSlug;
      updateControls();
      return;
    }
    const target = article.value;
    await run(async () => {
      status.textContent = 'Loading companion draft…';
      const result = await request<LoadResult>('/companions/load', { articleSlug: target });
      currentSlug = target;
      sourceRevision = result.sourceRevision;
      draftRevision = result.draft?.revision ?? null;
      setTypes(result.draft?.pageTypes ?? defaults);
      pack.value = result.draft ? JSON.stringify(result.draft.pack, null, 2) : '';
      invalidatePrompt();
      clearPreviewSelection();
      if (result.draft) setPreviewPages(result.draft.pack);
      reviewed.checked = false;
      reviewRow.hidden = !result.stale;
      loaded.textContent = 'Editing: ' + result.articleTitle + (result.stale ? ' — source article changed' : '');
      status.textContent = result.stale ? 'Source article changed since this draft was saved. Review the content before saving.' :
        result.draft ? 'Saved draft loaded.' : 'Ready to generate a companion prompt.';
      dirty = false;
    });
  }
  article.addEventListener('change', updateControls);
  load.addEventListener('click', () => void loadArticle());
  for (const input of types) input.addEventListener('change', () => {
    pageOrder = input.checked ? [...pageOrder, input.value] : pageOrder.filter((type) => type !== input.value);
    invalidatePrompt();
    clearPreviewSelection();
    dirty = true;
  });
  pack.addEventListener('input', () => { dirty = true; clearIssues(); clearPreviewSelection(); });
  format.addEventListener('change', clearRender);
  previewPage.addEventListener('change', () => { clearRender(); updateControls(); });
  get<HTMLButtonElement>('[data-prompt-button]').addEventListener('click', () => void run(async () => {
    status.textContent = 'Building prompt…';
    const result = await request<{ prompt: string }>('/companions/prompt', context());
    prompt.value = result.prompt;
    status.textContent = 'Prompt ready to copy. No AI request was made.';
  }));
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(prompt.value);
      status.textContent = 'Prompt copied.';
    } catch {
      prompt.focus();
      prompt.select();
      status.textContent = 'Clipboard unavailable. Copy the selected prompt manually.';
    }
  });
  function validateOrSave(save: boolean) {
    void run(async () => {
      const data: unknown = JSON.parse(pack.value);
      const result = await request<Validation>(save ? '/companions/save' : '/companions/validate', {
        ...context(), pack: data, expectedDraftRevision: draftRevision,
        reviewedSourceChange: reviewed.checked,
      });
      if (!result.valid) return showIssues(result);
      setPreviewPages(result.draft?.pack ?? result.pack ?? data);
      if (save && result.draft) {
        draftRevision = result.draft.revision;
        pack.value = JSON.stringify(result.draft.pack, null, 2);
        reviewRow.hidden = true;
        reviewed.checked = false;
        dirty = false;
      }
      status.textContent = save ? 'Draft saved. Nothing has been published.' : 'Companion JSON is valid.';
    });
  }
  get<HTMLButtonElement>('[data-validate]').addEventListener('click', () => validateOrSave(false));
  get<HTMLButtonElement>('[data-save]').addEventListener('click', () => validateOrSave(true));
  function renderFile(mode: 'preview' | 'export') {
    void run(async () => {
      clearRender();
      status.textContent = mode === 'preview' ? 'Rendering PDF…' : 'Rendering worksheets and building ZIP…';
      const data: unknown = JSON.parse(pack.value);
      const result = await request<Validation>('/companions/' + mode, {
        ...context(), pack: data, format: format.value, pageId: previewPage.value,
      });
      if (!result.valid) return showIssues(result);
      if (!result.base64 || !result.filename || !result.mimeType) throw new Error('Missing rendered file.');
      const binary = atob(result.base64);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      renderedUrl = URL.createObjectURL(new Blob([bytes], { type: result.mimeType }));
      download.href = renderedUrl;
      download.download = result.filename;
      download.textContent = 'Download ' + result.filename;
      download.hidden = false;
      if (mode === 'preview') {
        iframe.src = renderedUrl;
        iframe.hidden = false;
      }
      status.textContent = mode === 'preview' ? 'PDF preview ready.' : 'ZIP ready to download. Nothing has been published.';
    });
  }
  preview.addEventListener('click', () => renderFile('preview'));
  get<HTMLButtonElement>('[data-export]').addEventListener('click', () => renderFile('export'));
  window.addEventListener('pagehide', clearRender);
  window.addEventListener('beforeunload', (event) => {
    if (dirty) { event.preventDefault(); event.returnValue = ''; }
  });
  void run(async () => {
    const result = await request<{ items: { slug: string; title: string }[] }>('/posts/list', {});
    for (const item of result.items) article.add(new Option(item.title + ' (' + item.slug + ')', item.slug));
    libraryReady = true;
    status.textContent = 'Select an article to begin.';
    const requested = new URL(location.href).searchParams.get('article');
    if (requested && result.items.some((item) => item.slug === requested)) article.value = requested;
  });
}
