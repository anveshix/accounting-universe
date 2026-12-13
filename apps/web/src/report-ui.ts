/**
 * "Report an error" (त्रुटि बताएँ): a small panel that builds a report and lets the student share or copy it.
 * Nothing is sent by the app (AGENTS.md rule 5): the share sheet or the clipboard hands the text to the student,
 * who sends it to their own teacher. The text itself comes from `errorReport` in the curriculum package (tested there).
 */
import { ERROR_KINDS, errorReport, type ErrorKind } from '@accounting-universe/curriculum';
import { h, mount } from './dom';
import { tr } from './i18n';
import { state } from './state';

export interface ReportContext {
  readonly page: string;
  readonly question?: { readonly skill: string; readonly seed: number; readonly topic: string };
}

let n = 0;
/** A <details> panel; `ctx` is read when the panel opens, so it always describes the page as it is now. */
export function reportPanel(ctx: () => ReportContext, opts: { compact?: boolean } = {}): HTMLDetailsElement {
  const id = `rep-${++n}`;
  const summary = h('summary', { 'data-report-error': '' }, tr('err.btn'));
  const body = h('div', { class: 'report-body' });
  const panel = h('details', { class: 'report-error no-print' + (opts.compact ? ' compact' : '') }, summary, body);
  const draw = () => {
    summary.textContent = tr('err.btn');
    if (!panel.open) {
      mount(body);
      return;
    }
    const kinds = h('select', { id: `${id}-kind` }, ...ERROR_KINDS.map(k => h('option', { value: k.kind }, state.lang === 'hi' ? k.hi : k.en)));
    const note = h('textarea', { id: `${id}-note`, rows: 3, maxlength: 500, placeholder: tr('err.notePh') });
    const preview = h('pre', { class: 'report-preview', 'data-report-text': '' });
    const msg = h('p', { class: 'hint', role: 'status', 'aria-live': 'polite' });
    const text = () => errorReport({ kind: kinds.value as ErrorKind, note: note.value, when: new Date(), ...ctx() });
    const refresh = () => {
      preview.textContent = text();
    };
    kinds.addEventListener('change', refresh);
    note.addEventListener('input', refresh);
    const copy = async (): Promise<boolean> => {
      try {
        await navigator.clipboard.writeText(text());
        msg.textContent = tr('err.copied');
        return true;
      } catch {
        msg.textContent = tr('err.failed');
        return false;
      }
    };
    const canShare = typeof navigator.share === 'function';
    mount(
      body,
      h('p', { class: 'hint' }, tr('err.lead')),
      h('label', { for: `${id}-kind` }, tr('err.kind')),
      kinds,
      h('label', { for: `${id}-note` }, tr('err.note')),
      note,
      h('p', { class: 'hint' }, tr('err.preview')),
      preview,
      h(
        'div',
        { class: 'actions' },
        canShare
          ? h(
              'button',
              {
                type: 'button',
                class: 'primary',
                'data-report-share': '',
                onclick: async () => {
                  try {
                    await navigator.share({ title: tr('err.btn'), text: text() });
                    msg.textContent = tr('err.shared');
                  } catch (e) {
                    if ((e as Error)?.name !== 'AbortError') await copy();
                  }
                },
              },
              tr('err.share'),
            )
          : null,
        h(
          'button',
          {
            type: 'button',
            class: canShare ? '' : 'primary',
            'data-report-copy': '',
            onclick: () => {
              void copy();
            },
          },
          tr('err.copy'),
        ),
      ),
      msg,
    );
    refresh();
  };
  panel.addEventListener('toggle', draw);
  return panel;
}
