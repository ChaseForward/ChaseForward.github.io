/**
 * 数学公式保护过滤器
 *
 * 问题根因：hexo-renderer-marked 会把 LaTeX 里的 `\\`（换行）吃掉一个反斜杠，
 * 并把多行 `$$...$$` 的换行转成 <br>，导致公式被搅碎、无法渲染。
 *
 * 方案：在 markdown 渲染前，把 `$$...$$` 和 `$...$` 用十六进制占位符替换
 * （hex 只含 0-9a-f，不会被 markdown 转义），渲染后再还原为原始公式，
 * 最后交给主题自带的客户端 MathJax 渲染。
 */

function encode(s) {
  return Buffer.from(s, 'utf8').toString('hex');
}

function decode(s) {
  return Buffer.from(s, 'hex').toString('utf8');
}

hexo.extend.filter.register('before_post_render', function (data) {
  // 1. 先保护多行/块级公式 $$...$$（含换行、嵌套 \begin{...}）
  data.content = data.content.replace(/\$\$([\s\S]+?)\$\$/g, function (match, inner) {
    return 'MATHBLOCK_' + encode(inner) + '_END';
  });

  // 2. 再保护行内公式 $...$（单行，不含 $ 与换行）
  data.content = data.content.replace(/\$([^\$\n]+?)\$/g, function (match, inner) {
    return 'MATHINLINE_' + encode(inner) + '_END';
  });

  return data;
});

hexo.extend.filter.register('after_post_render', function (data) {
  data.content = data.content
    .replace(/MATHBLOCK_([0-9a-f]+)_END/g, function (m, hex) {
      return '$$' + decode(hex) + '$$';
    })
    .replace(/MATHINLINE_([0-9a-f]+)_END/g, function (m, hex) {
      return '$' + decode(hex) + '$';
    });
  return data;
}, 1);
