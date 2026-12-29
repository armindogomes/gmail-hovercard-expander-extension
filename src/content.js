(() => {
  'use strict';

  if (window.__gmailHovercardExpanderLoaded) return;
  window.__gmailHovercardExpanderLoaded = true;

  const GMAIL_HOST = 'mail.google.com';
  const CONTACTS_HOST = 'contacts.google.com';
  const HOVERCARD_PATH_PATTERN = /^\/(?:u\/\d+\/)?widget\/hovercard(?:\/|$)/;
  const HOVERCARD_IFRAME_SELECTOR = 'iframe[src^="https://contacts.google.com/"][src*="/widget/hovercard"]';
  const FRAME_CLASS = 'gmail-hovercard-expander-frame';
  const CARD_SELECTOR = '.YEY9Zd';
  const MIN_WIDTH = 340;
  const MAX_WIDTH = 600;
  const SIZE_MESSAGE = 'gmail-hovercard-expander-size';
  const SIZE_REQUEST = 'gmail-hovercard-expander-size-request';
  const CLEANUP_EVENT = 'gmail-hovercard-expander-cleanup';

  document.dispatchEvent(new Event(CLEANUP_EVENT));

  let animationFrame = null;
  let active = true;

  function schedule(task) {
    if (!active || animationFrame !== null) return;
    animationFrame = requestAnimationFrame(() => {
      animationFrame = null;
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
      // The iframe may still contain Gmail's initial document while it navigates.
      if (isNew) el.contentWindow.postMessage({ type: SIZE_REQUEST }, '*');
    });
  }

  function initGmailFrame() {
    const onMessage = (event) => {
      if (event.origin !== `https://${CONTACTS_HOST}` || event.data?.type !== SIZE_MESSAGE ||
          !Number.isFinite(event.data.width)) return;
      for (const [iframe, saved] of savedStyles) {
        if (iframe.contentWindow === event.source) {
          saved.width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.ceil(event.data.width)));
          schedule(syncHovercardSizing);
          break;
        }
      }
    };
    window.addEventListener('message', onMessage);
    syncHovercardSizing();
    const observer = new MutationObserver(() => schedule(syncHovercardSizing));
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'style', 'class', 'hidden']
    });
    return () => {
      observer.disconnect();
      window.removeEventListener('message', onMessage);
      for (const [el, saved] of savedStyles) restoreStyles(el, saved.styles);
      savedStyles.clear();
    };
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
    const onMessage = (event) => {
      if (event.origin === `https://${GMAIL_HOST}` && event.source === window.parent &&
          event.data?.type === SIZE_REQUEST) {
        observeCard();
        reportSize();
      }
    };
    window.addEventListener('message', onMessage);
    observeCard();
    const observer = new MutationObserver(() => schedule(observeCard));
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
    return () => {
      observer.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener('message', onMessage);
      document.documentElement.classList.remove(FRAME_CLASS);
    };
  }

  let cleanup;
  if (location.hostname === GMAIL_HOST) {
    cleanup = initGmailFrame();
  } else if (location.hostname === CONTACTS_HOST && HOVERCARD_PATH_PATTERN.test(location.pathname)) {
    cleanup = initHovercardFrame();
  }

  if (cleanup) {
    const interval = setInterval(checkContext, 1000);
    let reconnectTimer = null;

    function shutdown() {
      if (!active) return;
      active = false;
      clearInterval(interval);
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      document.removeEventListener(CLEANUP_EVENT, shutdown);
      cleanup();
      delete window.__gmailHovercardExpanderLoaded;
    }

    function checkContext() {
      if (!chrome.runtime?.id) shutdown();
    }

    function connect() {
      // The extension may have been reloaded while the reconnect timer was pending.
      checkContext();
      if (!active) return;
      const port = chrome.runtime.connect();
      port.onDisconnect.addListener(() => {
        const error = chrome.runtime?.lastError;
        checkContext();
        if (active) {
          if (error) console.error('Hovercard expander connection lost:', error.message);
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connect();
          }, 1000);
        }
      });
    }
    document.addEventListener(CLEANUP_EVENT, shutdown);
    connect();
  }
})();
