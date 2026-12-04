'use strict'

/*
 * 摘要生成（纯函数，不依赖 hexo 全局）
 *
 * 为什么单独放一层：
 *   Hexo 加载 scripts/ 时会做一层包装，`hexo` 在那个包装里才可见；
 *   脚本之间互相 require 时拿不到，会报 "hexo is not defined"。
 *   所以把不碰 hexo 的纯逻辑放到 lib/ 下，谁都能安全 require。
 *
 * 规则（首页摘要与搜索摘要共用，口径一致）：
 *   1. 先剥掉文章开头的连续标题（h1~h6）——那是笔记骨架，不是内容；
 *   2. 再给块级元素的收尾补一个空格——否则删标签后相邻块会粘连；
 *   3. 最后去标签、压空白、按长度截断。
 */

const { stripHTML, truncate } = require('hexo-util')

// 块级元素收尾处补一个空格，避免相邻块的文字粘连
const BLOCK_END = /<\/(?:p|div|h[1-6]|li|blockquote|pre|tr|td|th|ul|ol|dl|dt|dd|figure|figcaption|table|thead|tbody|section|article|aside|header|footer)>|<br\s*\/?>/gi

// 文章开头连续的标题块，整段剥掉
const LEADING_HEADINGS = /^\s*(?:<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>\s*)+/i

function buildDesc (html, length) {
  if (!html || typeof html !== 'string') return ''
  // 顺序要紧：必须先把开头的标题整段剥掉，再补块级空格。
  // 反过来的话 </h1> 会先被替换成空格，标题结构被破坏，就再也剥不掉了。
  let text = html.replace(LEADING_HEADINGS, '')
  text = text.replace(BLOCK_END, ' ')
  text = stripHTML(text).replace(/\s+/g, ' ').trim()
  return text ? truncate(text, { length }) : ''
}

module.exports = { buildDesc }
