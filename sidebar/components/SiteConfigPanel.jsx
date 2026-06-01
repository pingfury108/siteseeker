import React from 'react';

/**
 * 站点配置面板 - 简洁版本
 * 仅显示支持的站点列表，可启用/禁用
 */
export function SiteConfigPanel({ sites, onSitesChange }) {
  const handleToggleEnabled = async (siteId) => {
    const site = sites.find(s => s.id === siteId);
    if (!site) return;

    const newEnabled = !site.enabled;

    onSitesChange(prev => prev.map(s =>
      s.id === siteId ? { ...s, enabled: newEnabled } : s
    ));

    try {
      await chrome.runtime.sendMessage({
        action: 'updateSiteConfig',
        id: siteId,
        config: { enabled: newEnabled }
      });
    } catch (error) {
      console.error('更新站点配置失败:', error);
    }
  };

  const enabledCount = sites.filter(s => s.enabled).length;

  return (
    <div className="p-3 space-y-3">
      {/* 头部 */}
      <div className="flex items-center justify-between px-1">
        <span className="text-sm font-medium text-base-content/70">
          已启用 {enabledCount}/{sites.length}
        </span>
      </div>

      {/* 站点列表 - 紧凑样式 */}
      <div className="space-y-1">
        {sites.map(site => (
          <div
            key={site.id}
            className={`flex items-center gap-2 px-2 py-1.5 rounded-md transition-colors ${
              site.enabled ? 'bg-base-200/50' : 'opacity-40'
            }`}
          >
            <span className="text-base">{site.icon}</span>
            <span className="text-sm flex-1 truncate">{site.name}</span>
            <input
              type="checkbox"
              checked={site.enabled}
              onChange={() => handleToggleEnabled(site.id)}
              className="toggle toggle-primary toggle-xs"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
