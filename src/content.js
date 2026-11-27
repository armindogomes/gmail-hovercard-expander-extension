(() => {
  'use strict';

  if (window.__gmailHovercardExpanderLoaded) return;
  window.__gmailHovercardExpanderLoaded = true;

  const GMAIL_HOST = 'mail.google.com';
  const CONTACTS_HOST = 'contacts.google.com';
  const HOVERCARD_PATH = '/widget/hovercard';
  const HOVERCARD_IFRAME_SELECTOR = 'iframe[src*="contacts.google.com/widget/hovercard"]';
  const FRAME_CLASS = 'gmail-hovercard-expander-frame';
  const CARD_SELECTOR = '.YEY9Zd';
  const MIN_WIDTH = 340;
  const MAX_WIDTH = 600;
  const SIZE_MESSAGE = 'gmail-hovercard-expander-size';
  const SIZE_REQUEST = 'gmail-hovercard-expander-size-request';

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

    for (const [el, saved] of savedStyles) {
      if (!targets.has(el)) {
        restoreStyles(el, saved.styles);
        savedStyles.delete(el);
      }
    }

    targets.forEach((el) => {
      const isNew = !savedStyles.has(el);
      if (isNew) savedStyles.set(el, { styles: captureStyles(el), width: MAX_WIDTH });
      const saved = savedStyles.get(el);
      const sizing = { width: `${saved.width}px`, 'max-width': `${MAX_WIDTH}px` };
      for (const [prop, value] of Object.entries(sizing)) {
        if (el.style.getPropertyValue(prop) !== value || el.style.getPropertyPriority(prop) !== 'important') {
          setImportant(el, prop, value);
        }
      }
      if (isNew) el.contentWindow.postMessage({ type: SIZE_REQUEST }, `https://${CONTACTS_HOST}`);
    });
  }

  function initGmailFrame() {
    window.addEventListener('message', (event) => {
      if (event.origin !== `https://${CONTACTS_HOST}` || event.data?.type !== SIZE_MESSAGE ||
          !Number.isFinite(event.data.width)) return;
      for (const [iframe, saved] of savedStyles) {
        if (iframe.contentWindow === event.source) {
          saved.width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.ceil(event.data.width)));
          schedule(syncHovercardSizing);
          break;
        }
      }
    });
    syncHovercardSizing();
    new MutationObserver(() => schedule(syncHovercardSizing)).observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'style', 'class', 'hidden']
    });
  }

  function initHovercardFrame() {
    document.documentElement.classList.add(FRAME_CLASS);
    let card = null;
    const reportSize = () => {
      if (!card || window.parent === window) return;
      const width = card.getBoundingClientRect().width;
      if (width > 0) window.parent.postMessage({ type: SIZE_MESSAGE, width }, `https://${GMAIL_HOST}`);
    };
    const resizeObserver = new ResizeObserver(reportSize);
    const observeCard = () => {
      const current = document.querySelector(CARD_SELECTOR);
      if (current === card) return;
      if (card) resizeObserver.unobserve(card);
      card = current;
      if (card) {
        resizeObserver.observe(card);
        reportSize();
      }
    };
    window.addEventListener('message', (event) => {
      if (event.origin === `https://${GMAIL_HOST}` && event.source === window.parent &&
          event.data?.type === SIZE_REQUEST) {
        observeCard();
        reportSize();
      }
    });
    observeCard();
    new MutationObserver(() => schedule(observeCard)).observe(document.documentElement, {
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
