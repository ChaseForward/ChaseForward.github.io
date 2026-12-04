'use strict'

/*
 * 修正首页摘要「标题粘连正文」的问题
 *
 * 【症状】
 *   首页卡片摘要渲染成「distribute systemIntroduction在面对一个问题时…」
 *   文章标题、小节标题、正文首句粘成一串，中间没有空格。
 *
 * 【根因】
 *   themes/butterfly/scripts/common/postDesc.js 的生成方式是
 *     truncate(stripHTML(content), { length })
 *   而 stripHTML 只删标签、不补空白。Hexo 渲染出的是
 *     <h1>distribute system</h1><h2>Introduction</h2><p>在面对…
 *   相邻块的标签之间没有任何字符，删完自然就拼到一起了。
 *
 * 【修法】
 *   在 template_locals 阶段为文章补上 postDesc。
 *   主题 helper 第一行就是 `if (postDesc) return postDesc`，
 *   命中短路后就不会再走上面那段坏逻辑。
 *   不修改主题任何文件，主题升级不受影响。
 *
 * 【为什么不用 before_generate】
 *   generate 开始时 Hexo 会执行 hexo.locals.invalidate()，
 *   之后重新查询出来的 Document 是全新对象，附加属性全部丢失
 *   （已实测：赋值后能读到，invalidate 后变 undefined，且非同一对象）。
 *   template_locals 在 invalidate 之后、每个页面渲染之前触发，
 *   此时做的修改才留得住；又因为此时时点每次渲染都会经过，
 *   用模块级 Map 按 path 缓存结果，避免同一篇重复计算。
 *
 * 【附带处理】
 *   剔除文章开头的连续标题（h1~h6）。
 *   那是笔记的结构骨架（# 主题 / ## 小节），不是内容，
 *   页面标题也已经展示过一遍，重复出现在摘要里只是噪声。
 */

const { buildDesc } = require('./lib/excerpt')

// path -> 摘要，避免每次渲染重复计算
const cache = new Map()

function applyDesc (post, length) {
  if (!post || !post.path) return
  if (post.postDesc) return          // 已处理过
  if (post.description) return       // 手写了 description，主题会优先用它
  if (post.encrypt) return           // 加密文章不介入

  let desc = cache.get(post.path)
  if (desc === undefined) {
    desc = buildDesc(post.content, length)
    cache.set(post.path, desc)
  }
  if (desc) post.postDesc = desc
}

hexo.extend.filter.register('template_locals', function (locals) {
  const conf = hexo.theme.config.index_post_content || {}
  // method 为 false 表示首页不显示摘要，交给主题自己处理
  if (conf.method === false) return locals
  const length = conf.length || 300

  // 首页分页的文章列表挂在 locals.page.posts 上；不同布局下位置略有差异，
  // 这里把两处常见来源都覆盖到
  const lists = []
  if (locals.posts && locals.posts.data) lists.push(locals.posts.data)
  if (locals.page && locals.page.posts && locals.page.posts.data) lists.push(locals.page.posts.data)

  for (const list of lists) {
    for (const post of list) applyDesc(post, length)
  }

  return locals
})
