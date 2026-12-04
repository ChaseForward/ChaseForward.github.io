hexo.extend.generator.register('calendar-data', function (locals) {
  // 生成文章日历数据：日期 -> [{title, url}]
  // 供 source/js/calendar.js 读取，渲染侧边栏日历
  var map = {};
  locals.posts.forEach(function (p) {
    var d = p.date.format('YYYY-MM-DD');
    if (!map[d]) map[d] = [];
    map[d].push({ title: p.title, url: p.path });
  });
  return {
    path: 'js/calendar-data.json',
    data: JSON.stringify(map)
  };
});
