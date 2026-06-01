import React from 'react';

/**
 * 搜索控制面板
 * 
 * 功能：
 * - 关键词输入
 * - 站点选择（复选框列表）
 * - 开始/停止按钮
 * - 进度显示
 * - 执行日志
 */
export function SearchPanel({
  keyword,
  onKeywordChange,
  sites,
  selectedSites,
  onToggleSite,
  onSelectAll,
  onDeselectAll,
  isSearching,
  progress,
  logs,
  onStart,
  onStop
}) {
  const enabledSites = sites.filter(s => s.enabled);
  const canStart = keyword.trim().length > 0 && selectedSites.length > 0 && !isSearching;

  return (
    <div className="p-4 space-y-4">
      {/* ===== 关键词输入 ===== */}
      <div className="form-control">
        <label className="label pb-1">
          <span className="label-text font-semibold">搜索关键词</span>
        </label>
        <div className="join w-full">
          <input
            type="text"
            value={keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && canStart && onStart()}
            placeholder="输入要搜索的关键词..."
            className="input input-bordered join-item flex-1 text-sm"
            disabled={isSearching}
          />
          <button
            onClick={isSearching ? onStop : onStart}
            className={`btn join-item ${isSearching ? 'btn-error' : 'btn-primary'}`}
            disabled={!isSearching && !canStart}
          >
            {isSearching ? '⏹ 停止' : '▶ 开始'}
          </button>
        </div>
      </div>

      {/* ===== 进度显示 ===== */}
      {isSearching && progress && (
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-base-content/70 truncate pr-2">
              {progress.siteName
                ? `正在搜索: ${progress.siteName}`
                : '准备中...'}
            </span>
            <span className="font-mono text-base-content/50 whitespace-nowrap">
              {progress.current || 0} / {progress.total || 0}
            </span>
          </div>
          <progress
            className="progress progress-primary w-full"
            value={progress.progress || 0}
            max="100"
          />
        </div>
      )}

      {/* ===== 站点选择 ===== */}
      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <label className="label-text font-semibold">
            选择站点
            <span className="text-base-content/40 font-normal ml-1">
              ({selectedSites.length}/{enabledSites.length})
            </span>
          </label>
          <div className="join">
            <button onClick={onSelectAll} className="btn btn-xs join-item" disabled={isSearching}>
              全选
            </button>
            <button onClick={onDeselectAll} className="btn btn-xs join-item" disabled={isSearching}>
              取消
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          {enabledSites.map(site => (
            <label
              key={site.id}
              className={`flex items-center gap-3 p-2.5 rounded-lg cursor-pointer border transition-all ${
                selectedSites.includes(site.id)
                  ? 'border-primary/50 bg-primary/5'
                  : 'border-base-300 hover:border-base-content/20'
              }`}
            >
              <input
                type="checkbox"
                checked={selectedSites.includes(site.id)}
                onChange={() => onToggleSite(site.id)}
                className="checkbox checkbox-primary checkbox-sm"
                disabled={isSearching}
              />
              <span className="text-xl">{site.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm">{site.name}</div>
                <div className="text-xs text-base-content/40 truncate">{site.baseUrl}</div>
              </div>
            </label>
          ))}
        </div>

        {enabledSites.length === 0 && (
          <div className="text-center py-4 text-sm text-base-content/50">
            没有可用的站点，请在"站点"页面启用至少一个站点
          </div>
        )}
      </div>

      {/* ===== 执行日志 ===== */}
      {logs.length > 0 && (
        <div className="space-y-2">
          <label className="label-text font-semibold">执行日志</label>
          <div className="bg-base-200 rounded-lg p-2 max-h-48 overflow-auto text-xs space-y-1">
            {logs.map((log, i) => (
              <div key={i} className="flex gap-2 leading-relaxed">
                <span className="text-base-content/30 whitespace-nowrap">[{log.time}]</span>
                <span
                  className={
                    log.type === 'error' || log.type === 'site_error'
                      ? 'text-error'
                      : log.type === 'complete'
                        ? 'text-success font-medium'
                        : log.type === 'site_start'
                          ? 'text-info'
                          : ''
                  }
                >
                  {log.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
