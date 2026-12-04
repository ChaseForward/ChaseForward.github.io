/* 博客全量体检：只读，不改任何文件。
 * 用法：node tools/site-audit.cjs   （需 hexo server 已在 localhost:4000 运行）
 * 输出：tools/audit-report.json
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('C:/Users/30577/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const BASE = 'http://localhost:4000';
const VIEWPORTS = [{ name: 'desktop', width: 1400, height: 900 }, { name: 'mobile', width: 390, height: 844 }];
const FLOW_POST = '/2026/10/24/notes/algorithm/%E5%B9%B6%E6%9F%A5%E9%9B%86%E9%97%AE%E9%A2%98/';
const FLOW_PATHS = ['/', FLOW_POST, '/categories/', '/about/'];

function toUrl(rel) {
  const p = rel.split(path.sep).join('/');
  return p === 'index.html' ? '/' : '/' + p.replace(/index\.html$/, '');
}

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.name.endsWith('.html')) out.push(path.relative(PUBLIC, full));
  }
  return out;
}

// ---------- 静态检查（不依赖浏览器） ----------
function staticChecks(pages) {
  const r = { missingAssets: {}, orphanAssets: [], dupIds: {}, imgNoAlt: {}, injectedMissing: [] };
  const refRe = /(?:src|href)="(\/[^"#?]+)[^"]*"/g;
  const assetExt = /\.(css|js|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|eot|json|xml|txt)$/i;
  for (const rel of pages) {
    const h = fs.readFileSync(path.join(PUBLIC, rel), 'utf8');
    // 引用的本地资源是否存在
    let m; const seen = new Set();
    while ((m = refRe.exec(h))) {
      const u = m[1];
      if (seen.has(u) || !assetExt.test(u) || u.endsWith('/')) continue;
      seen.add(u);
      const f = path.join(PUBLIC, decodeURIComponent(u));
      const fIdx = f + path.sep + 'index.html';
      if (!fs.existsSync(f) && !fs.existsSync(fIdx)) (r.missingAssets[rel] = r.missingAssets[rel] || []).push(u);
    }
    // 重复 id
    const ids = {}; const im = / id="([^"]+)"/g; let d;
    while ((d = im.exec(h))) ids[d[1]] = (ids[d[1]] || 0) + 1;
    const dup = Object.keys(ids).filter((k) => ids[k] > 1);
    if (dup.length) r.dupIds[rel] = dup;
    // 图片无 alt
    const noAlt = []; const ir = /<img\b[^>]*>/g; let t;
    while ((t = ir.exec(h))) if (!/\salt=/.test(t[0])) noAlt.push(t[0].slice(0, 90));
    if (noAlt.length) r.imgNoAlt[rel] = noAlt;
  }
  // public 里未被任何页面引用的 css/js
  const all = pages.map((p) => fs.readFileSync(path.join(PUBLIC, p), 'utf8')).join('\n');
  for (const dir of ['css', 'js']) {
    const d = path.join(PUBLIC, dir);
    if (!fs.existsSync(d)) continue;
    const w = (d, sd) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const rel = '/' + dir + '/' + (sd ? sd + '/' : '') + e.name;
        if (e.isDirectory()) { w(path.join(d, e.name), (sd ? sd + '/' : '') + e.name); continue; }
        if (!/\.(css|js)$/.test(e.name)) continue;
        if (!all.includes(rel)) r.orphanAssets.push(rel);
      }
    };
    w(d, '');
  }
  return r;
}

// ---------- 单页动态检查 ----------
const PAGE_CHECK = () => {
  const de = document.documentElement;
  const W = window.innerWidth;
  const cs = (e) => getComputedStyle(e);
  const out = { title: document.title, path: location.pathname };

  // 1 横向溢出 + 元凶
  out.overflowX = Math.max(0, de.scrollWidth - de.clientWidth);
  if (out.overflowX > 1) {
    const bad = [];
    for (const el of document.querySelectorAll('body *')) {
      const s = cs(el);
      if (s.display === 'none' || s.visibility === 'hidden' || s.position === 'fixed') continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > W + 1 && r.width < window.innerWidth * 4) {
        // 祖先若有 overflow hidden/auto 裁剪，则不算罪魁
        let clipped = false; let a = el.parentElement;
        while (a && a !== document.body) { const o = cs(a).overflowX; if (o === 'hidden' || o === 'auto' || o === 'scroll' || o === 'clip') { const ar = a.getBoundingClientRect(); if (ar.right <= W + 1) { clipped = true; break; } } a = a.parentElement; }
        if (!clipped) bad.push({ el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''), right: Math.round(r.right), w: Math.round(r.width) });
      }
    }
    out.overflowCulprits = bad.slice(0, 5);
  }

  // 2 侧栏状态
  const aside = document.getElementById('aside-content');
  const handle = document.querySelector('.aside-drawer-handle');
  const main = document.querySelector('#content-inner > div:first-child') || document.querySelector('.layout > div:first-child');
  const layout = document.getElementById('content-inner') || document.querySelector('.layout');
  out.aside = {
    htmlClass: de.className,
    display: aside ? cs(aside).display : 'no-el',
    offsetW: aside ? aside.offsetWidth : -1,
    offsetH: aside ? aside.offsetHeight : -1,
    handleDisplay: handle ? cs(handle).display : 'no-el',
    mainW: main ? Math.round(main.getBoundingClientRect().width) : -1,
    layoutW: layout ? Math.round(layout.getBoundingClientRect().width) : -1,
  };

  // 3 坏图
  out.brokenImgs = Array.from(document.images).filter((i) => i.complete && i.naturalWidth === 0 && i.offsetParent !== null).map((i) => i.currentSrc || i.src).slice(0, 5);

  // 4 代码块
  out.code = { total: 0, bgMismatch: 0, notFullWidth: 0, clippedNoScroll: 0, toolsScrollsAway: 0, samples: [] };
  const figs = document.querySelectorAll('#article-container figure.highlight');
  out.code.total = figs.length;
  figs.forEach((f, i) => {
    const figBg = cs(f).backgroundColor; const pre = f.querySelector('td.code pre') || f.querySelector('pre');
    const preBg = pre ? cs(pre).backgroundColor : null;
    if (preBg && preBg !== 'rgba(0, 0, 0, 0)' && preBg !== figBg) out.code.bgMismatch++;
    const td = f.querySelector('td.code'); const tools = f.querySelector('.highlight-tools');
    if (td && tools && Math.abs(td.getBoundingClientRect().width - tools.getBoundingClientRect().width) > 2) { out.code.notFullWidth++; if (out.code.samples.length < 3) out.code.samples.push({ i, td: Math.round(td.getBoundingClientRect().width), tools: Math.round(tools.getBoundingClientRect().width) }); }
    if (pre && pre.scrollWidth > pre.clientWidth + 2) {
      const fOv = cs(f).overflowX; const tdOv = td ? cs(td).overflowX : ''; const preOv = cs(pre).overflowX;
      const scrollable = ['auto', 'scroll'].includes(fOv) || ['auto', 'scroll'].includes(tdOv) || ['auto', 'scroll'].includes(preOv);
      if (!scrollable) { out.code.clippedNoScroll++; if (out.code.samples.length < 6) out.code.samples.push({ i, type: 'clipped', over: pre.scrollWidth - pre.clientWidth }); }
    }
    // 标题栏（语言名 + 复制按钮）在横向滚动时是否跟着跑掉：真实滚 120px 量前后位置
    if (tools) {
      const before = tools.getBoundingClientRect().left; const sl = f.scrollLeft;
      f.scrollLeft = 120; const after = tools.getBoundingClientRect().left; f.scrollLeft = sl;
      if (Math.abs(after - before) > 1) { out.code.toolsScrollsAway++; if (out.code.samples.length < 9) out.code.samples.push({ i, type: 'tools', moved: Math.round(after - before) }); }
    }
  });

  // 5 普通表格（非代码块）能否滚动
  out.tables = { total: 0, clippedNoScroll: 0 };
  document.querySelectorAll('#article-container table').forEach((t) => {
    if (t.closest('figure.highlight')) return;
    out.tables.total++;
    if (t.scrollWidth > t.parentElement.clientWidth + 2) {
      let ok = false; let a = t;
      while (a && a.id !== 'article-container') { if (['auto', 'scroll'].includes(cs(a).overflowX) && a.scrollWidth > a.clientWidth) { ok = true; break; } a = a.parentElement; }
      if (!ok) out.tables.clippedNoScroll++;
    }
  });

  // 6 目录
  const toc = document.getElementById('card-toc');
  out.toc = { exists: !!toc, display: toc ? cs(toc).display : null, items: 0, headings: 0, missing: [], empty: false, foldBound: null, softFollow: null };
  if (toc) {
    out.toc.items = toc.querySelectorAll('.toc-link').length;
    out.toc.foldBound = toc.dataset.foldReady || null;
    const c = toc.querySelector('.toc-content'); out.toc.softFollow = c ? c.dataset.softFollow || null : null;
    const ac = document.getElementById('article-container');
    if (ac) {
      const hs = Array.from(ac.querySelectorAll('h1,h2,h3,h4')).filter((h) => !h.closest('figure'));
      out.toc.headings = hs.length;
      const hrefs = new Set(Array.from(toc.querySelectorAll('.toc-link')).map((a) => decodeURIComponent(a.getAttribute('href') || '')));
      out.toc.missing = hs.filter((h) => !hrefs.has('#' + (h.id || ''))).map((h) => h.textContent.trim().slice(0, 30)).slice(0, 5);
    }
    const c2 = toc.querySelector('.toc-content');
    out.toc.empty = !!c2 && c2.querySelectorAll('.toc-link').length === 0 && c2.textContent.trim().length === 0;
  }

  // 7 文章元信息
  const postMeta = document.querySelector('#post-meta');
  out.postMetaText = postMeta ? postMeta.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) : null;

  // 8 文章正文异常
  const ac2 = document.getElementById('article-container');
  if (ac2) {
    out.article = {
      h1Count: ac2.querySelectorAll('h1').length,
      emptyish: ac2.textContent.trim().length < 50,
      rawHtmlLeak: /<\/(p|div|span|h[1-6])>/.test(ac2.textContent),
      externalNoTarget: Array.from(ac2.querySelectorAll('a[href^="http"]')).filter((a) => !a.href.includes(location.host) && a.target !== '_blank').length,
    };
  }
  return out;
};

(async () => {
  const pages = walk(PUBLIC, []);
  const report = { generatedAt: new Date().toISOString(), pageCount: pages.length, static: staticChecks(pages), views: {} };
  const browser = await chromium.launch({ channel: 'chrome' });

  // 站内死链：汇总所有页面里的站内链接，统一 GET
  const internal = new Set();
  for (const rel of pages) {
    const h = fs.readFileSync(path.join(PUBLIC, rel), 'utf8');
    // 仅匹配以单个 / 开头的站内链接；排除 //cdn... 这类协议相对地址
    for (const m of h.matchAll(/href="(\/[^\/"#?][^"#?]*)[^"]*"/g)) { const u = m[1]; if (/\.(xml|json|txt)$/.test(u) || u.endsWith('.css') || u.endsWith('.js')) continue; internal.add(u); }
  }
  report.internalLinkCount = internal.size;

  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const res = { pages: [], consoleErrors: {}, pageErrors: {}, badResponses: {}, deadLinks: [] };
    // 死链
    const probe = await ctx.newPage();
    for (const u of internal) {
      try { const resp = await probe.request.get(BASE + u, { headers: { 'Accept': 'text/html' } }); if (resp.status() >= 400) res.deadLinks.push({ url: u, status: resp.status() }); }
      catch (e) { res.deadLinks.push({ url: u, status: 'ERR ' + e.message.slice(0, 40) }); }
    }
    await probe.close();

    for (const rel of pages) {
      const url = BASE + toUrl(rel);
      const p = await ctx.newPage();
      const cerr = []; const perr = []; const bad = [];
      p.on('console', (m) => { if (m.type() === 'error') cerr.push(m.text().slice(0, 200)); });
      p.on('pageerror', (e) => perr.push(String(e.message || e).slice(0, 200)));
      p.on('response', (r) => { if (r.status() >= 400) { const u = r.url(); if (u.startsWith(BASE) || u.includes('localhost')) bad.push(r.status() + ' ' + u.replace(BASE, '')); } });
      p.on('requestfailed', (r) => { const u = r.url(); if (u.startsWith(BASE)) bad.push('FAILED ' + u.replace(BASE, '')); });
      try { await p.goto(url, { waitUntil: 'load', timeout: 20000 }); } catch (e) { perr.push('GOTO ' + e.message.slice(0, 100)); }
      await p.waitForTimeout(900);
      let data = { path: toUrl(rel) };
      try { data = await p.evaluate(PAGE_CHECK); } catch (e) { data.evaluateError = e.message.slice(0, 120); }
      data.consoleErrors = [...new Set(cerr)]; data.pageErrors = [...new Set(perr)]; data.badResponses = [...new Set(bad)];
      await p.close();
      res.pages.push(data);
      if (data.consoleErrors.length) res.consoleErrors[toUrl(rel)] = data.consoleErrors;
      if (data.pageErrors.length) res.pageErrors[toUrl(rel)] = data.pageErrors;
      if (data.badResponses.length) res.badResponses[toUrl(rel)] = data.badResponses;
    }
    report.views[vp.name] = res;

    // 站内跳转（pjax，不刷新页面）：每跳一次检查布局类/侧栏状态是否与"直接打开"一致，元素是否重复创建
    const fp = await ctx.newPage();
    const ferr = []; fp.on('pageerror', (e) => ferr.push(String(e.message).slice(0, 160)));
    const flows = [];
    const state = () => fp.evaluate(() => { const a = document.getElementById('aside-content'); return { path: location.pathname, html: document.documentElement.className, asideDisplay: a ? getComputedStyle(a).display : 'no-el', asideOffsetH: a ? a.offsetHeight : -1, handles: document.querySelectorAll('.aside-drawer-handle').length, tocCards: document.querySelectorAll('#card-toc').length, calendars: document.querySelectorAll('#card-calendar').length, hasPost: !!document.getElementById('post'), tocFold: document.getElementById('card-toc') ? document.getElementById('card-toc').dataset.foldReady || null : 'n/a', tocFollow: (() => { const c = document.querySelector('#card-toc .toc-content'); return c ? (c.dataset.softFollow || null) : 'n/a'; })() }; });
    const direct = {};
    for (const u of FLOW_PATHS) { await fp.goto(BASE + u, { waitUntil: 'load' }); await fp.waitForTimeout(700); direct[u] = await state(); }
    const nav = async (from, sel) => {
      await fp.goto(BASE + from, { waitUntil: 'load' }); await fp.waitForTimeout(700);
      const clicked = await fp.evaluate((s) => { const a = document.querySelector(s); if (!a) return false; a.click(); return true; }, sel);
      await fp.waitForTimeout(1600);
      const s = await state(); const ref = Object.values(direct).find((d) => d.path === s.path) || (s.hasPost ? direct[FLOW_POST] : null);
      const diff = ref ? ['html', 'asideDisplay', 'hasPost'].filter((k) => ref[k] !== s[k]) : ['no-ref'];
      flows.push({ from, sel, clicked, to: s.path, ok: clicked && diff.length === 0 && s.handles === 1 && s.tocCards <= 1 && s.calendars <= 1, diff, s });
    };
    await nav(FLOW_POST, 'a.site-page[href="/"]');
    await nav(FLOW_POST, 'a[href="/categories/"]');
    await nav('/categories/algorithm/', 'a[href^="/2026/"]');
    await nav('/about/', 'a.site-page[href="/"]');
    await nav(FLOW_POST, 'a.site-page[href="/about/"]');
    await nav('/', '#recent-posts a[href^="/2026/"]');
    res.flows = flows; res.flowErrors = ferr;
    await fp.close();
    await ctx.close();
  }
  await browser.close();
  fs.writeFileSync(path.join(__dirname, 'audit-report.json'), JSON.stringify(report, null, 2));
  console.log('DONE pages=' + pages.length + ' internal=' + internal.size);
})();
// 打印人可读结论
require('./site-audit-report.cjs');
