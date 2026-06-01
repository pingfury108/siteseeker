/**
 * 站点模块基类
 * 所有站点模块必须继承此类并实现相关方法
 * 
 * 设计原则：
 * 1. 每个站点是独立的模块，包含自己的搜索URL构建和数据提取逻辑
 * 2. extractor 函数必须是纯函数，只能使用原生 DOM API 和传入的参数
 * 3. 通过 chrome.scripting.executeScript 将 extractor 注入到目标页面执行
 */
export class BaseSiteModule {
  constructor(config = {}) {
    // 站点唯一标识（必需）
    this.id = config.id || 'unknown';
    // 站点显示名称
    this.name = config.name || '未知站点';
    // 站点图标/emoji
    this.icon = config.icon || '🌐';
    // 站点基础 URL
    this.baseUrl = config.baseUrl || '';
    // 是否启用
    this.enabled = config.enabled !== false;
    // 搜索 URL 模板：字符串（含 {keyword} 占位）或函数
    this.searchUrlTemplate = config.searchUrlTemplate || '';
    // 数据提取函数 - 在目标页面上下文中执行
    this.extractor = config.extractor || this.defaultExtractor;
  }

  /**
   * 构建搜索 URL
   * @param {string} keyword - 搜索关键词
   * @returns {string} 完整的搜索 URL
   */
  buildSearchUrl(keyword) {
    if (typeof this.searchUrlTemplate === 'function') {
      return this.searchUrlTemplate(keyword);
    }
    return this.searchUrlTemplate.replace('{keyword}', encodeURIComponent(keyword));
  }

  /**
   * 构建分页 URL（可选覆写）
   * @param {string} keyword - 搜索关键词
   * @param {number} page - 页码（从1开始）
   * @returns {string|null} 分页URL，不支持则返回 null
   */
  buildPageUrl(keyword, page) {
    if (page <= 1) return this.buildSearchUrl(keyword);
    // 默认尝试常见的分页参数拼接
    const base = this.buildSearchUrl(keyword);
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}page=${page}`;
  }

  /**
   * 默认提取脚本 - 提取页面基本数据
   * ⚠️ 此函数会被序列化到页面上下文中执行，不能引用外部变量！
   * 只能使用：keyword(参数)、document、window、Array、Date 等全局对象
   */
  defaultExtractor(keyword) {
    const title = document.title;
    const links = Array.from(document.querySelectorAll('a'))
      .map(a => ({
        text: a.textContent.trim(),
        href: a.href
      }))
      .filter(l => l.text && l.href && !l.href.startsWith('javascript:'));

    return {
      title,
      url: window.location.href,
      keyword,
      resultCount: links.length,
      results: links.slice(0, 20),
      timestamp: Date.now()
    };
  }

  /**
   * 格式化原始数据为统一结构
   * @param {Object} rawData - extractor 返回的原始数据
   * @returns {Object} 格式化后的数据
   */
  formatResult(rawData) {
    return {
      siteId: this.id,
      siteName: this.name,
      siteIcon: this.icon,
      success: true,
      ...rawData
    };
  }

  /**
   * 格式化错误结果
   * @param {Error|string} error 
   */
  formatError(error) {
    return {
      siteId: this.id,
      siteName: this.name,
      siteIcon: this.icon,
      success: false,
      error: error.message || String(error),
      timestamp: Date.now()
    };
  }

  /**
   * 验证结果是否有效
   * @param {Object} rawData 
   * @returns {boolean}
   */
  validateResult(rawData) {
    return rawData !== null && rawData !== undefined;
  }
}
