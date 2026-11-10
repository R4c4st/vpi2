/* Navigation entre écrans + gestion de la touche retour (Android / navigateur) */
import { closeTop } from './ui.js';

const views = {};
const stack = [];
let cur = null;

function render() {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.dataset.view === cur.name));
  return views[cur.name].show(cur.params || {});
}

export const Nav = {
  register(name, view) { views[name] = view; },
  current: () => cur,
  async go(name, params = {}, { replace = false } = {}) {
    if (cur && views[cur.name].leave) await views[cur.name].leave();
    if (cur && !replace) stack.push(cur);
    cur = { name, params };
    await render();
  },
  /** Revient à l'écran précédent. Renvoie false s'il n'y en a pas. */
  async back() {
    if (!stack.length) return false;
    if (views[cur.name].leave) await views[cur.name].leave();
    cur = stack.pop();
    await render();
    return true;
  },
  /** Branche la touche retour : ferme d'abord la feuille ouverte, puis le panneau de l'écran, puis remonte d'un écran. */
  bindBackButton() {
    history.replaceState({ sn: 'root' }, '');
    history.pushState({ sn: 'app' }, '');
    addEventListener('popstate', async () => {
      let handled = closeTop();
      if (!handled && cur && views[cur.name].onBack) handled = views[cur.name].onBack();
      if (!handled) handled = await Nav.back();
      if (handled) history.pushState({ sn: 'app' }, '');
    });
  },
};
