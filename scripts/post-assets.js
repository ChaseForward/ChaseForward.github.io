/* 文章引用的相对路径图片/附件 → 注册到文章网址下。
 *
 * 为什么需要它：
 *   同步脚本把笔记里的图片拷到文章旁边（source/_posts/notes/<目录>/figures/xxx.png），
 *   而本站 post_asset_folder 为 false，Hexo 不会路由 _posts 下的非 md 文件，
 *   于是正文里的 ![](<figures/xxx.png>) 在线上是 404。
 *   之前靠手工把图复制到 source/<文章网址>/figures/ 下顶着，自动化同步后行不通。
 *
 * 做法：读每篇文章的原始 md，找出相对路径引用，只要文件真实存在，
 *   就注册到 <文章网址>/<相对路径>，与浏览器对相对链接的解析规则完全一致。
 *   只注册被引用到的文件，不会把同目录下其它文件带上线。
 */
var fs = require('fs');
var path = require('path');

// 三种写法：![](<带 空格.png>)、![](无空格.png)、<img src="...">（Obsidian 粘贴的图名几乎都带空格）
var REF_RE = /!\[[^\]]*\]\(<([^>]+)>\)|!\[[^\]]*\]\(([^)\s]+)\)|<(?:img|source|video|a)\b[^>]*\bsrc=["']([^"']+)["']/g;

hexo.extend.generator.register('post-assets', function (locals) {
  // Hexo 8 要求生成器返回「路由对象的数组」，每项形如 { path, data }；返回字典会被静默丢弃
  var routes = [];
  var seen = {};
  var sourceDir = path.resolve(hexo.base_dir, hexo.config.source_dir || 'source');

  locals.posts.forEach(function (post) {
    var full = post.full_source || path.resolve(sourceDir, post.source || '');
    var text;
    try { text = fs.readFileSync(full, 'utf8'); } catch (e) { return; }
    var dir = path.dirname(full);
    var base = String(post.path || '').replace(/index\.html$/, '');

    var m;
    REF_RE.lastIndex = 0;
    while ((m = REF_RE.exec(text))) {
      var ref = (m[1] || m[2] || m[3] || '').trim();
      // 外链、站内绝对路径、锚点、内联数据都不是文章旁的文件
      if (!ref || /^(?:[a-z]+:|\/|#|data:)/i.test(ref)) continue;
      var file = path.resolve(dir, decodeURIComponent(ref));
      if (!file.startsWith(dir + path.sep)) continue; // 不许引用到文章目录之外
      var st;
      try { st = fs.statSync(file); } catch (e) { continue; }
      if (!st.isFile()) continue;
      var routePath = base + ref;
      if (seen[routePath]) continue;
      seen[routePath] = 1;
      routes.push({ path: routePath, data: function () { return fs.createReadStream(file); } });
    }
  });

  return routes;
});
