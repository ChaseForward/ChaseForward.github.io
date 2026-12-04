/* 首屏侧栏闪现探针：只读，不改任何文件。
 * 用法：node tools/flash-probe.cjs   （需 hexo server 已在 localhost:4000 运行）
 *
 * 逐页逐帧记录：首帧起侧栏是否可见、<html> class 的每次变化时刻、首帧内容区宽度。
 * aside 状态可传：node tools/flash-probe.cjs show   （模拟 localStorage 里存着 aside-status=show）
 */
const { chromium } = require('C:/Users/30577/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright');

const BASE = 'http://localhost:4000';
const POST = '/2026/10/24/notes/algorithm/%E5%B9%B6%E6%9F%A5%E9%9B%86%E9%97%AE%E9%A2%98/';
const PAGES = [
  { name: '首页', path: '/', wantAside: false },
  { name: '分类', path: '/categories/', wantAside: false },
  { name: '标签', path: '/tags/', wantAside: false },
  { name: '归档', path: '/archives/', wantAside: false },
  { name: '友链', path: '/link/', wantAside: false },
  { name: '文章', path: POST, wantAside: true },
  { name: '关于', path: '/about/', wantAside: true },
];

// 在页面任何脚本之前注入：从第 0 帧开始逐帧采样
const INIT = () => {
  window.__probe = { frames: [], clsChanges: [] };
  const rec = () => {
    const a = document.getElementById('aside-content');
    const m = document.querySelector('.layout > div:first-child');
    const loading = document.getElementById('loading-box');
    const lb = loading ? getComputedStyle(loading) : null;
    let vis = false, w = 0, disp = 'no-el';
    if (a) {
      const s = getComputedStyle(a);
      disp = s.display;
      w = a.offsetWidth;
      vis = disp !== 'none' && w > 0 && s.visibility !== 'hidden' && window.innerWidth >= 900;
    }
    window.__probe.frames.push({
      t: Math.round(performance.now()),
      cls: document.documentElement.className,
      asideVisible: vis,
      asideW: w,
      disp,
      mainW: m ? Math.round(m.getBoundingClientRect().width) : -1,
      // 加载遮罩是否还盖着（opacity>0.01 且 display 非 none）
      covered: lb ? lb.display !== 'none' && parseFloat(lb.opacity) > 0.01 : false,
    });
    if (performance.now() < 4000) requestAnimationFrame(rec);
  };
  requestAnimationFrame(rec);
  new MutationObserver(() => {
    // 只记录 <html> 自身 class 真正变化的时刻（subtree 里其它元素的 class 抖动不记）
    const cur = document.documentElement.className;
    if (window.__probe.lastCls === cur) return;
    window.__probe.lastCls = cur;
    window.__probe.clsChanges.push({
      t: Math.round(performance.now()),
      cls: cur,
      phase: document.readyState,
    });
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: false });
};

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  let totalBad = 0;
  for (const state of ['none', 'show']) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
    console.log(`\n===== localStorage aside-status = ${state} =====`);
    for (const p of PAGES) {
      const page = await ctx.newPage();
      if (state !== 'none') {
        await page.addInitScript((v) => {
          localStorage.setItem('aside-status', JSON.stringify({ value: v, expiry: Date.now() + 86400000 }));
        }, state);
      }
      await page.addInitScript(INIT);
      await page.goto(BASE + p.path, { waitUntil: 'load' });
      await page.waitForTimeout(3000);
      const pr = await page.evaluate(() => window.__probe);
      await page.close();

      const fs = pr.frames;
      const first = fs[0];
      // 遮罩撤走之后、布局模式脚本生效之前的可见帧
      const uncoveredIdx = fs.findIndex((f) => !f.covered);
      const bad = [];
      let prev = null;
      for (let i = 0; i < fs.length; i++) {
        const f = fs[i];
        if (!f.covered && f.asideVisible !== p.wantAside) bad.push(f);
        if (i && f.asideVisible !== fs[i - 1].asideVisible) prev = prev || [];
        if (i && f.asideVisible !== fs[i - 1].asideVisible) prev.push(`${f.t}ms aside→${f.asideVisible ? '显' : '隐'}`);
      }
      const last = fs[fs.length - 1];
      const ok = bad.length === 0 && last.asideVisible === p.wantAside;
      if (!ok) totalBad++;
      const badSpan = bad.length ? `${bad[0].t}~${bad[bad.length - 1].t}ms 共 ${bad.length} 帧` : '无';
      console.log(
        `${ok ? 'PASS' : 'FAIL'} ${p.name.padEnd(4, '　')} | 第0帧 t=${first.t} 遮罩=${first.covered ? '盖着' : '已撤'} 侧栏=${first.asideVisible ? '显' : '隐'} ` +
          `主栏宽=${first.mainW} | 遮罩撤于≈${uncoveredIdx < 0 ? '未撤' : fs[uncoveredIdx].t + 'ms'} | 错误可见: ${badSpan} | 切换: ${prev ? prev.join(', ') : '无'} | 终态 侧栏=${last.asideVisible ? '显' : '隐'} 主栏宽=${last.mainW} html=[${last.cls}]`
      );
      console.log(`     html.class 变更: ${pr.clsChanges.length ? pr.clsChanges.map((c) => `${c.t}ms→[${c.cls}](${c.phase})`).join('  ') : '无'}`);
    }
    await ctx.close();
  }
  await browser.close();
  console.log(`\n汇总：异常页数 ${totalBad}`);
  process.exit(totalBad ? 1 : 0);
})();
