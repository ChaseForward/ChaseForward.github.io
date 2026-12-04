const r = require('./audit-report.json');
const A = (c, msg) => { const bad = Array.isArray(c) ? c.length : c; if (!bad) console.log('  PASS ' + msg); else { console.log('  FAIL ' + msg); console.log(JSON.stringify(Array.isArray(c) ? c : c).slice(0, 900)); } };
for (const v of ['desktop', 'mobile']) {
  const d = r.views[v]; const posts = d.pages.filter((p) => p.htmlIsPost || p.aside.htmlClass.includes('layout-post'));
  console.log('\n################ ' + v + ' ################');
  A(d.deadLinks, '站内死链');
  A(Object.keys(d.badResponses), '本地资源 4xx/5xx/加载失败');
  A(Object.keys(d.pageErrors), '页面 JS 异常');
  A(Object.keys(d.consoleErrors), 'console.error');
  A(d.pages.filter((p) => p.evaluateError), '页面检查脚本出错');
  A(d.pages.filter((p) => p.overflowX > 1).map((p) => p.path + ' 溢出' + p.overflowX + 'px ' + JSON.stringify(p.overflowCulprits)), '横向溢出');
  A(d.pages.filter((p) => p.brokenImgs.length).map((p) => p.path), '坏图');
  const expectAside = (p) => p.aside.htmlClass.includes('layout-post') || p.aside.htmlClass.includes('layout-page');
  A(d.pages.filter((p) => !expectAside(p) && p.aside.offsetH > 0).map((p) => p.path + ' 侧栏可见高度' + p.aside.asideVisibleH), '无侧栏页面出现可见侧栏');
  A(d.pages.filter((p) => expectAside(p) && p.aside.display === 'none' && v === 'desktop').map((p) => p.path), '应有侧栏的页面(桌面)侧栏被隐藏');
  A(posts.filter((p) => !p.toc.exists || p.toc.items === 0), '文章页缺目录/目录为空');
  A(posts.filter((p) => p.toc.exists && p.toc.foldBound !== '1'), '目录折叠未绑定');
  A(posts.filter((p) => p.toc.exists && p.toc.softFollow !== '1'), '目录软跟随未绑定');
  let tot = 0, clip = 0, tools = 0; for (const p of d.pages) { tot += p.code.total; clip += p.code.clippedNoScroll; tools += p.code.toolsScrollsAway; }
  console.log('  代码块: 共 ' + tot + ' 个, 超宽被裁不可滚 ' + clip + ' 个, 滚动时标题栏跑掉 ' + tools + ' 个');
  A(clip, '代码块超宽被裁且无法滚动'); A(tools, '代码块横向滚动时标题栏跟着跑');
  let tt = 0, tc = 0; for (const p of d.pages) { tt += p.tables.total; tc += p.tables.clippedNoScroll; }
  console.log('  普通表格: 共 ' + tt + ' 个, 被裁不可滚 ' + tc + ' 个'); A(tc, '普通表格被裁且无法滚动');
  for (const f of d.flows) console.log('  ' + (f.ok ? '✓' : '✗') + ' ' + f.from + ' → ' + f.to + (f.ok ? '' : '  clicked=' + f.clicked + ' diff=' + f.diff + ' handles=' + f.s.handles + ' tocCards=' + f.s.tocCards + ' calendars=' + f.s.calendars + ' fold=' + f.s.tocFold + ' follow=' + f.s.tocFollow));
  A(d.flowErrors, '跳转过程 JS 异常');
  A(d.flows.filter((f) => !f.ok), 'pjax 跳转后状态与直接打开不一致/元素重复');
}
