'use strict'

/*
 * 生成 search-excerpt.json：url -> 摘要
 *
 * 【为什么需要】
 *   hexo-generator-searchdb 生成的 search.xml 里 <content> 是全文 HTML，
 *   主题本地搜索取关键词前后 120 字做片段，所以结果标题下面显示的是正文，
 *   一篇文章还可能冒出 2~3 段。读者要的是「这篇文章讲什么」，不是命中处的上下文。
 *
 * 【做法】
 *   单独产出一份摘要索引，键是文章路径（解码后），值是摘要文本。
 *   search.xml 保持原样，仍然承担全文检索的召回（不牺牲搜索命中率），
 *   只有「显示什么」换成了摘要。
 *
 * 【摘要口径】
 *   与首页卡片完全一致：优先用 front-matter 的 description，
 *   没写就用 post-desc-fix.js 里的 buildDesc（剥掉开头标题、块级补空格、截断）。
 *   两处口径一致，同一个读者在首页和搜索结果里看到的是同一句话。
 */

const { buildDesc } = require('./lib/excerpt')

// 搜索结果里一行摘要的合适长度；过长会被 CSS 截成两行，多余的字白算
const EXCERPT_LENGTH = 120

// 与主题前端保持一致：URL 解码后再比较，且统一补上开头斜杠
function normalize (path) {
  let p = path || ''
  try {
    p = decodeURIComponent(p)
  } catch (e) { /* 非法转义就按原样用 */ }
  p = p.replace(/\/{2,}/g, '/')
  return p.startsWith('/') ? p : '/' + p
}

hexo.extend.generator.register('search_excerpt', function (locals) {
  const map = {}
  const posts = locals.posts ? locals.posts.toArray() : []

  for (const post of posts) {
    if (post.encrypt) continue // 加密文章不进索引，避免泄露正文
    const desc = (post.description && String(post.description).trim()) || buildDesc(post.content, EXCERPT_LENGTH)
    if (desc) map[normalize(post.path)] = desc
  }

  return {
    path: 'search-excerpt.json',
    data: JSON.stringify(map)
  }
})
