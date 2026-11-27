const GMAIL_URL_PATTERN = 'https://mail.google.com/*';

async function injectIntoOpenGmailTabs() {
  const tabs = await chrome.tabs.query({ url: GMAIL_URL_PATTERN });

  for (const tab of tabs) {
    const target = { tabId: tab.id, allFrames: true };
    try {
      await chrome.scripting.insertCSS({ target, files: ['content.css'] });
      await chrome.scripting.executeScript({ target, files: ['content.js'] });
    } catch (error) {
      console.error('Could not inject the hovercard expander into a Gmail tab:', error);
    }
  }
}

chrome.runtime.onInstalled.addListener(injectIntoOpenGmailTabs);
chrome.management.onEnabled.addListener((info) => {
  if (info.id === chrome.runtime.id) injectIntoOpenGmailTabs();
});

const connections = new Set();
chrome.runtime.onConnect.addListener((port) => {
  connections.add(port);
  port.onDisconnect.addListener(() => connections.delete(port));
});
