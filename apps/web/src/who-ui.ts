/** "Who is learning?" — the student list on My Progress (gap fixes, batch 3). See profiles.ts for where each student's data lives. */
import { h, mount } from './dom';
import { tr } from './i18n';
import { activeProfileId, addProfile, MAX_PROFILES, MAIN, profiles, removeProfile, switchProfile, type DeviceProfile } from './profiles';
import { announce } from './ui';

export const displayName = (p: DeviceProfile) => p.name || (p.id === MAIN ? tr('who.unnamed') : p.id);

export function whoPanel(reload: () => void = () => location.reload()): HTMLElement {
  const list = h('ul', { class: 'who-list' });
  const msg = h('p', { class: 'hint', 'aria-live': 'polite' });
  const name = h('input', { type: 'text', id: 'whoname', maxlength: 40, autocomplete: 'off', placeholder: tr('who.addPh') }) as HTMLInputElement;
  const draw = () => {
    const active = activeProfileId();
    mount(
      list,
      ...profiles().map(p => {
        const here = p.id === active;
        return h(
          'li',
          { class: here ? 'who-row current' : 'who-row', 'data-profile': p.id },
          h('span', { class: 'who-name' }, here ? h('b', {}, displayName(p)) : displayName(p), here ? h('span', { class: 'pill' }, tr('who.here')) : null),
          here
            ? null
            : h(
                'span',
                { class: 'who-actions' },
                h('button', { type: 'button', class: 'small', 'data-switch': p.id, onclick: () => switchProfile(p.id) && reload() }, tr('who.switch')),
                p.id === MAIN
                  ? null
                  : h(
                      'button',
                      {
                        type: 'button',
                        class: 'small danger',
                        'data-remove': p.id,
                        onclick: async () => {
                          if (!confirm(tr('who.confirmRemove', { n: displayName(p) }))) return;
                          if (await removeProfile(p.id)) {
                            msg.textContent = tr('who.removed', { n: displayName(p) });
                            announce(msg.textContent);
                            draw();
                          }
                        },
                      },
                      tr('who.remove'),
                    ),
              ),
        );
      }),
    );
  };
  const add = () => {
    const r = addProfile(name.value);
    if (!r.ok) {
      msg.textContent = r.reason === 'full' ? tr('who.full', { n: MAX_PROFILES }) : tr(r.reason === 'taken' ? 'who.taken' : 'who.empty');
      name.focus();
      return;
    }
    name.value = '';
    msg.textContent = tr('who.added', { n: r.profile.name });
    announce(msg.textContent);
    draw();
  };
  name.addEventListener('keydown', e => {
    if ((e as KeyboardEvent).key === 'Enter') add();
  });
  draw();
  return h(
    'section',
    { class: 'panel', id: 'who', 'data-who': '' },
    h('h3', {}, tr('who.title')),
    h('p', { class: 'hint' }, tr('who.lead')),
    list,
    h('div', { class: 'field' }, h('label', { for: 'whoname' }, tr('who.addLabel')), name),
    h('div', { class: 'actions' }, h('button', { type: 'button', 'data-add-profile': '', onclick: add }, tr('who.add'))),
    msg,
  );
}
