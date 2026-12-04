---
title: multi-raft
date: 2026-10-30 00:00:00
tags:
  - mit65840
categories:
  - distributed-systems
top_img: false
---
# multi-raft
## 为什么需要？或者说 raft 存在的问题？
```mermaid
	flowchart TD
    C[客户端] --> L[Raft Leader]
    L --> F1[Follower 1]
    L --> F2[Follower 2]
    L --> F3[Follower 3]
    classDef leader fill:#dbeafe,stroke:#2563eb,color:#111827
    class L leader
```
这是一个典型的 Raft Group：
- Leader 接收写请求。
- Leader 将操作记录到日志，并复制给 Follower。
- 日志复制到多数节点后，可以提交。
- 各节点按照日志顺序应用操作。

对于三个节点的 Raft Group，通常需要至少两个节点确认日志，才能提交。

问题在于：这个 Group 中所有写操作都需要经过同一个 Leader，并且需要遵守同一条日志的顺序。

假设数据库有 1 TB 数据，全部由一个 Raft Group 管理，那么即使集群有 20 台机器，写请求也可能受到单个 Leader 的 CPU、网络带宽和日志处理能力限制。
## multi-raft 的解决思路？
```mermaid
flowchart TD
    C[客户端] --> DB[分布式数据库]
    DB --> G1[Raft Group 1]
    DB --> G2[Raft Group 2]
    DB --> G3[Raft Group 3]
    G1 --> A[Leader A]
    G2 --> B[Leader B]
    G3 --> C1[Leader C]
    classDef leader fill:#dbeafe,stroke:#2563eb,color:#111827
    class A,B,C1 leader

```
每个 Group 独立进行日志复制、选举和提交。
例如：
- Group 1 的 Leader 在节点 A。
- Group 2 的 Leader 在节点 B。
- Group 3 的 Leader 在节点 C。
三个 Group 可以同时处理写请求。

这意味着，Multi-Raft 将一个共识组的串行处理能力，扩展成多个共识组的并行处理能力。

需要注意：多个 Group 不一定要有不同的 Leader 所在节点。一个物理节点可以同时担任多个 Raft Group 的 Leader。

multi-raft通过数据分片和多个独立leader，在一定程度上能够缓解单个raft group的性能瓶颈。

![](<attachments/Pasted image 20261027101014.png>)
