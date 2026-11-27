(() => {
  'use strict';

  // Evita observers duplicados quando o script é injetado em uma aba que já o possui.
  if (window.__gmailHovercardExpanderLoaded) return;
  window.__gmailHovercardExpanderLoaded = true;

  const GMAIL_HOST = 'mail.google.com';
  const CONTACTS_HOST = 'contacts.google.com';
  const HOVERCARD_PATH = '/widget/hovercard';
  const HOVERCARD_IFRAME_SELECTOR = 'iframe[src*="contacts.google.com/widget/hovercard"]';
  const FRAME_CLASS = 'gmail-hovercard-expander-frame';
  const CARD_ORIGINAL_WIDTH = '340px';
  const EXPANDED_WIDTH = '600px';

  let scheduled = false;

  function schedule(task) {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      task();
    });
  }

  function setImportant(el, property, value) {
    el.style.setProperty(property, value, 'important');
  }

  // Estilos inline originais de cada elemento alterado, para restaurar quando o card não estiver mais visível.
  const savedStyles = new Map();
  const SIZING_PROPS = ['width', 'max-width'];

  function captureStyles(el) {
    const styles = {};
    SIZING_PROPS.forEach((prop) => {
      styles[prop] = {
        value: el.style.getPropertyValue(prop),
        priority: el.style.getPropertyPriority(prop)
      };
    });
    return styles;
  }

  function restoreStyles(el, styles) {
    SIZING_PROPS.forEach((prop) => {
      const { value, priority } = styles[prop];
      if (value) {
        el.style.setProperty(prop, value, priority);
      } else {
        el.style.removeProperty(prop);
      }
    });
  }

  function collectSizingTargets() {
    const targets = new Set();
    document.querySelectorAll(HOVERCARD_IFRAME_SELECTOR).forEach((iframe) => {
      if (iframe.getClientRects().length > 0) targets.add(iframe);
    });
    return targets;
  }

  function syncHovercardSizing() {
    const targets = collectSizingTargets();

    for (const [el, styles] of savedStyles) {
      if (!targets.has(el)) {
        restoreStyles(el, styles);
        savedStyles.delete(el);
      }
    }

    targets.forEach((el) => {
      if (!savedStyles.has(el)) savedStyles.set(el, captureStyles(el));
      SIZING_PROPS.forEach((prop) => {
        if (el.style.getPropertyValue(prop) !== EXPANDED_WIDTH || el.style.getPropertyPriority(prop) !== 'important') {
          setImportant(el, prop, EXPANDED_WIDTH);
        }
      });
    });
  }

  const expandedElements = new WeakSet();

  function expandCardText() {
    // Leituras antes das escritas: intercalá-las força um recálculo de layout por elemento.
    const matches = [];
    document.querySelectorAll('div, c-wiz').forEach((el) => {
      if (expandedElements.has(el)) return;
      const cs = getComputedStyle(el);
      if (cs.width === CARD_ORIGINAL_WIDTH || cs.maxWidth === CARD_ORIGINAL_WIDTH) {
        matches.push(el);
      }
    });

    matches.forEach((el) => {
      setImportant(el, 'width', '100%');
      setImportant(el, 'max-width', EXPANDED_WIDTH);
      expandedElements.add(el);
    });
  }

  function initGmailFrame() {
    syncHovercardSizing();
    // A sincronização é idempotente: não altera estilos já corretos, então as mutações causadas por ela não geram loop.
    new MutationObserver(() => schedule(syncHovercardSizing)).observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'style', 'class', 'hidden']
    });
  }

  function initHovercardFrame() {
    document.documentElement.classList.add(FRAME_CLASS);
    expandCardText();
    // Somente childList: alterações de estilo feitas aqui não devem disparar o observer novamente.
    new MutationObserver(() => schedule(expandCardText)).observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  if (location.hostname === GMAIL_HOST) {
    initGmailFrame();
  } else if (location.hostname === CONTACTS_HOST && location.pathname.startsWith(HOVERCARD_PATH)) {
    initHovercardFrame();
  }
})();
