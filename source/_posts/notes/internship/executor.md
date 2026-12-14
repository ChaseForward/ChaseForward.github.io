---
title: executor
date: 2026-12-14 02:42:30
tags:
  - algorithm
categories:
  - notes
top_img: false
---
## 问题
`MATCH (a: P2) WHERE a.id IN [1, 1] RETURN a;`这条查询语句没有对集合中的元素去重。
## 问题复现
```sql
-- city 是普通属性,没有索引
CREATE VERTEX P3 (id Int64 PRIMARY KEY, city String);
CREATE (:P3 {id: 1, city: "beijing"});
-- 测试用例
MATCH (a:P3) WHERE a.city IN ["beijing", "beijing"] RETURN a;  
-- 期望 1 条
MATCH (a:P3) WHERE a.id IN [1, 1] RETURN a; 
-- 期望 1 条
-- 查看执行计划
EXPLAIN MATCH (a:P3) WHERE a.id IN [1, 1] RETURN a;
```


```shell
─── Plan ───────────────────────────────────────────────────────────────────

  ProduceResults
  │   variables = a
  │
  └── Projection
      │   outputs    = [a, a]
      │   expression = a ← a
      │
      └── Stage  (branch a)  ↓ pushed to storage
          │
          └── FindVertexByPrimaryKey # 根据主键点查
                  vertex      = a
                  primary_key = [1]

─── Time ───────────────────────────────────────────────────────────────────

  compile        1.30 ms
  optimization   0.50 ms
  execution      0.17 ms
  ───────────────────────────────────────────
  server total   2.02 ms
  client total   4.67 ms   (+2.64 network/serialize)
```

通过执行计划，我们可以看出去重应该在`FindVertexByPrimaryKey`(主键点查)中做，于是我们应该在查询执行器这部分中查询相关代码。

`grep -rn "FindVertexByPrimaryKey" src/ --include=*.rs`



## 拓展：当没有索引可用时
`EXPLAIN MATCH (a:P2) WHERE a.id > 0 RETURN a;`

```
─── Plan ───────────────────────────────────────────────────────────────────

  ProduceResults
  │   variables = a
  │
  └── Projection
      │   outputs    = [a, a]
      │   expression = a ← a
      │
      └── Stage  (branch a)  ↓ pushed to storage
          │
          └── Filter:  a.id > 0
              │
              └── VertexScan # 逐点搜索
                      vertex = a
                      label  = [P2]

─── Time ───────────────────────────────────────────────────────────────────

  compile        1.08 ms
  optimization   0.56 ms
  execution      0.10 ms
  ───────────────────────────────────────────
  server total   1.78 ms
  client total   4.10 ms   (+2.33 network/serialize)
```

