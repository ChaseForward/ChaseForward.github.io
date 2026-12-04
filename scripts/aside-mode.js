/* 构建期决定 <html> 上的布局类（刷新闪现的根治点）。
 *
 * 为什么需要它：
 *   主题的 layout.pug 只要 aside.hide 为真，就给每个页面的 <html> 写死 hide-aside，
 *   然后 source/js/layout-mode.js 在页面底部才把它纠正过来（文章页/关于页去掉、
 *   其余页面保留）。纠正发生在脚本执行时，而浏览器可能已经画过一帧，
 *   于是出现「先看到侧栏、随即被收走」或「侧栏迟一拍才出现」。
 *   这里在生成 HTML 时就按页面类型把类写对，首帧之前不再有任何纠正动作。
 *
 * 规则（与 layout-mode.js 的 applyLayoutMode 保持一致）：
 *   - 文章页（#body-wrap 带 post 类）            -> layout-post
 *   - 关于页（front-matter 里 type: about）       -> layout-page
 *   - 其余页面（首页/分类/标签/归档/友链/404...）   -> hide-aside
 *   - 页面 front-matter 写了 aside: false 时主题会给 <main> 加 hide-aside，照旧隐藏。
 *
 * 另：想让某个普通页面也显示侧栏，在它的 front-matter 加 `type: about` 即可
 *   （主题会输出 #body-wrap.page.type-about，这里据此判定；同时需在
 *    layout-mode.js 的 applyLayoutMode 里登记该页路径）。
 */
hexo.extend.filter.register('after_render:html', function (str) {
  var htmlTag = /<html\b([^>]*)>/.exec(str);
  var bodyWrap = /<[a-z]+\b[^>]*\bid="body-wrap"[^>]*>/.exec(str);
  if (!htmlTag || !bodyWrap) return str;

  var classOf = function (tag) { return (/\bclass="([^"]*)"/.exec(tag) || [, ''])[1]; };
  var bodyTokens = classOf(bodyWrap[0]).split(/\s+/);
  var mainTag = /<main\b[^>]*\bid="content-inner"[^>]*>/.exec(str);
  var forcedHide = !!mainTag && /\bhide-aside\b/.test(classOf(mainTag[0]));

  var MANAGED = ['hide-aside', 'layout-post', 'layout-page'];
  var attr = htmlTag[1];
  var existing = classOf(htmlTag[0]).split(/\s+/).filter(function (c) {
    return c && MANAGED.indexOf(c) === -1;
  });
  var want = forcedHide ? ['hide-aside']
    : bodyTokens.indexOf('post') !== -1 ? ['layout-post']
    : bodyTokens.indexOf('type-about') !== -1 ? ['layout-page']
    : ['hide-aside'];
  var next = existing.concat(want).join(' ');

  var nextAttr = /\bclass="[^"]*"/.test(attr)
    ? attr.replace(/\bclass="[^"]*"/, 'class="' + next + '"')
    : attr + ' class="' + next + '"';
  return str.slice(0, htmlTag.index) + '<html' + nextAttr + '>' + str.slice(htmlTag.index + htmlTag[0].length);
});
