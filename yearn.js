/*!
 * yearn.js — optional helpers for yearn.css. No dependencies, no classes.
 *
 *   <script src="yearn.js" defer></script>
 *
 * Click to copy (any element):
 *   <button data-copy="npm i yearn.css">Copy install</button>
 *   <code data-copy>npm i yearn.css</code>            copies its own text
 *   <button data-copy-target="#token">Copy</button>    copies another element
 *   <pre data-copy><code>…</code></pre>                adds a Copy button
 *   Options: data-copy-toast="Copied!" (or "off"), data-copied-label="Copied"
 *
 * Toasts:
 *   <button data-toast="Saved" data-toast-type="success">Save</button>
 *   yearn.toast("Saved", { type: "success" })   type: info | success | warning | danger
 *   Options: duration (ms, default 3500; 0 keeps it until clicked)
 *
 * yearn.copy(textOrElement, { toast }) → Promise<boolean>
 * yearn.init(root) wires up content you add after page load.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.yearn = Object.assign(root.yearn || {}, api);
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_TOASTS = 4;
  const COPIED_MS = 1500;
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- toasts ---------------------------------------------------------

  let stack;
  function getStack() {
    if (stack?.isConnected) return stack;
    stack = document.createElement('ol');
    stack.setAttribute('data-toasts', '');
    stack.setAttribute('popover', 'manual');
    stack.setAttribute('role', 'status');
    stack.setAttribute('aria-live', 'polite');
    document.body.append(stack);
    return stack;
  }

  function toast(message, options = {}) {
    const { type = 'info', duration = 3500 } = options;
    const list = getStack();
    const li = document.createElement('li');
    li.dataset.type = type;
    li.textContent = message;
    if (type === 'danger') li.setAttribute('role', 'alert');

    let timer;
    const start = () => { if (duration > 0) timer = setTimeout(dismiss, duration); };
    function dismiss() {
      clearTimeout(timer);
      if (li.dataset.leaving != null || !li.isConnected) return;
      li.dataset.leaving = '';
      const done = () => { li.remove(); if (!list.children.length) list.hidePopover?.(); };
      if (reduceMotion()) done();
      else { li.addEventListener('animationend', done, { once: true }); setTimeout(done, 400); }
    }
    li.addEventListener('click', dismiss);
    li.addEventListener('pointerenter', () => clearTimeout(timer));
    li.addEventListener('pointerleave', start);

    list.append(li);
    while (list.querySelectorAll('li:not([data-leaving])').length > MAX_TOASTS) {
      list.querySelector('li:not([data-leaving])').remove();
    }
    // Re-open so the stack is the topmost layer, above any open <dialog>.
    if (list.showPopover) { if (list.matches(':popover-open')) list.hidePopover(); list.showPopover(); }
    start();
    return { element: li, dismiss };
  }

  // ---- copy -----------------------------------------------------------

  async function writeText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Insecure context (http://, file://) or permission denied.
      const ta = Object.assign(document.createElement('textarea'), { value: text });
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch {}
      ta.remove();
      return ok;
    }
  }

  const textOf = (el) => {
    if (el.matches('input, textarea, select')) return el.value;
    if (el.matches('pre')) {
      const code = el.querySelector(':scope > code');
      if (code) return code.textContent;
      const clone = el.cloneNode(true);
      clone.querySelector(':scope > [data-copy-button]')?.remove();
      return clone.textContent;
    }
    return el.textContent.trim();
  };

  async function copy(source, options = {}) {
    const text = typeof source === 'string' ? source : textOf(source);
    const ok = await writeText(text);
    const message = options.toast ?? 'Copied to clipboard';
    if (message && message !== 'off') {
      toast(ok ? message : 'Couldn’t copy. Select and copy it by hand.', { type: ok ? 'success' : 'danger' });
    }
    return ok;
  }

  function flash(el) {
    const label = el.dataset.copiedLabel;
    const original = el.textContent;
    clearTimeout(el._yearnTimer);
    el.setAttribute('data-copied', '');
    if (label) el.textContent = label;
    el._yearnTimer = setTimeout(() => {
      el.removeAttribute('data-copied');
      if (label) el.textContent = original;
    }, COPIED_MS);
  }

  async function activate(el) {
    let source;
    if (el.hasAttribute('data-copy-button')) source = el.parentElement;
    else if (el.dataset.copyTarget) source = document.querySelector(el.dataset.copyTarget);
    else source = el.dataset.copy || el;
    if (!source) return;
    if (await copy(source, { toast: el.dataset.copyToast ?? el.closest('[data-copy-toast]')?.dataset.copyToast })) flash(el);
  }

  // ---- wiring ---------------------------------------------------------

  const NATIVE = 'button, a[href], input, textarea, select, summary';

  function init(scope = document) {
    for (const el of scope.querySelectorAll('[data-copy], [data-copy-target]')) {
      if (el.matches('pre')) {
        if (!el.querySelector(':scope > [data-copy-button]')) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = 'Copy';
          b.dataset.copyButton = '';
          b.dataset.copiedLabel = 'Copied';
          b.setAttribute('aria-label', 'Copy code');
          el.append(b);
        }
      } else if (!el.matches(NATIVE) && !el.hasAttribute('tabindex')) {
        el.tabIndex = 0;
        el.setAttribute('role', 'button');
      }
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (event) => {
      const t = event.target.closest?.('[data-copy-button], [data-copy-target], [data-copy], [data-toast]');
      if (!t) return;
      // A <pre data-copy> only copies from its button, so text can still be selected.
      if (t.matches('pre[data-copy]') && !event.target.closest('[data-copy-button]')) return;
      if (t.matches('a[href]')) event.preventDefault();
      if (t.matches('[data-copy-button], [data-copy-target], [data-copy]')) activate(t);
      if (t.hasAttribute('data-toast')) toast(t.dataset.toast, { type: t.dataset.toastType });
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const t = event.target;
      if (t.matches?.('[data-copy][role="button"]:not(button, a, input)')) {
        event.preventDefault();
        activate(t);
      }
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
    else init();
  }

  return { toast, copy, init };
});
