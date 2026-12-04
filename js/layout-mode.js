/* 页面布局模式：
 * - 首页：单栏，无侧栏（html.hide-aside 保持）
 * - 文章页：显示侧栏但只保留目录卡片，目录默认展开、可折叠
 * - 关于页：显示侧栏卡片（日历、最新文章等）
 * 依赖：主题把 hide-aside 类加在 <html> 上以隐藏侧栏
 *
 * 硬刷新不走这里：scripts/aside-mode.js 在构建 HTML 时已把类写对，首帧即终态。
 * 本文件只在 pjax 站内跳转（页面不刷新、<html> 类不会跟着换）时负责把类换对，
 * 两处规则必须保持一致（文章页 / type: about 的页面显示侧栏，其余隐藏）。
 */
(function () {
  var html = document.documentElement;

  // 每次导航都要重新判断：pjax 站内跳转不刷新页面，若只在首次执行，
  // 从关于页/文章页跳回首页时 hide-aside 与 layout-* 类会残留，导致首页冒出侧栏。
  function applyLayoutMode() {
    var isPost = !!document.getElementById('post');
    // 只给 /about/ 开侧栏；tags / categories 等归档页也有 #page + .page-title，必须排除
    var normalizedPath = location.pathname.replace(/\/index\.html$/, '/');
    var isAbout = normalizedPath === '/about/' || normalizedPath.startsWith('/about/');

    html.classList.remove('layout-post', 'layout-page');
    if (isPost || isAbout) {
      html.classList.remove('hide-aside');
      html.classList.add(isPost ? 'layout-post' : 'layout-page');
    } else {
      html.classList.add('hide-aside');
    }
  }

  applyLayoutMode();

  // 目录卡片：点击标题折叠/展开（Butterfly 原生未给 TOC 卡片绑定折叠）
  function bindTocFold() {
    var card = document.getElementById('card-toc');
    if (!card || card.dataset.foldReady) return;
    card.dataset.foldReady = '1';
    var head = card.querySelector('.item-headline');
    var content = card.querySelector('.toc-content');
    if (!head || !content) return;
    head.style.cursor = 'pointer';
    head.addEventListener('click', function () {
      var folded = card.classList.toggle('toc-folded');
      head.setAttribute('aria-expanded', folded ? 'false' : 'true');
    });
  }

  // 目录跟随滚动：主题 autoScrollToc 会把当前项硬滚到容器正中，
  // 正文一动目录就大幅跳动、且与用户手动滚动抢控制权。
  // 这里改为「当前项快滚出可视区时才平滑补位」，不抢手动滚动。
  function bindTocSoftFollow() {
    var content = document.querySelector('#card-toc .toc-content');
    if (!content || content.dataset.softFollow) return;
    content.dataset.softFollow = '1';

    var desc = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop');
    if (!desc || !desc.get || !desc.set) return;

    Object.defineProperty(content, 'scrollTop', {
      configurable: true,
      get: function () { return desc.get.call(this); },
      set: function (v) {
        var cur = desc.get.call(this);
        // 主题想滚到的目标位置与当前差多少
        var delta = v - cur;
        if (Math.abs(delta) < 40) return; // 小幅调整不理会，避免抖动

        // 目标值通常是把激活项放到正中；先判断激活项是否真的已经不可见
        var active = content.querySelector('.toc-link.active');
        if (active) {
          var ar = active.getBoundingClientRect();
          var cr = content.getBoundingClientRect();
          var visible = ar.bottom > cr.top + 8 && ar.top < cr.bottom - 8;
          if (visible) return; // 还看得见就不动，把滚动权留给用户
        }
        // 不可见时平滑滚过去（不瞬跳）
        content.scrollTo({ top: v, behavior: 'smooth' });
      }
    });
  }
  bindTocFold();
  bindTocSoftFollow();
  document.addEventListener('pjax:complete', function () {
    applyLayoutMode();
    bindTocFold();
    bindTocSoftFollow();
  });
})();
