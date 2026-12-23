import { SESSION, keepSignedIn, watchSession } from './core/iskam.js';
chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: chrome.runtime.getURL('app.html') }));
for (const on of [chrome.runtime.onInstalled, chrome.runtime.onStartup, chrome.permissions.onAdded, chrome.permissions.onRemoved]) on.addListener(() => watchSession());
chrome.alarms.onAlarm.addListener(async a => { if (a.name === SESSION) { await watchSession(); await keepSignedIn(); } });
