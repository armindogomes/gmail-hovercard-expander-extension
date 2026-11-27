const GMAIL_URL_PATTERN = 'https://mail.google.com/*';

// Abas do Gmail abertas antes da instalação não recebem o content script automaticamente.
async function injectIntoOpenGmailTabs() {
  const tabs = await chrome.tabs.query({ url: GMAIL_URL_PATTERN });

  for (const tab of tabs) {
    const target = { tabId: tab.id, allFrames: true };
    try {
      await chrome.scripting.insertCSS({ target, files: ['content.css'] });
      await chrome.scripting.executeScript({ target, files: ['content.js'] });
    } catch (error) {
      // Abas que não aceitam injeção (ex.: páginas de erro ou descarregadas) são ignoradas.
    }
  }
}

chrome.runtime.onInstalled.addListener(injectIntoOpenGmailTabs);
