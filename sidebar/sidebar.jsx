/**
 * SiteSeeker 侧边栏主应用
 * 
 * 架构：
 * - App: 主容器，管理全局状态
 * - SearchPanel: 搜索控制（关键词、站点选择、开始/停止）
 * - ResultsPanel: 结果展示（按站点分组）
 * - SiteConfigPanel: 站点配置（启用/禁用、添加说明）
 * 
 * 状态管理：
 * - keyword: 搜索关键词
 * - isSearching: 是否正在搜索
 * - progress: 当前进度信息
 * - results: 搜索结果数组
 * - sites: 站点配置列表
 * - selectedSites: 当前选中的站点 ID
 * - logs: 执行日志
 */

import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { SearchPanel } from './components/SearchPanel.jsx';
import { ResultsPanel } from './components/ResultsPanel.jsx';
import { SiteConfigPanel } from './components/SiteConfigPanel.jsx';

// 标签页配置
const TABS = [
  { id: 'search', name: '搜索', icon: '🔍' },
  { id: 'results', name: '结果', icon: '📊' },
  { id: 'sites', name: '站点', icon: '🌐' }
];

function App() {
  // ========== 全局状态 ==========
  const [activeTab, setActiveTab] = useState('search');
  const [keyword, setKeyword] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [progress, setProgress] = useState(null);
  const [results, setResults] = useState([]);
  const [sites, setSites] = useState([]);
  const [selectedSites, setSelectedSites] = useState([]);
  const [logs, setLogs] = useState([]);

  // ========== 初始化：加载站点列表 ==========
  useEffect(() => {
    loadSites();
  }, []);

  const loadSites = async () => {
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getSiteList' });
      if (response.success) {
        setSites(response.sites);
        // 默认选中所有启用的站点
        setSelectedSites(response.sites.filter(s => s.enabled).map(s => s.id));
      }
    } catch (error) {
      console.error('[SiteSeeker] 加载站点列表失败:', error);
      addLog('error', '加载站点列表失败');
    }
  };

  // ========== 监听搜索进度消息 ==========
  useEffect(() => {
    const listener = (message) => {
      if (message.action === 'searchProgress') {
        handleProgress(message);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  const handleProgress = useCallback((data) => {
    setProgress(data);

    // 添加日志
    const logMessage = getProgressMessage(data);
    if (logMessage) {
      addLog(data.type, logMessage);
    }

    // 更新结果列表
    if (data.type === 'site_complete' && data.result) {
      setResults(prev => {
        const filtered = prev.filter(r => r.siteId !== data.result.siteId);
        return [...filtered, data.result];
      });
      // 自动切换到结果页（仅在第一个结果到来时）
      setActiveTab(prev => prev === 'search' ? 'results' : prev);
    } else if (data.type === 'site_error') {
      setResults(prev => {
        const errorResult = {
          siteId: data.siteId,
          siteName: data.siteName,
          siteIcon: data.siteIcon,
          success: false,
          error: data.error,
          timestamp: Date.now()
        };
        const filtered = prev.filter(r => r.siteId !== data.siteId);
        return [...filtered, errorResult];
      });
    }

    // 搜索结束
    if (data.type === 'complete' || data.type === 'aborted') {
      setIsSearching(false);
    }
  }, []);

  const getProgressMessage = (data) => {
    switch (data.type) {
      case 'site_start':
        return `开始搜索 ${data.siteName}...`;
      case 'site_complete':
        return `${data.siteName} 完成 ✓ (${data.result?.resultCount || 0} 条)`;
      case 'site_error':
        return `${data.siteName} 失败 ✗ ${data.error}`;
      case 'complete':
        return `✓ 全部完成！成功 ${data.successCount} 个，失败 ${data.errorCount} 个`;
      case 'aborted':
        return '⊘ 搜索已取消';
      default:
        return '';
    }
  };

  const addLog = (type, message) => {
    setLogs(prev => [...prev.slice(-99), {
      time: new Date().toLocaleTimeString(),
      type,
      message
    }]);
  };

  // ========== 搜索控制 ==========
  const handleStartSearch = async () => {
    if (!keyword.trim()) return;
    if (selectedSites.length === 0) return;

    setIsSearching(true);
    setResults([]);
    setLogs([]);

    try {
      const response = await chrome.runtime.sendMessage({
        action: 'startSearch',
        keyword: keyword.trim(),
        siteIds: selectedSites
      });

      if (!response.success) {
        throw new Error(response.error);
      }
    } catch (error) {
      console.error('[SiteSeeker] 搜索失败:', error);
      addLog('error', `搜索启动失败: ${error.message}`);
      setIsSearching(false);
    }
  };

  const handleStopSearch = async () => {
    try {
      await chrome.runtime.sendMessage({ action: 'stopSearch' });
    } catch (error) {
      console.error('[SiteSeeker] 停止搜索失败:', error);
    }
  };

  // ========== 站点选择控制 ==========
  const handleToggleSite = (siteId) => {
    setSelectedSites(prev =>
      prev.includes(siteId)
        ? prev.filter(id => id !== siteId)
        : [...prev, siteId]
    );
  };

  const handleSelectAll = () => {
    const enabledIds = sites.filter(s => s.enabled).map(s => s.id);
    setSelectedSites(enabledIds);
  };

  const handleDeselectAll = () => {
    setSelectedSites([]);
  };

  // ========== 渲染 ==========
  return (
    <div className="sidebar-container h-full flex flex-col bg-base-100 text-base-content min-w-[320px]">
      {/* ===== Tab 导航 ===== */}
      <div className="tabs tabs-boxed bg-base-200 p-2 gap-1 shrink-0">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`tab flex-1 text-sm ${activeTab === tab.id ? 'tab-active' : ''}`}
          >
            <span className="mr-1">{tab.icon}</span>
            {tab.name}
            {/* 结果页徽标：显示结果数量 */}
            {tab.id === 'results' && results.length > 0 && (
              <span className="badge badge-sm badge-primary ml-1">
                {results.filter(r => r.success).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ===== 内容区域 ===== */}
      <div className="flex-1 overflow-auto">
        {activeTab === 'search' && (
          <SearchPanel
            keyword={keyword}
            onKeywordChange={setKeyword}
            sites={sites}
            selectedSites={selectedSites}
            onToggleSite={handleToggleSite}
            onSelectAll={handleSelectAll}
            onDeselectAll={handleDeselectAll}
            isSearching={isSearching}
            progress={progress}
            logs={logs}
            onStart={handleStartSearch}
            onStop={handleStopSearch}
          />
        )}
        {activeTab === 'results' && (
          <ResultsPanel results={results} isSearching={isSearching} />
        )}
        {activeTab === 'sites' && (
          <SiteConfigPanel
            sites={sites}
            onSitesChange={setSites}
            onRefresh={loadSites}
          />
        )}
      </div>
    </div>
  );
}

// 渲染应用
const container = document.getElementById('root');
const root = createRoot(container);
root.render(<App />);
