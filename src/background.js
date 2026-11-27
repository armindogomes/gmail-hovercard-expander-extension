const GMAIL_URL_PATTERN = 'https://mail.google.com/*';

async function injectIntoOpenGmailTabs() {
  const tabs = await chrome.tabs.query({ url: GMAIL_URL_PATTERN });

  for (const tab of tabs) {
    const target = { tabId: tab.id, allFrames: true };
    try {
      await chrome.scripting.insertCSS({ target, files: ['content.css'] });
      await chrome.scripting.executeScript({ target, files: ['content.js'] });
    } catch (error) {
    }
  }
}

chrome.runtime.onInstalled.addListener(injectIntoOpenGmailTabs);
