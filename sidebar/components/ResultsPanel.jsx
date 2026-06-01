import React, { useState } from 'react';

/**
 * 搜索结果展示面板
 * 
 * 功能：
 * - 按站点分组展示搜索结果
 * - 每个结果卡片可展开/收起
 * - 点击结果项在新标签页打开链接
 * - 显示成功/失败状态
 */
export function ResultsPanel({ results, isSearching }) {
  const [expandedSites, setExpandedSites] = useState(new Set());

  const toggleExpand = (siteId) => {
    setExpandedSites(prev => {
      const next = new Set(prev);
      if (next.has(siteId)) {
        next.delete(siteId);
      } else {
        next.add(siteId);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedSites(new Set(results.filter(r => r.success).map(r => r.siteId)));
  };

  const collapseAll = () => {
    setExpandedSites(new Set());
  };

  // 排序：成功的在前，然后按 siteId 字母序
  const sortedResults = [...results].sort((a, b) => {
    if (a.success !== b.success) return b.success ? 1 : -1;
    return a.siteId.localeCompare(b.siteId);
  });

  return (
    <div className="p-4 space-y-4">
      {/* 头部 */}
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold">
          搜索结果
          {results.length > 0 && (
            <span className="ml-2 text-sm font-normal text-base-content/50">
              ({results.filter(r => r.success).length}/{results.length} 成功)
            </span>
          )}
        </h2>
        {results.length > 0 && (
          <div className="join">
            <button onClick={expandAll} className="btn btn-xs join-item">展开</button>
            <button onClick={collapseAll} className="btn btn-xs join-item">收起</button>
          </div>
        )}
      </div>

      {/* 空状态 */}
      {isSearching && results.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-base-content/40">
          <span className="loading loading-spinner loading-lg mb-4"></span>
          <p className="text-sm">正在搜索中，请稍候...</p>
        </div>
      )}

      {!isSearching && results.length === 0 && (
        <div className="flex flex-col items-center justify-center py-16 text-base-content/40">
          <p className="text-4xl mb-3">📭</p>
          <p className="text-sm font-medium">暂无搜索结果</p>
          <p className="text-xs mt-1">在搜索页面输入关键词开始搜索</p>
        </div>
      )}

      {/* 结果卡片列表 */}
      <div className="space-y-3">
        {sortedResults.map(result => (
          <ResultCard
            key={result.siteId}
            result={result}
            isExpanded={expandedSites.has(result.siteId)}
            onToggle={() => toggleExpand(result.siteId)}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * 单个站点的结果卡片
 */
function ResultCard({ result, isExpanded, onToggle }) {
  const { siteName, siteIcon, success, error, results: items = [], resultCount = 0 } = result;

  return (
    <div className={`card bg-base-200 border ${success ? 'border-base-300' : 'border-error/30'}`}>
      {/* 卡片头部 - 可点击展开 */}
      <div
        className="card-body p-3 cursor-pointer select-none"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3">
          <span className="text-2xl">{siteIcon}</span>
          <div className="flex-1 min-w-0">
            <div className="font-semibold flex items-center gap-2 text-sm">
              {siteName}
              {success ? (
                <span className="badge badge-success badge-xs">成功</span>
              ) : (
                <span className="badge badge-error badge-xs">失败</span>
              )}
            </div>
            <div className="text-xs text-base-content/50 mt-0.5">
              {success
                ? `找到 ${resultCount} 条结果`
                : `错误: ${error || '未知错误'}`
              }
            </div>
          </div>
          <span className="text-sm text-base-content/30">{isExpanded ? '▼' : '▶'}</span>
        </div>
      </div>

      {/* 展开的详情 */}
      {isExpanded && success && items && items.length > 0 && (
        <div className="px-3 pb-3">
          <div className="divider my-1"></div>
          <div className="space-y-1.5 max-h-72 overflow-auto">
            {items.map((item, index) => (
              <ResultItem key={`${result.siteId}-${index}`} item={item} index={index} />
            ))}
          </div>
        </div>
      )}

      {/* 展开但无结果 */}
      {isExpanded && success && (!items || items.length === 0) && (
        <div className="px-3 pb-3">
          <div className="divider my-1"></div>
          <div className="text-sm text-base-content/50 text-center py-2">
            未找到相关结果
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 单条结果项
 */
function ResultItem({ item, index }) {
  const [showFull, setShowFull] = useState(false);

  const handleClick = () => {
    if (item.url) {
      chrome.tabs.create({ url: item.url, active: false });
    }
  };

  const snippet = item.snippet || item.description || '';
  const shouldTruncate = snippet.length > 120;
  const displaySnippet = showFull ? snippet : snippet.slice(0, 120);

  return (
    <div
      className="p-2.5 rounded-lg bg-base-100 hover:bg-base-300 cursor-pointer transition-colors"
      onClick={handleClick}
    >
      <div className="flex items-start gap-2">
        <span className="text-xs text-base-content/30 mt-0.5 min-w-[1.25rem] text-right">{index + 1}.</span>
        <div className="flex-1 min-w-0">
          {/* 标题 */}
          <div
            className="font-medium text-sm text-primary truncate"
            title={item.title}
          >
            {item.title || '无标题'}
          </div>

          {/* URL */}
          {item.url && (
            <div className="text-xs text-base-content/40 truncate mt-0.5" title={item.url}>
              {item.url}
            </div>
          )}

          {/* 摘要 */}
          {snippet && (
            <div className="text-xs text-base-content/60 mt-1.5 leading-relaxed">
              {displaySnippet}
              {shouldTruncate && !showFull && '...'}
              {shouldTruncate && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowFull(!showFull);
                  }}
                  className="text-primary ml-1 hover:underline"
                >
                  {showFull ? '收起' : '更多'}
                </button>
              )}
            </div>
          )}

          {/* 元信息（语言、Stars 等） */}
          {(item.language || item.stars || item.forks) && (
            <div className="flex flex-wrap gap-3 mt-2 text-xs text-base-content/40">
              {item.language && (
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-primary"></span>
                  {item.language}
                </span>
              )}
              {item.stars && <span>⭐ {item.stars}</span>}
              {item.forks && <span>🍴 {item.forks}</span>}
              {item.updated && <span>🕐 {item.updated}</span>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
