/* 产物链接大小写敏感检查：只读。模拟 GitHub Pages（Linux，区分大小写）。
 * 用法：node tools/case-check.cjs <public 目录>
 * 做两件事：
 *   1) public 里有没有「只差大小写」的重名路径（Linux 上 checkout 会互相覆盖）
 *   2) HTML/CSS 里所有站内引用 /xxx 在区分大小写的前提下能否找到对应文件
 */
const fs = require('fs');
const path = require('path');

const PUBLIC = path.resolve(process.argv[2] || 'public');
const files = [];
const lowerMap = {};
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const full = path.join(d, e.name);
    if (e.isDirectory()) walk(full);
    else {
      const rel = path.relative(PUBLIC, full).split(path.sep).join('/');
      files.push(rel);
      const low = ('/' + rel).toLowerCase();
      (lowerMap[low] = lowerMap[low] || []).push('/' + rel);
    }
  }
})(PUBLIC);
const exact = new Set(files.map((f) => '/' + f));

// 1. 只差大小写的重名
const clash = Object.values(lowerMap).filter((v) => v.length > 1);
console.log(`文件数 ${files.length}；只差大小写的重名路径：${clash.length} 组`);
clash.slice(0, 10).forEach((v) => console.log('  CLASH', v.join('  vs  ')));

// 2. 引用检查
const REF = /(?:href|src)=["']([^"'#?]+)["']/g;
const bad = {};
let total = 0;
for (const f of files) {
  if (!/\.(html|xml|css|json)$/.test(f)) continue;
  const text = fs.readFileSync(path.join(PUBLIC, f), 'utf8');
  let m;
  while ((m = REF.exec(text))) {
    const u = m[1];
    if (/^(https?:|mailto:|data:|tel:|\/\/)/i.test(u)) continue; // //cdn... 是协议相对的外链
    total++;
    let p;
    try { p = decodeURIComponent(u); } catch (e) { p = u; }
    if (!p.startsWith('/')) {
      // 相对引用：按当前文件所在目录解析
      const base = f.endsWith('.html') ? path.posix.dirname(f) : path.posix.dirname(f);
      p = '/' + path.posix.normalize(path.posix.join(base, p));
    }
    if (/\.(xml|json)$/.test(f) && !exact.has(p) && !exact.has(p.replace(/\/$/, '/index.html'))) continue; // feed/sitemap 里的目录式链接单独看
    const ok = exact.has(p) || exact.has(p.replace(/\/$/, '/index.html'));
    if (!ok) (bad[p] = bad[p] || []).push(f);
  }
}
const keys = Object.keys(bad);
console.log(`站内引用 ${total} 条；大小写敏感下找不到的：${keys.length} 条`);
keys.slice(0, 15).forEach((k) => console.log(`  MISSING ${k}   <- ${bad[k].slice(0, 2).join(', ')}`));
process.exit(clash.length || keys.length ? 1 : 0);
