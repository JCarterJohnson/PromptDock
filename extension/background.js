// Keep toolbar and _execute_action shortcut invocations tied to the active tab.
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId });
});
