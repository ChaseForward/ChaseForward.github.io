---
title: graph-importer
date: 2026-12-14 02:42:30
tags:
  - algorithm
categories:
  - notes
top_img: false
---
# 20261101
## 问题重述
`graph importer`导入任务，导入进程被强制`kill`(`kill -9`, sigkill)，图库`graph studio`任务管理中的任务，状态一直是执行中。
## 原因
像经常需要和`meta`交互的`graph`、`store`，它们都是`meta`需要管理的对象，所以有一套心跳检测机制。但是像`graph importer`这种和`meta`交互不是那么频繁的短生命周期的普通`rpc`客户端，它没有走这条路径，我认为它也没有必要走。

不过在具体实现中，`importer`每隔30s会向`meta`发送`rpc`，·`meta`以此来更新`importer`的存活标志位`update_ts`(也可以被视作一种心跳)。

## 解决方案
在`meta`端做超时检测。可以是每隔5分钟，定期扫一遍，将超时的任务状态修改为`failed`。

# 20261118
`graph importer` 导入数据
3
`/work/atlas/target/release/graph_importer   -a 127.0.0.1:21021   -u root -p 'Gr@ph#ag321'   -s sample/school.schema.json   -m sample/school.mapping.json`

压测命令
`./target/release/cypher -a 127.0.0.1:21021 -u root -p 'Gr@ph#ag321' \
  --graph-name school \
  --statement "match (a:student {student_name: 'zhangsan'}) return a;" \
  --concurrency 48 --test-time 30 \
  --output-dir ./bench-nokwait --output-filename read`
模拟48个客户端，每个客户端持续30s发送读请求。

## 单点读，不等

| 指标                    | 数值                    |
| --------------------- | --------------------- |
| 并发 / 时长               | 48 / 30 秒             |
| 总请求 / 成功 / 失败         | 42501 / 42501 / **0** |
| QPS                   | 1412                  |
| Query P50（服务端耗时）      | 33.4 ms               |
| Query P99             | 49.5 ms               |
| Client RPC P50（含网络往返） | 34.5 ms               |
|                       |                       |
P50表示一半请求比他快，一半请求比它慢，耗时为发请求到收到回复的总耗时。
P99剩下的1%最差有多差。

**QPS = 1412**：42501 次 ÷ 30 秒 ≈ 1417，四舍五入——每秒钟能完成约 1400 次查询，衡量的是**吞吐量**（干得快不快），而 p50/p99 衡量的是**延迟**（每次等多久）。

Query exec time 是服务端自己掐的表，但**真实用户不活在服务端里**——用户感受的是“我按下回车到看见结果”的全程，对应的就是 Client RPC time（发出请求→收到回复，包含网络往返、序列化、连接池排队）。

48 个并发用户连续点查 30 秒，共 42501 次全部成功，每秒约 1412 次；一半请求 33ms 内完成，99% 的请求 50ms 内完成。

---
## 单点混合读写，不等，
```
cd /work/atlas
./target/release/cypher -a 127.0.0.1:21021 -u root -p 'Gr@ph#ag321' \
  --graph-name school \
  --statement "merge (n:student {student_name: 'bg_writer'}) set n.age = 1;" \
  --concurrency 4 --test-time 100 \
  --output-dir ./bench-bgwrite --output-filename writer_run1
```

| 指标                    | 数值                    |
| --------------------- | --------------------- |
| 并发 / 时长               | 4 / 100 秒             |
| 总请求 / 成功 / 失败         | 11841 / 11841 / **0** |
| QPS                   | 118                   |
| Query P50（服务端耗时）      | 30.4 ms               |
| Query P99             | 59.6 ms               |
| Client RPC P50（含网络往返） | 31.6 ms               |

1个终端持续写100s。
另1个终端60s后开始读，不等。
```
cd /work/atlas
sleep 60 && ./target/release/cypher -a 127.0.0.1:21021 -u root -p 'Gr@ph#ag321' \
  --graph-name school \
  --statement "match (a:student {student_name: 'zhangsan'}) return a;" \
  --concurrency 48 --test-time 30 \
  --output-dir ./bench-nokwait --output-filename read_bgwrite
```

| 指标                    | 数值                    |
| --------------------- | --------------------- |
| 并发 / 时长               | 48 / 30 秒             |
| 总请求 / 成功 / 失败         | 40057 / 40057 / **0** |
| QPS                   | 1331                  |
| Query P50（服务端耗时）      | 35.2 ms               |
| Query P99             | 56.1 ms               |
| Client RPC P50（含网络往返） | 36.5 ms               |

## 单点读，等
|指标|数值|
|---|---|
|并发 / 时长|48 / 30 秒|
|总请求 / 成功 / 失败|42156 / 42156 / **0**|
|QPS|1401|
|Query P50（服务端耗时）|34.0 ms|
|Query P99|50.1 ms|
|Client RPC P50（含网络往返）|35.1 ms|

## 混合读写，等

写

|指标|数值|
|---|---|
|并发 / 时长|4 / 100 秒|
|总请求 / 成功 / 失败|11518 / 11518 / **0**|
|QPS|115|
|Query P50（服务端耗时）|31.3 ms|
|Query P99|61.8 ms|
|Client RPC P50（含网络往返）|32.5 ms|
读

| 指标                    | 数值                    |
| --------------------- | --------------------- |
| 并发 / 时长               | 48 / 30 秒             |
| 总请求 / 成功 / 失败         | 38953 / 38953 / **0** |
| QPS                   | 1295                  |
| Query P50（服务端耗时）      | 36.2 ms               |
| Query P99             | 58.0 ms               |
| Client RPC P50（含网络往返） | 37.5 ms               |
|                       |                       |
看上去差别不是很大。

# 加大压力
## 读等待，混合读写测试
```
./target/release/cypher -a 127.0.0.1:21021 -u root -p 'Gr@ph#ag321' \
  --graph-name school \
  --statement "merge (n:student {student_name: 'bg_writer'}) set n.age = 1;" \
  --concurrency 32 --test-time 100 \
  --output-dir ./bench-bgwrite --output-filename writer_heavy
```
写

|指标|数值|
|---|---|
|并发 / 时长|32 / 100 秒|
|总请求 / 成功 / 失败|86851 / 86851 / **0**|
|QPS|867|
|Query P50（服务端耗时）|29.0 ms|
|Query P99|104.5 ms|
|Client RPC P50（含网络往返）|29.9 ms|
读
```
sleep 60 && ./target/release/cypher -a 127.0.0.1:21021 -u root -p 'Gr@ph#ag321' \
  --graph-name school \
  --statement "match (a:student {student_name: 'zhangsan'}) return a;" \
  --concurrency 48 --test-time 30 \
  --output-dir ./bench-wait --output-filename read_bgwrite
```

| 指标                    | 数值                    |
| --------------------- | --------------------- |
| 并发 / 时长               | 48 / 30 秒             |
| 总请求 / 成功 / 失败         | 27414 / 27414 / **0** |
| QPS                   | 911                   |
| Query P50（服务端耗时）      | 46.8 ms               |
| Query P99             | 108.8 ms              |
| Client RPC P50（含网络往返） | 48.5 ms               |
## 读不等
写的测试结果

|指标|数值|
|---|---|
|并发 / 时长|32 / 100 秒|
|总请求 / 成功 / 失败|86944 / 86944 / **0**|
|QPS|868|
|Query P50（服务端耗时）|29.1 ms|
|Query P99|102.1 ms|
|Client RPC P50（含网络往返）|30.1 ms|
读的测试结果

|指标|数值|
|---|---|
|并发 / 时长|48 / 30 秒|
|总请求 / 成功 / 失败|27775 / 27775 / **0**|
|QPS|924|
|Query P50（服务端耗时）|46.3 ms|
|Query P99|107.6 ms|
|Client RPC P50（含网络往返）|48.0 ms|

# 目前的问题是
测试基准

```
./target/release/cypher -a 127.0.0.1:21021 -u root -p 'Gr@ph#ag321' \
  --graph-name school \
  --statement "merge (n:student {student_name: 'bg_writer'}) set n.age = 1;" \
  --concurrency 32 --test-time 100 \
  --output-dir ./bench-bgwrite --output-filename writer_probe
```

### 写请求（32 并发）

|指标|数值|
|---|---|
|并发 / 时长|32 / 100 秒|
|总请求 / 成功 / 失败|97637 / 97637 / **0**|
|QPS|974|
|Query P50（服务端耗时）|29.5 ms|
|Query P99|46.8 ms|
|Client RPC P50（含网络往返）|30.5 ms|

```
sleep 60 && ./target/release/cypher -a 127.0.0.1:21021 -u root -p 'Gr@ph#ag321' \
  --graph-name school \
  --statement "match (a:student {student_name: 'zhangsan'})-[:knows]->(b) return b;" \
  --concurrency 8 --test-time 40 \
  --output-dir ./bench-probe --output-filename read_probe
```

###  读请求（8 并发，写压进行中）

| 指标                    | 数值                    |
| --------------------- | --------------------- |
| 并发 / 时长               | 8 / 40 秒              |
| 总请求 / 成功 / 失败         | 10135 / 10135 / **0** |
| QPS                   | 253                   |
| Query P50（服务端耗时）      | 28.9 ms               |
| Query P99             | 43.9 ms               |
| Client RPC P50（含网络往返） | 30.1 ms               |
