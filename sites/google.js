import { BaseSiteModule } from './base.js';

/**
 * Google 搜索模块
 * 
 * 提取逻辑说明：
 * Google 搜索结果页 DOM 结构复杂且经常变化，因此使用多种选择器进行兼容。
 * extractor 函数在页面 isolated world 中执行，只能访问 DOM。
 */
export class GoogleModule extends BaseSiteModule {
  constructor() {
    super({
      id: 'google',
      name: 'Google',
      icon: '🔍',
      baseUrl: 'https://www.google.com',
      searchUrlTemplate: (kw) => `https://www.google.com/search?q=${encodeURIComponent(kw)}`,
      extractor: googleExtractor
    });
  }
}

/**
 * Google 搜索结果提取函数
 * ⚠️ 纯函数 - 会被序列化注入到页面中执行
 * 只能使用原生 DOM API
 */
function googleExtractor(keyword) {
  const results = [];

  // 策略1: 标准搜索结果条目选择器
  const selectors = [
    '#search .g',
    '#rso .g',
    '#rso > div > div',
    '#search [data-ved]'
  ];

  let resultElements = [];
  for (const selector of selectors) {
    resultElements = document.querySelectorAll(selector);
    if (resultElements.length >= 3) break;
  }

  resultElements.forEach((item) => {
    if (results.length >= 10) return;

    const titleEl = item.querySelector('h3');
    // 链接可能在 h3 内部或紧邻 h3
    const linkEl = item.querySelector('h3 a') || item.querySelector('a[href^="http"]');
    const snippetEl = item.querySelector('.VwiC3b, .s, .st, [data-sncf="1"]');

    if (titleEl && linkEl) {
      const href = linkEl.href;
      // 过滤掉 Google 内部链接
      if (href && !href.includes('google.com/search') && !href.startsWith('javascript:')) {
        results.push({
          title: titleEl.textContent.trim(),
          url: href,
          snippet: snippetEl ? snippetEl.textContent.trim().substring(0, 300) : ''
        });
      }
    }
  });

  // 策略2: 如果上面的选择器没找到足够结果，尝试直接提取所有含 h3 的链接
  if (results.length < 3) {
    document.querySelectorAll('a').forEach((link) => {
      if (results.length >= 10) return;
      const h3 = link.querySelector('h3');
      if (h3) {
        const href = link.href;
        if (href && !href.includes('google.com') && !href.startsWith('javascript:')) {
          results.push({
            title: h3.textContent.trim(),
            url: href,
            snippet: ''
          });
        }
      }
    });
  }

  // 获取搜索结果统计
  const statsEl = document.querySelector('#result-stats');
  const stats = statsEl ? statsEl.textContent.trim() : '';

  return {
    title: document.title,
    url: window.location.href,
    keyword,
    stats,
    resultCount: results.length,
    results,
    timestamp: Date.now()
  };
}
