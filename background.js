/**
 * SiteSeeker 后台服务脚本
 * 
 * 职责：
 * 1. TaskManager - 管理多站点搜索任务的调度与执行
 * 2. 消息路由 - 处理来自 sidebar 和 content script 的消息
 * 3. 右键菜单 - 提供快捷打开侧边栏入口
 * 
 * 任务执行流程：
 * sidebar 发送 startSearch → TaskManager 串行/并行处理每个站点 →
 * 创建标签页 → 等待加载 → 注入 extractor → 获取结果 → 关闭标签页 →
 * 广播进度到 sidebar → 全部完成后发送完成消息
 */

import { siteRegistry } from './sites/index.js';

console.log('[SiteSeeker] Background script loaded');

// ==================== TaskManager ====================

class TaskManager {
  constructor() {
    this.isRunning = false;
    this.abortController = null;
    this.currentTabId = null;
  }

  /**
   * 启动多站点搜索任务
   * @param {string} keyword - 搜索关键词
   * @param {string[]} siteIds - 要搜索的站点 ID 列表
   * @param {Function} onProgress - 进度回调
   * @returns {Promise<Object[]>} 所有站点的结果
   */
  async startSearch(keyword, siteIds, onProgress) {
    if (this.isRunning) {
      throw new Error('已有任务正在运行，请先停止当前任务');
    }

    this.isRunning = true;
    this.abortController = new AbortController();
    const results = [];

    // 解析站点模块列表
    const sites = siteIds
      .map(id => siteRegistry.get(id))
      .filter(m => m && m.enabled);

    if (sites.length === 0) {
      this.isRunning = false;
      throw new Error('没有可用的站点模块，请在"站点"页面启用至少一个站点');
    }

    try {
      for (let i = 0; i < sites.length; i++) {
        // 检查是否被取消
        if (this.abortController.signal.aborted) {
          onProgress({
            type: 'aborted',
            message: '用户取消了搜索',
            current: i,
            total: sites.length
          });
          break;
        }

        const site = sites[i];

        // 报告站点开始
        onProgress({
          type: 'site_start',
          siteId: site.id,
          siteName: site.name,
          siteIcon: site.icon,
          progress: Math.round((i / sites.length) * 100),
          current: i + 1,
          total: sites.length
        });

        try {
          const result = await this.searchSingleSite(site, keyword);
          results.push(result);

          // 报告站点完成
          onProgress({
            type: 'site_complete',
            siteId: site.id,
            siteName: site.name,
            siteIcon: site.icon,
            result,
            progress: Math.round(((i + 1) / sites.length) * 100),
            current: i + 1,
            total: sites.length
          });
        } catch (error) {
          console.error(`[SiteSeeker] ${site.name} 搜索失败:`, error);
          const errorResult = site.formatError(error);
          results.push(errorResult);

          // 报告站点错误
          onProgress({
            type: 'site_error',
            siteId: site.id,
            siteName: site.name,
            siteIcon: site.icon,
            error: error.message || String(error),
            progress: Math.round(((i + 1) / sites.length) * 100),
            current: i + 1,
            total: sites.length
          });
        }

        // 站点间延迟，避免请求过快被反爬
        if (i < sites.length - 1 && !this.abortController.signal.aborted) {
          await this.delay(1000);
        }
      }

      // 任务完成
      onProgress({
        type: 'complete',
        results,
        totalSites: sites.length,
        successCount: results.filter(r => r.success).length,
        errorCount: results.filter(r => !r.success).length
      });

      return results;
    } finally {
      this.isRunning = false;
      this.abortController = null;
      this.currentTabId = null;
    }
  }

  /**
   * 搜索单个站点（支持分页自动抓取）
   * @param {BaseSiteModule} siteModule
   * @param {string} keyword
   */
  async searchSingleSite(siteModule, keyword) {
    const MAX_PAGES = 10; // 最多抓取页数限制

    // 抓取第一页
    const firstPage = await this.searchSinglePage(siteModule, keyword, siteModule.buildSearchUrl(keyword));
    const rawData = firstPage;

    if (!siteModule.validateResult(rawData)) {
      throw new Error('未能获取有效数据，页面结构可能已变化');
    }

    const allResults = [...(rawData.results || [])];
    let pagination = rawData.pagination;

    // 如果存在分页且有多页，继续抓取后续页
    if (pagination && pagination.totalPages > 1) {
      const startPage = Math.max(2, pagination.currentPage + 1);
      const endPage = Math.min(pagination.totalPages, startPage + MAX_PAGES - 2);

      for (let pageNum = startPage; pageNum <= endPage; pageNum++) {
        if (this.abortController?.signal.aborted) break;

        const pageUrl = siteModule.buildPageUrl(keyword, pageNum);
        if (!pageUrl) continue;

        try {
          await this.delay(1500); // 页间延迟，避免反爬
          const pageData = await this.searchSinglePage(siteModule, keyword, pageUrl);
          if (siteModule.validateResult(pageData) && Array.isArray(pageData.results)) {
            allResults.push(...pageData.results);
          }
        } catch (err) {
          console.warn(`[SiteSeeker] ${siteModule.name} 第${pageNum}页抓取失败:`, err.message);
          // 单页失败不影响整体结果
        }
      }
    }

    return siteModule.formatResult({
      ...rawData,
      resultCount: allResults.length,
      results: allResults,
      pagination: pagination || null
    });
  }

  /**
   * 抓取单页结果（内部辅助方法）
   * @param {BaseSiteModule} siteModule
   * @param {string} keyword
   * @param {string} url
   */
  async searchSinglePage(siteModule, keyword, url) {
    const tab = await chrome.tabs.create({
      url,
      active: false
    });

    this.currentTabId = tab.id;

    try {
      await this.waitForTabLoad(tab.id);

      const [injectionResult] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: siteModule.extractor,
        args: [keyword],
        world: 'ISOLATED'
      });

      return injectionResult?.result;
    } catch (error) {
      throw new Error(
        error.message?.includes('加载') ? `页面加载失败: ${error.message}` : `脚本执行失败: ${error.message}`
      );
    } finally {
      this.safeRemoveTab(tab.id);
      this.currentTabId = null;
    }
  }

  /**
   * 等待标签页加载完成
   * @param {number} tabId 
   * @param {number} timeout - 超时时间（毫秒）
   */
  waitForTabLoad(tabId, timeout = 30000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        chrome.tabs.onUpdated.removeListener(listener);
        reject(new Error(`页面加载超时 (${timeout}ms)`));
      }, timeout);

      const listener = (updatedTabId, info) => {
        if (updatedTabId !== tabId) return;

        if (info.status === 'complete') {
          clearTimeout(timer);
          chrome.tabs.onUpdated.removeListener(listener);
          // 额外等待，确保 SPA 渲染完成
          setTimeout(resolve, 2000);
        }
      };

      chrome.tabs.onUpdated.addListener(listener);
    });
  }

  /**
   * 安全关闭标签页（忽略错误）
   * @param {number} tabId 
   */
  safeRemoveTab(tabId) {
    if (!tabId) return;
    try {
      chrome.tabs.remove(tabId).catch(() => {});
    } catch {}
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 停止当前任务
   */
  stop() {
    if (this.abortController) {
      this.abortController.abort();
    }
    if (this.currentTabId) {
      this.safeRemoveTab(this.currentTabId);
    }
  }
}

// 全局任务管理器实例
const taskManager = new TaskManager();

// ==================== 消息处理中心 ====================

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('[SiteSeeker] Message received:', request.action);

  switch (request.action) {
    // ========== 搜索相关 ==========
    case 'startSearch': {
      const { keyword, siteIds } = request;

      taskManager.startSearch(keyword, siteIds, (progress) => {
        broadcastToSidePanel(progress);
      }).then(results => {
        sendResponse({ success: true, results });
      }).catch(error => {
        sendResponse({ success: false, error: error.message });
      });

      return true; // 保持消息通道开放（异步响应）
    }

    case 'stopSearch': {
      taskManager.stop();
      sendResponse({ success: true });
      break;
    }

    // ========== 站点配置相关 ==========
    case 'getSiteList': {
      const sites = siteRegistry.getAll().map(m => ({
        id: m.id,
        name: m.name,
        icon: m.icon,
        enabled: m.enabled,
        baseUrl: m.baseUrl
      }));
      sendResponse({ success: true, sites });
      break;
    }

    case 'updateSiteConfig': {
      const { id, config } = request;
      siteRegistry.updateConfig(id, config);
      sendResponse({ success: true });
      break;
    }

    // ========== 选中文本相关（保留原有功能）==========
    case 'getSelection': {
      if (sender.tab) {
        chrome.tabs.sendMessage(sender.tab.id, {
          action: 'getSelection'
        }, (response) => {
          sendResponse(response);
        });
        return true;
      }
      sendResponse({ success: false, error: 'No active tab' });
      break;
    }

    default:
      console.log('[SiteSeeker] Unknown action:', request.action);
      sendResponse({ success: false, error: 'Unknown action' });
  }
});

/**
 * 广播进度消息到侧边栏
 * @param {Object} message 
 */
function broadcastToSidePanel(message) {
  try {
    chrome.runtime.sendMessage({
      action: 'searchProgress',
      ...message
    }).catch(() => {
      // 没有接收者时会报错，忽略
    });
  } catch (e) {
    // 忽略广播错误
  }
}

// ==================== 右键菜单 ====================

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'open-sidebar',
    title: '打开 SiteSeeker 侧边栏',
    contexts: ['page', 'selection']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'open-sidebar') {
    chrome.sidePanel.open({ windowId: tab.windowId });
  }
});

// 图标点击打开侧边栏
chrome.action?.onClicked?.addListener((tab) => {
  chrome.sidePanel.open({ windowId: tab.windowId });
});
