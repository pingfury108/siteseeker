/**
 * 站点注册中心
 * 
 * 职责：
 * 1. 管理所有站点模块的注册和查询
 * 2. 提供统一的站点列表接口
 * 3. 支持运行时启用/禁用站点
 * 
 * 添加新站点的步骤：
 * 1. 在 sites/ 目录下创建新模块文件（如 example.js）
 * 2. 继承 BaseSiteModule，实现 extractor 函数
 * 3. 在本文件中 import 并注册
 */

// import { GoogleModule } from './google.js';
import { BingModule } from './bing.js';
import { ZxxkModule } from './zxxk.js';
// import { GitHubModule } from './github.js';

class SiteRegistry {
  constructor() {
    /** @type {Map<string, BaseSiteModule>} */
    this.modules = new Map();
  }

  /**
   * 注册站点模块
   * @param {BaseSiteModule} module 
   */
  register(module) {
    this.modules.set(module.id, module);
  }

  /**
   * 获取指定站点模块
   * @param {string} id 
   * @returns {BaseSiteModule|undefined}
   */
  get(id) {
    return this.modules.get(id);
  }

  /**
   * 获取所有站点模块
   * @returns {BaseSiteModule[]}
   */
  getAll() {
    return Array.from(this.modules.values());
  }

  /**
   * 获取所有启用的站点模块
   * @returns {BaseSiteModule[]}
   */
  getEnabled() {
    return this.getAll().filter(m => m.enabled);
  }

  /**
   * 获取所有站点 ID
   * @returns {string[]}
   */
  getIds() {
    return Array.from(this.modules.keys());
  }

  /**
   * 更新站点配置
   * @param {string} id 
   * @param {Object} config 
   */
  updateConfig(id, config) {
    const module = this.modules.get(id);
    if (module) {
      Object.assign(module, config);
    }
  }
}

// 全局站点注册中心实例
export const siteRegistry = new SiteRegistry();

// ============ 注册所有内置站点 ============
// siteRegistry.register(new GoogleModule());
siteRegistry.register(new BingModule());
siteRegistry.register(new ZxxkModule());
// siteRegistry.register(new GitHubModule());

// 未来添加新站点只需在这里增加一行：
// siteRegistry.register(new XxxModule());
