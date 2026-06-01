import { BaseSiteModule } from './base.js';

/**
 * 学科网 (zxxk.com) 搜索模块
 *
 * 站点说明：
 * - 中小学优质教育资源共享平台
 * - 提供试题、试卷、课件、教案等教学资源
 *
 * 搜索 URL:
 *   - 通用: https://search.zxxk.com/?keyword={keyword}
 *   - 文档: https://search.zxxk.com/doc/?kw={keyword}
 *
 * 结果结构（.material-pannel）:
 *   - 精品标签: .boutique-tag.file-label -> "精品"
 *   - 文件类型: .type svg -> rar/doc 等
 *   - 页数: .page -> "- 21页 -"
 *   - 标题: .mid-tit a.title -> 资源名称（带高亮 font.high-light）
 *   - 属性标签: .attribute.attribute-spot span -> 学期/年级/地区/类型等
 *   - 发布时间: .feature .item em -> "2025年12月4日 发布"
 *   - 下载量: .feature .item .key + em -> "0"
 *   - 资源详情链接: .mid-tit a.title[href]
 */
export class ZxxkModule extends BaseSiteModule {
  constructor() {
    super({
      id: 'zxxk',
      name: '学科网',
      icon: '📚',
      baseUrl: 'https://www.zxxk.com',
      searchUrlTemplate: (kw) => `https://search.zxxk.com/doc/?kw=${encodeURIComponent(kw)}`,
      extractor: zxxkExtractor
    });
  }

  /**
   * 学科网分页 URL 格式：
   *   第1页: /doc/?kw=xxx
   *   第N页: /doc/page-{n}.html?kw=xxx
   */
  buildPageUrl(keyword, page) {
    if (page <= 1) return this.buildSearchUrl(keyword);
    return `https://search.zxxk.com/doc/page-${page}.html?kw=${encodeURIComponent(keyword)}`;
  }
}

/**
 * 学科网搜索结果提取函数
 * ⚠️ 纯函数 - 会被序列化注入到页面中执行
 */
function zxxkExtractor(keyword) {
  const results = [];

  // 主选择器：新版文档搜索结果 .material-pannel
  let items = document.querySelectorAll('.material-pannel');

  // 兼容旧版及其他布局
  if (items.length === 0) {
    const fallbackSelectors = [
      '.list-item',
      '.result-item',
      '.res-list > li',
      '.search-result-item',
      '[class*="list"] > li',
      '.content-list > div',
      '.resource-item'
    ];
    for (const selector of fallbackSelectors) {
      items = document.querySelectorAll(selector);
      if (items.length >= 3) break;
    }
  }

  items.forEach((item) => {
    if (results.length >= 10) return;

    // ===== 新版 .material-pannel 结构 =====
    const isNewStyle = item.classList.contains('material-pannel');

    let title = '';
    let url = '';
    let tag = '';
    let fileType = '';
    let pages = '';
    let downloads = '';
    let publishTime = '';
    let attributes = [];
    let isVip = false;

    if (isNewStyle) {
      // 左侧面板
      const leftPanel = item.querySelector('.pannel-left');
      if (leftPanel) {
        // 精品/免费等标签
        const tagEl = leftPanel.querySelector('.boutique-tag, .file-label, .free-tag');
        tag = tagEl ? tagEl.textContent.trim() : '';
        isVip = tag === '精品' || leftPanel.querySelector('.boutique-tag') !== null;

        // 文件类型（从 svg use xlink:href 中提取，如 #icon-rar-3-b）
        const typeUseEl = leftPanel.querySelector('.type svg use');
        if (typeUseEl) {
          const href = typeUseEl.getAttribute('xlink:href') || typeUseEl.getAttribute('href') || '';
          const m = href.match(/icon-([a-z0-9-]+)/i);
          fileType = m ? m[1] : '';
        }

        // 页数：.page -> "- 21页 -"
        const pageEl = leftPanel.querySelector('.page');
        if (pageEl) {
          const pageMatch = pageEl.textContent.match(/(\d+)\s*页/);
          pages = pageMatch ? pageMatch[1] : '';
        }

        // 中间内容区
        const midEl = leftPanel.querySelector('.list-mid');
        if (midEl) {
          // 标题
          const titleEl = midEl.querySelector('.mid-tit a.title');
          if (titleEl) {
            title = titleEl.textContent.trim();
            const href = titleEl.getAttribute('href');
            url = href && href.startsWith('http') ? href : `https://www.zxxk.com${href}`;
          }

          // 属性标签列表：.attribute.attribute-spot span
          const attrEls = midEl.querySelectorAll('.attribute.attribute-spot span');
          attributes = Array.from(attrEls)
            .map(el => el.textContent.trim())
            .filter(t => t);

          // 发布时间 & 下载量
          const featureEls = midEl.querySelectorAll('.feature .item');
          featureEls.forEach(feat => {
            const text = feat.textContent.trim();
            // 发布时间：匹配 "2025年12月4日 发布"
            const timeMatch = text.match(/(\d{4}年\d{1,2}月\d{1,2}日)\s*发布/);
            if (timeMatch) publishTime = timeMatch[1];

            // 下载量
            if (text.includes('下载量')) {
              const em = feat.querySelector('em');
              downloads = em ? em.textContent.trim() : '';
            }
          });
        }
      }
    } else {
      // ===== 兼容旧版结构 =====
      const titleEl = item.querySelector('h3, .title, a[title], .name, dt a');
      const linkEl = item.querySelector('a[href*="/"]');
      const tagEl = item.querySelector('.tag, .label, .icon-jing, .type, em');

      title = titleEl ? titleEl.textContent.trim() : '';
      if (linkEl) {
        const href = linkEl.getAttribute('href');
        url = href && href.startsWith('http') ? href : `https://www.zxxk.com${href}`;
      }
      tag = tagEl ? tagEl.textContent.trim() : '';
      isVip = item.textContent.includes('精品') || item.querySelector('.icon-jing, .vip, .jingpin') !== null;

      const pageMatch = item.textContent.match(/(\d+)\s*页/);
      pages = pageMatch ? pageMatch[1] : '';

      const dlMatch = item.textContent.match(/下载量[:：]\s*(\d+)/);
      downloads = dlMatch ? dlMatch[1] : '';

      const timeMatch = item.textContent.match(/(\d{4}[年\-/]\d{1,2}[月\-/]\d{1,2}[日]?)\s*发布/);
      publishTime = timeMatch ? timeMatch[1] : '';
    }

    // 只保留有标题的结果
    if (title) {
      results.push({
        title,
        url,
        tag,
        fileType,
        pages,
        downloads,
        publishTime,
        attributes,
        isVip
      });
    }
  });

  // 获取总结果数
  let stats = '';
  const statsEl = document.querySelector('.result-count, .total, .num, .search-total');
  if (statsEl) {
    stats = statsEl.textContent.trim();
  } else {
    const totalMatch = document.body.textContent.match(/共\s*([\d,]+)\s*(个结果|条|条记录)/);
    if (totalMatch) {
      stats = `共 ${totalMatch[1]} 个结果`;
    }
  }

  // 提取分页信息
  const pagination = extractPagination();

  return {
    title: document.title,
    url: window.location.href,
    keyword,
    stats,
    resultCount: results.length,
    results,
    pagination,
    timestamp: Date.now()
  };
}

/**
 * 提取分页信息（纯函数，在页面上下文中执行）
 */
function extractPagination() {
  const pagerEl = document.querySelector('.pagination');
  if (!pagerEl) return null;

  // 当前页：.active.number 中的文本
  const activeEl = pagerEl.querySelector('.active.number a');
  const currentPage = activeEl ? parseInt(activeEl.textContent.trim(), 10) || 1 : 1;

  // 总页数：优先从 input[max] 获取
  const jumpInput = pagerEl.querySelector('.jump-to input[type="number"]');
  let totalPages = 1;
  if (jumpInput) {
    const maxPage = parseInt(jumpInput.getAttribute('max'), 10);
    if (!isNaN(maxPage) && maxPage > 0) totalPages = maxPage;
  }

  // 备用：从最后一页链接提取
  if (totalPages === 1) {
    const pageLinks = pagerEl.querySelectorAll('.pager .number a');
    pageLinks.forEach(a => {
      const text = a.textContent.trim();
      const num = parseInt(text, 10);
      if (!isNaN(num) && num > totalPages) totalPages = num;
    });
  }

  // 收集所有页码链接
  const pageUrls = [];
  const pageLinks = pagerEl.querySelectorAll('.pager .number a');
  pageLinks.forEach(a => {
    const text = a.textContent.trim();
    const num = parseInt(text, 10);
    if (!isNaN(num) && num > 0) {
      const href = a.getAttribute('href');
      pageUrls.push({
        page: num,
        url: href && href.startsWith('http') ? href : `https://search.zxxk.com${href}`
      });
    }
  });

  // 去重并按页码排序
  const uniqueUrls = [];
  const seen = new Set();
  pageUrls.forEach(p => {
    if (!seen.has(p.page)) {
      seen.add(p.page);
      uniqueUrls.push(p);
    }
  });
  uniqueUrls.sort((a, b) => a.page - b.page);

  return {
    currentPage,
    totalPages,
    hasNext: currentPage < totalPages,
    pageUrls: uniqueUrls
  };
}
