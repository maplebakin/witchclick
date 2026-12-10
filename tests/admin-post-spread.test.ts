import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import { expect, it, vi } from 'vitest';
import { genprompt } from '../tools/src/genprompt';

const source = fs.readFileSync(new URL('../src/scripts/admin/adminPostEditor.ts', import.meta.url), 'utf8');
const script = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;

it('prepares a companion spread from the current editor without saving the draft', async () => {
  const dom = new JSDOM(`
    <div data-post-editor>
      <select data-post-list></select>
      <textarea data-frontmatter></textarea>
      <textarea data-markdown></textarea>
      <button data-create-spread disabled></button>
      <section data-spread-panel hidden>
        <p data-spread-status></p>
        <textarea data-spread-prompt hidden></textarea>
        <button data-copy-spread hidden></button>
      </section>
    </div>`, { runScripts: 'outside-only' });
  const { window } = dom;
  const select = <T extends HTMLElement>(name: string) =>
    window.document.querySelector<T>(`[data-${name}]`)!;
  const button = select<HTMLButtonElement>('create-spread');
  const prompt = select<HTMLTextAreaElement>('spread-prompt');
  const requests: string[] = [];
  const writeText = vi.fn(async (_value: string) => {});
  Object.defineProperty(window.navigator, 'clipboard', { value: { writeText } });

  window.fetch = async (url, options) => {
    const path = new URL(String(url)).pathname;
    requests.push(path);
    if (path === '/posts/list') {
      return Response.json({ ok: true, items: [{ slug: 'unfinished', title: 'Unfinished', draft: true }] });
    }
    if (path === '/posts/load') {
      return Response.json({
        ok: true,
        slug: 'unfinished',
        frontmatter: 'title: Unfinished',
        markdown: 'Saved text',
      });
    }
    if (path === '/genprompt') {
      const { mode, editorialInstructions, ...optionsFromForm } = JSON.parse(String(options?.body));
      expect(mode).toBe('grimoireTarot');
      expect(editorialInstructions).toContain('Do not link to or disclose the unpublished source');
      return Response.json({ ok: true, prompt: genprompt({ ...optionsFromForm, mode, editorialInstructions }).prompt });
    }
    throw new Error(`Unexpected request: ${path}`);
  };

  try {
    window.eval(script);
    const posts = select<HTMLSelectElement>('post-list');
    await vi.waitFor(() => expect(posts.options.length).toBeGreaterThan(0));
    await vi.waitFor(() => expect(button.disabled).toBe(false));
    select<HTMLTextAreaElement>('frontmatter').value = 'title: Leaving a Light On';
    select<HTMLTextAreaElement>('markdown').value = 'A new reflection about the kitchen light.';
    button.click();
    await vi.waitFor(() => expect(prompt.hidden).toBe(false));
    expect(prompt.value).toContain('Leaving a Light On');
    expect(prompt.value).toContain('A new reflection about the kitchen light.');
    expect(prompt.value).toContain('3–7 card positions');
    expect(prompt.value).not.toContain('Saved text');
    select<HTMLButtonElement>('copy-spread').click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(prompt.value));
    expect(requests).toEqual(['/posts/list', '/posts/load', '/genprompt']);
  } finally {
    window.close();
  }
});
