import React, { useState } from 'react';

/**
 * 站点配置面板
 * 
 * 功能：
 * - 显示所有已注册的站点
 * - 启用/禁用站点
 * - 显示添加新站点的说明
 */
export function SiteConfigPanel({ sites, onSitesChange, onRefresh }) {
  const [updating, setUpdating] = useState(false);

  const handleToggleEnabled = async (siteId) => {
    const site = sites.find(s => s.id === siteId);
    if (!site) return;

    const newEnabled = !site.enabled;

    // 本地更新
    onSitesChange(prev => prev.map(s =>
      s.id === siteId ? { ...s, enabled: newEnabled } : s
    ));

    // 同步到后台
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
    <div className="p-4 space-y-4">
      {/* 头部 */}
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold">
          站点配置
          <span className="ml-2 text-sm font-normal text-base-content/50">
            ({enabledCount}/{sites.length} 已启用)
          </span>
        </h2>
        <button onClick={onRefresh} className="btn btn-sm btn-ghost">
          🔄 刷新
        </button>
      </div>

      {/* 说明 */}
      <div className="text-sm text-base-content/60 leading-relaxed">
        启用要搜索的站点。搜索时只会查询已启用的站点。
      </div>

      {/* 站点列表 */}
      <div className="space-y-2">
        {sites.map(site => (
          <div
            key={site.id}
            className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
              site.enabled
                ? 'border-base-300'
                : 'border-base-200 opacity-50'
            }`}
          >
            <span className="text-2xl">{site.icon}</span>
            <div className="flex-1 min-w-0">
              <div className="font-medium text-sm">{site.name}</div>
              <div className="text-xs text-base-content/40 truncate">{site.baseUrl}</div>
            </div>
            <input
              type="checkbox"
              checked={site.enabled}
              onChange={() => handleToggleEnabled(site.id)}
              className="toggle toggle-primary toggle-sm"
            />
          </div>
        ))}
      </div>

      {/* 添加站点说明 */}
      <div className="card bg-base-200 border border-base-300">
        <div className="card-body p-4">
          <h3 className="font-semibold text-sm mb-2">📖 如何添加新站点</h3>
          <p className="text-xs text-base-content/70 mb-3 leading-relaxed">
            SiteSeeker 采用模块化设计，每个站点是一个独立的模块文件。
            添加新站点只需以下步骤：
          </p>
          <ol className="text-xs text-base-content/70 list-decimal list-inside space-y-1.5 leading-relaxed">
            <li>
              在扩展源码的 <code className="bg-base-300 px-1 py-0.5 rounded">sites/</code> 目录下创建新文件
            </li>
            <li>
              继承 <code className="bg-base-300 px-1 py-0.5 rounded">BaseSiteModule</code>，实现
              <code className="bg-base-300 px-1 py-0.5 rounded">extractor</code> 提取函数
            </li>
            <li>
              在 <code className="bg-base-300 px-1 py-0.5 rounded">sites/index.js</code> 中注册新模块
            </li>
            <li>重新构建并加载扩展</li>
          </ol>

          <div className="divider my-2"></div>

          <h4 className="font-semibold text-xs mb-1.5">模块接口说明</h4>
          <div className="space-y-1.5 text-xs text-base-content/60">
            <div className="bg-base-300/50 rounded p-2 font-mono leading-relaxed">
              <div><span className="text-primary">id</span> - 站点唯一标识</div>
              <div><span className="text-primary">name</span> - 显示名称</div>
              <div><span className="text-primary">searchUrlTemplate</span> - 搜索 URL 模板</div>
              <div><span className="text-primary">extractor</span> - 数据提取函数（纯函数）</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
