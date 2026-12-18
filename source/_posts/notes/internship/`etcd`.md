---
title: `etcd`
date: 2026-12-18 06:33:54
tags:
  - algorithm
categories:
  - notes
top_img: false
---
etcd 是一个基于 `Raft` 共识算法的分布式 `KV` 存储系统。
`github`仓库: [etcd-io/etcd: Distributed reliable key-value store for the most critical data of a distributed system](https://github.com/etcd-io/etcd)
类似文章: [(8 封私信 / 14 条消息) 彻底搞懂 etcd 系列文章（一）：初识 etcd - 知乎](https://zhuanlan.zhihu.com/p/143564728)

`linux`系统下查找`etcd`
```bash
which etcd
-- /usr/local/bin/etcd
which etcdctl # etcd的客户端命令行工具
-- /usr/local/bin/etcdctl
```
启动`etcd`
```bash
etcd # This will bring up etcd listening on port 2379 for client communication and on port 2380 for server-to-server communication.This will bring up etcd listening on port 2379 for client communication and on port 2380 for server-to-server communication.
```
简单的`get`和`put`命令
```bash
etcdctl put mykey "this is awesome"
-- OK
etcdctl get mykey
-- thiss is awesome
```

启动`etcd`
```bash
etcd --data-dir /tmp/etcd-data > /tmp/etcd.log 2>&1 &
```
可以理解成：
1. 启动 etcd 服务。
2. 将数据持久化到 `/tmp/etcd-data`。
3. 将标准输出和标准错误写入 `/tmp/etcd.log`。
4. 让 etcd 在后台运行。

```
> /tmp/etcd.log # 将标准输出重定向
2 >&1 # 将标准错误也重定向到文件描述符1指向的位置
# 最后的 &  表示让`etcd`在后台运行，`shell`即刻返回
```

删除命令
```
etcdctl del "" --prefix
```
- `del`：删除 Key。
- `""`：空字符串
- `--prefix`：按照前缀匹配删除。
意为删除 etcd 中的**所有 Key**。

# 分布式锁？
- `Lease`租约：控制锁的生命周期，防止客户端宕机后永不释放
- `Revision`全局递增版本号：确定多个客户端获取锁的先后顺序。
- 事务Txn：保证多个客户端获取锁，只有一个客户端能成功。

# 租约？
#待整理

# 关于`etcd`中`learner`的设计
Learner 是 Raft 集群中的非投票成员。

新节点加入集群后，先以 Learner 身份接收 Leader 的日志复制，等数据追赶到满足要求后，管理员再通过 MemberPromote 将其升级为正式投票成员。

Learn 不允许接受读写请求。

## 为什么需要`learner`？拓扑变更有风险
- 新加入集群的成员，可能使`leader`超载。

> 新加入的节点没有任何数据，因此需要`leader`复制大量的日志，直到它追赶上`leader`的进度。这可能导致`leader`的网络过载，甚至阻塞掉`leader`向其他跟随者发送心跳。在这种情况下，`follower`可能重新发起选举，这样会导致集群的不稳定性。

[etcd learner design | etcd](https://etcd.io/docs/v3.5/learning/design-learner/)






