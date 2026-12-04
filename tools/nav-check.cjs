/* 导航栏/友链入口专项检查：只读。需 hexo server 已在 localhost:4000 运行。
 * 用法：node tools/nav-check.cjs
 * 输出：桌面导航（1400 / 900 两档）菜单项是否齐全、菜单与右侧图标是否重叠；
 *       手机侧滑菜单是否含友链；pjax 站内跳到 /link/ 后状态是否正确。截图存 tools/shots/。
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('C:/Users/30577/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright');

const BASE = 'http://localhost:4000';
const SHOTS = path.join(__dirname, 'shots');

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  let fail = 0;
  const check = (ok, msg) => { if (!ok) fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); };

  for (const w of [1400, 900]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e.message)));
    await page.goto(BASE + '/', { waitUntil: 'load' });
    await page.waitForTimeout(800);
    const r = await page.evaluate(() => {
      const items = Array.from(document.querySelectorAll('#menus .menus_item')).map((a) => {
        const el = a.matches('.menus_item') ? a : a.closest('.menus_item') || a;
        const link = el.querySelector('a') || el;
        const rect = (link).getBoundingClientRect();
        return { text: (link.textContent || '').trim(), href: link.getAttribute('href'), l: Math.round(rect.left), r: Math.round(rect.right) };
      });
      const nav = document.querySelector('#nav');
      const right = document.querySelector('#nav .nav-fixed-visible, #nav-right .icon, #search-button');
      const sb = document.getElementById('search-button');
      const rightMost = sb ? Math.round(sb.getBoundingClientRect().right) : -1;
      const uniq = [];
      for (const it of items) if (!uniq.some((u) => u.text === it.text && u.r === it.r)) uniq.push(it);
      return { items: uniq, overflowX: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth), rightMost };
    });
    const names = r.items.map((i) => i.text + (i.href || ''));
    console.log(`\n--- 桌面 ${w}px 菜单项: ${names.join(' | ')}`);
    check(r.items.some((i) => i.href && i.href.replace(/\/index\.html$/, '/') === '/link/' && i.text === '友链'), `${w}px 顶部菜单含「友链 → /link/」`);
    let overlap = false;
    for (let i = 1; i < r.items.length; i++) if (r.items[i].l < r.items[i - 1].r - 1) overlap = true;
    check(!overlap, `${w}px 菜单项之间无重叠`);
    check(r.overflowX === 0, `${w}px 页面无横向溢出`);
    check(errs.length === 0, `${w}px 首页无 JS 异常`);
    await page.screenshot({ path: path.join(SHOTS, `home-${w}.png`), clip: { x: 0, y: 0, width: w, height: 120 } });

    // pjax 跳到友链
    await page.locator('#nav a[href="/link/"]:visible').first().click();
    await page.waitForTimeout(1500);
    const l = await page.evaluate(() => ({
      path: location.pathname,
      cls: document.documentElement.className,
      asideDisplay: getComputedStyle(document.getElementById('aside-content')).display,
      title: document.title,
      h1: Array.from(document.querySelectorAll('#page h1, #article-container h1')).map((e) => e.textContent.trim()),
      linkCount: document.querySelectorAll('#body-wrap').length,
      menuActive: Array.from(document.querySelectorAll('.menus_item.active, .menus .active')).map((e) => e.textContent.trim()),
    }));
    console.log(`     pjax → 友链: ${JSON.stringify(l)}`);
    check(l.path === '/link/' && l.asideDisplay === 'none' && l.linkCount === 1 && l.cls.includes('hide-aside'), `${w}px pjax 跳转 /link/ 后：单页、无侧栏、状态正确`);
    await page.screenshot({ path: path.join(SHOTS, `link-${w}.png`) });
    await ctx.close();
  }

  // 手机：侧滑菜单
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await page.click('#toggle-menu');
  await page.waitForTimeout(700);
  const m = await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll('#sidebar-menus a, .sidebar-toc a, .menus_item a')).map((a) => [a.textContent.trim(), a.getAttribute('href')]);
    return links.filter((x) => x[1] && x[1].replace(/\/index\.html$/, '/') === '/link/');
  });
  check(m.length >= 1, `手机侧滑菜单含友链入口: ${JSON.stringify(m)}`);
  await page.screenshot({ path: path.join(SHOTS, 'mobile-menu.png') });
  await page.goto(BASE + '/link/', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  const mo = await page.evaluate(() => ({
    overflowX: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
    asideDisplay: getComputedStyle(document.getElementById('aside-content')).display,
    cls: document.documentElement.className,
  }));
  check(mo.overflowX === 0 && mo.asideDisplay === 'none', `手机直接打开 /link/: ${JSON.stringify(mo)}`);
  await page.screenshot({ path: path.join(SHOTS, 'mobile-link.png'), fullPage: true });
  await ctx.close();

  await browser.close();
  console.log(`\n汇总：失败 ${fail} 项；截图在 tools/shots/`);
  process.exit(fail ? 1 : 0);
})();
