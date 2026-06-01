import React from 'react';

/**
 * 搜索控制面板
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
    <div className="p-3 space-y-3">
      {/* 关键词输入 */}
      <div className="join w-full">
        <input
          type="text"
          value={keyword}
          onChange={(e) => onKeywordChange(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && canStart && onStart()}
          placeholder="输入关键词..."
          className="input input-bordered join-item flex-1 input-sm"
          disabled={isSearching}
        />
        <button
          onClick={isSearching ? onStop : onStart}
          className={`btn join-item btn-sm ${isSearching ? 'btn-error' : 'btn-primary'}`}
          disabled={!isSearching && !canStart}
        >
          {isSearching ? '⏹' : '▶'}
        </button>
      </div>

      {/* 进度条 */}
      {isSearching && progress && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-base-content/60">
            <span className="truncate pr-2">
              {progress.siteName || '准备中...'}
            </span>
            <span className="font-mono whitespace-nowrap">
              {progress.current || 0}/{progress.total || 0}
            </span>
          </div>
          <progress
            className="progress progress-primary w-full progress-xs"
            value={progress.progress || 0}
            max="100"
          />
        </div>
      )}

      {/* 站点选择 */}
      <div className="space-y-1.5">
        <div className="flex justify-between items-center px-0.5">
          <span className="text-xs text-base-content/50">
            已选 {selectedSites.length}/{enabledSites.length}
          </span>
          <div className="join">
            <button onClick={onSelectAll} className="btn btn-xs join-item" disabled={isSearching}>全选</button>
            <button onClick={onDeselectAll} className="btn btn-xs join-item" disabled={isSearching}>取消</button>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          {enabledSites.map(site => (
            <label
              key={site.id}
              className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-sm transition-colors ${
                selectedSites.includes(site.id)
                  ? 'bg-primary/10 text-primary'
                  : 'bg-base-200/50 text-base-content/60 hover:bg-base-200'
              }`}
            >
              <input
                type="checkbox"
                checked={selectedSites.includes(site.id)}
                onChange={() => onToggleSite(site.id)}
                className="checkbox checkbox-primary checkbox-sm"
                disabled={isSearching}
              />
              <span className="text-base">{site.icon}</span>
              <span className="truncate">{site.name}</span>
            </label>
          ))}
        </div>
      </div>

      {/* 日志 */}
      {logs.length > 0 && (
        <div className="bg-base-200 rounded-md p-2 max-h-40 overflow-auto text-xs space-y-0.5">
          {logs.map((log, i) => (
            <div key={i} className="flex gap-1.5 leading-relaxed">
              <span className="text-base-content/30 whitespace-nowrap">[{log.time}]</span>
              <span
                className={
                  log.type === 'error' || log.type === 'site_error'
                    ? 'text-error'
                    : log.type === 'complete'
                      ? 'text-success'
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
      )}
    </div>
  );
}
