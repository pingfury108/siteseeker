import { BaseSiteModule } from './base.js';

/**
 * GitHub 搜索模块 - 搜索仓库
 */
export class GitHubModule extends BaseSiteModule {
  constructor() {
    super({
      id: 'github',
      name: 'GitHub',
      icon: '🐙',
      baseUrl: 'https://github.com',
      searchUrlTemplate: (kw) => `https://github.com/search?q=${encodeURIComponent(kw)}&type=repositories`,
      extractor: githubExtractor
    });
  }
}

/**
 * GitHub 搜索结果提取函数
 * ⚠️ 纯函数 - 会被序列化注入到页面中执行
 */
function githubExtractor(keyword) {
  const results = [];

  // 策略1: 新 UI 的搜索结果列表
  const items = document.querySelectorAll('[data-testid="results-list"] > div');

  items.forEach((item) => {
    if (results.length >= 10) return;

    // 仓库名称链接
    const linkEl = item.querySelector('a[href^="/"]');
    // 描述
    const descEl = item.querySelector('p');
    // 编程语言
    const langEl = item.querySelector('[aria-label*="language"] span, [itemprop="programmingLanguage"]');
    // Stars
    const starsLink = item.querySelector('a[href*="/stargazers"]');
    // Forks
    const forksLink = item.querySelector('a[href*="/forks"]');
    // 更新时间
    const updatedEl = item.querySelector('relative-time, [title*="Updated"]');

    if (linkEl) {
      const href = linkEl.getAttribute('href');
      const fullUrl = href.startsWith('http') ? href : `https://github.com${href}`;

      results.push({
        title: linkEl.textContent.trim(),
        url: fullUrl,
        description: descEl ? descEl.textContent.trim().substring(0, 300) : '',
        language: langEl ? langEl.textContent.trim() : '',
        stars: starsLink ? starsLink.textContent.trim() : '',
        forks: forksLink ? forksLink.textContent.trim() : '',
        updated: updatedEl ? (updatedEl.getAttribute('datetime') || updatedEl.textContent.trim()) : ''
      });
    }
  });

  // 策略2: 旧版 UI / 不同页面结构
  if (results.length < 3) {
    document.querySelectorAll('.repo-list-item, .codesearch-results .repo-list li').forEach((item) => {
      if (results.length >= 10) return;

      const linkEl = item.querySelector('a.v-align-middle, h3 a, .f4 a');
      const descEl = item.querySelector('p.mb-1, .col-12 p');

      if (linkEl) {
        const href = linkEl.getAttribute('href');
        const fullUrl = href.startsWith('http') ? href : `https://github.com${href}`;

        results.push({
          title: linkEl.textContent.trim(),
          url: fullUrl,
          description: descEl ? descEl.textContent.trim().substring(0, 300) : '',
          language: '',
          stars: '',
          forks: '',
          updated: ''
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
