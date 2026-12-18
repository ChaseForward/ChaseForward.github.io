---
title: AtlasGraph
date: 2026-12-14 02:42:30
tags:
  - algorithm
categories:
  - notes
top_img: false
---
# 相比于传统的关系型数据库，图数据库有什么优势？
举个简单的例子
```mysql
-- 关系表
CREATE TABLE friends (
    user_id INT,
    friend_id INT,
    PRIMARY KEY (user_id, friend_id)
);
```

在表中查询一个用户的朋友，简单select
```mysql
-- 查询用户A（假设ID=1）的所有朋友
SELECT friend_id 
FROM friends 
WHERE user_id = 1;
```

查询朋友的朋友,需要join一次，也还行
```mysql
-- 查询用户A（ID=1）的朋友的朋友
SELECT DISTINCT f2.friend_id 
FROM friends f1
JOIN friends f2 ON f1.friend_id = f2.user_id
WHERE f1.user_id = 1 
  AND f2.friend_id != 1; -- 排除A自己
```
解释一下：

查询朋友的朋友，需要将一张表复制两份，做内连接。
大致的执行流程是先从 f1 中找到 user_id=1 的行，然后如果是 nested-loop，那么就对f1筛选出的每一行，根据on条件扫描f2，最后才执行 where 子句的最后一个条件。

如果是hash–join,那么就对f1 筛选出的每一行做哈希，只需要扫描一次f2。

查询朋友的朋友的朋友，需要多次join，性能明显下降。

# 20260824
## 在本机拉Atlas的最小集群

架构: etcd(2379) → meta(21022) → store(21023) → graph(21021,客户端入口)
客户端: ./target/release/atlas -a 127.0.0.1:21021  账号 root/root, 默认 test 图

1. 依次启动
```shell
cd /work/atlas
nohup etcd --data-dir /tmp/etcd-data > /tmp/etcd.log 2>&1 &
nohup ./target/release/atlasd conf/atlas-meta.toml  meta  > /tmp/atlas-meta.log  2>&1 &
nohup ./target/release/atlasd conf/atlas-store.toml store > /tmp/atlas-store.log 2>&1 &
nohup ./target/release/atlasd conf/atlas-graph.toml graph > /tmp/atlas-graph.log 2>&1 &
```
2. 验证
```shell
ps -ef | grep -E 'etcd|atlasd' | grep -v grep # 应该有4个进程
ss -tlnp | grep -E '2379|21021|21022|21024'        # 端口都在监听
```
3. 命令行
```shell
./target/release/atlas -a 127.0.0.1:21021 -u root -p root -g test
```
4. 检索当前拉起的进程
```shell
ps aux | grep -E "atlas|astore|tstore|etcd" | grep -v grep
```

5. 查看日志

查看`meta`日志
```shell
tail -30 /tmp/atlas-meta.log
tail -30 /tmp/atlas-store.log
```


