/**
 * markdown-footnotes.js — 给 hexo-renderer-marked 挂载 GFM 脚注扩展
 * 支持 Obsidian 风格的脚注语法：[^1] 引用 + [^1]: 说明
 */
hexo.extend.filter.register('marked:extensions', function (extensions) {
  extensions.push(require('marked-footnote'));
});
