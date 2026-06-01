/**
 * SiteSeeker 内容脚本
 * 
 * 职责：
 * 1. 注入到所有页面，提供基础交互能力
 * 2. 响应 background 的 getSelection 等消息
 * 3. 可在此扩展自定义页面操作逻辑
 * 
 * 注意：主要的数据提取逻辑已通过 chrome.scripting.executeScript 
 * 在 background.js 中直接注入到目标页面，content script 作为补充。
 */

console.log('[SiteSeeker] Content script loaded on', window.location.href);

// 获取选中文本
function getSelectionText() {
  const selection = window.getSelection();
  return selection.toString().trim();
}

// 监听来自 background 的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  switch (request.action) {
    case 'getSelection':
      sendResponse({
        success: true,
        text: getSelectionText(),
        url: window.location.href
      });
      break;

    case 'ping':
      sendResponse({ success: true, pong: true, url: window.location.href });
      break;

    default:
      console.log('[SiteSeeker] Content script received unknown action:', request.action);
  }
});

// 监听选中文本变化，可用于自动填充侧边栏关键词
let lastSelection = '';
document.addEventListener('selectionchange', () => {
  const currentSelection = getSelectionText();
  if (currentSelection && currentSelection !== lastSelection && currentSelection.length > 0) {
    lastSelection = currentSelection;
    // 可以在这里发送消息到 sidebar 自动填充
    // chrome.runtime.sendMessage({ action: 'selectionChanged', text: currentSelection });
  }
});
