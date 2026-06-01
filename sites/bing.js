import { BaseSiteModule } from './base.js';

/**
 * Bing 搜索模块
 */
export class BingModule extends BaseSiteModule {
  constructor() {
    super({
      id: 'bing',
      name: 'Bing',
      icon: '🔎',
      baseUrl: 'https://www.bing.com',
      searchUrlTemplate: (kw) => `https://www.bing.com/search?q=${encodeURIComponent(kw)}`,
      extractor: bingExtractor
    });
  }
}

/**
 * Bing 搜索结果提取函数
 * ⚠️ 纯函数 - 会被序列化注入到页面中执行
 */
function bingExtractor(keyword) {
  const results = [];

  // 策略1: 标准搜索结果条目 .b_algo
  const items = document.querySelectorAll('.b_algo');

  items.forEach((item) => {
    if (results.length >= 10) return;

    const titleEl = item.querySelector('h2');
    const linkEl = item.querySelector('h2 a') || item.querySelector('a');
    const snippetEl = item.querySelector('.b_caption p, p') || item.nextElementSibling?.querySelector('p');

    if (titleEl && linkEl) {
      const href = linkEl.href;
      if (href && !href.startsWith('javascript:')) {
        results.push({
          title: titleEl.textContent.trim(),
          url: href,
          snippet: snippetEl ? snippetEl.textContent.trim().substring(0, 300) : ''
        });
      }
    }
  });

  // 策略2: 备用选择器（Bing 不同版本页面结构）
  if (results.length < 3) {
    document.querySelectorAll('[data-tag]').forEach((item) => {
      if (results.length >= 10) return;
      const link = item.querySelector('a');
      const text = item.querySelector('a, .b_title');
      if (link && text && link.href) {
        results.push({
          title: text.textContent.trim(),
          url: link.href,
          snippet: ''
        });
      }
    });
  }

  return {
    title: document.title,
    url: window.location.href,
    keyword,
    resultCount: results.length,
    results,
    timestamp: Date.now()
  };
}
