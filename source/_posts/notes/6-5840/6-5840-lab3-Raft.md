---
title: 6.5840 Lab 3：Raft 实现笔记
date: 2026-07-09 00:00:00
description: "系统讲解 Raft 一致性协议的完整实现。围绕「多副本如何按相同顺序执行相同命令」这一核心问题，深入领导者的选举、日志复制、状态机提交等关键环节，解释为什么客户端请求只能发给 Leader、如何保证线性一致性，是理解分布式共识算法的重要一讲。"
tags:
  - mit65840
categories:
  - distributed-systems
top_img: false
---
# 6.5840 distributed system

## Lab 3 Raft
针对分布式系统中如何保证多个副本始终一致的问题, Raft作为一种基于状态机复制的一致性协议被提出。在互为副本的分布式系统中，==所有服务器必须按照完全一样的顺序执行完全一样的命令==，才能保证一致性。

> raft 协议保证线性一致性，即所有读写操作看起来是全局唯一，原子有序的。

### Raft 的特点
- 强势的领导者: Raft 为了实现一致性，首先需要选举出一个领导者(leader)承担起复制日志的责任。leader 接收来自 client 的 log，然后将这个 log 复制给其他节点，并且在合适的时候告诉它们这个 log 已经可以安全地提交了。
- 选主

### 为什么需要 Leader？
举例说明。两个互为副本的服务器同时对外提供服务，
```plaintext
C1 ---|--- S1
      |
C2 ---|--- S2
```
那么一种可能的情况是，
```plaintext
client 1: put(a, 1)
client 2: put(a, 2)
S1认为:
put(a,1)
put(a,2)

S2认为:
put(a,2)
put(a,1)

最终
S1
a=2

S2
a=1
```
为什么会出现上述这种情况呢？就是因为两个 server 都认为自己是正确的。这时，非常有必要引出一个角色，来承担起仲裁的责任。

Raft提出，任何时刻， 由 leader 决定日志顺序。client 的请求只能发给 leader，然后由 leader 将该操作(log) 复制给其他节点。(Q: 为什么 client 的请求只能发给 leader?)

> 因为如果 client 直接和 follower 交互，follower 上存储的数据可能还没有同步至最新的，所以这样做其实是在避免 client 读出脏数据。

Raft 引入 Leader 的核心目的，是简化日志复制的流程。

在没有 Leader 的对等架构中，每个节点收到日志后，都要和其他所有节点协商: 这条日志该放到哪个位置。

而 Raft 通过选出一个强势的 leader，把这个复杂的问题简化为:

1. 选主(Leader Election): 集群先推选出来一个 leader;

2. 日志复制(Log Replication): 由 leader 全权决定每条日志的存放位置和顺序，然后强制复制给所有 follower，follower 只需被动接受并保持同步即可。

但是考虑到 leader 也只是一个 server, 随时有可能突然挂掉，所以 raft 协议首先讨论的是关于选主的问题。

### 选主(Leader Election)
一个集群包含许多节点。在任何时刻，这些节点都是一个状态机，它们的身份分别是: follower, candidate, leader。

正常情况下，集群中只有一个 leader。其余的服务器节点都是 follower。
Raft 使用 term(任期号) 来区分不同的 Leader。每个任期最多只会有一个 Leader。

follower
- 只能被动地响应来自 candidate/leader 的请求消息(由 leader 节点负责处理所有 client 请求; 如果 client 连接到 follower， follower 应该将 client 重定向至 leader)
- 如果 follower 在一定时间内没有收到来自 leader 的消息，那么它就会认为 leader 挂了，并且变成 candidate。

candidate
- 发起选举，推选 leader。如果 candidate 收到过半的票数，那么它赢得选举, 成为 leader(在某种情况下，会出现分裂投票。这种情况下该任期没有 leader, candidate 的 term + 1, 立即开启新的一轮选举)

leader
- 周期性地向其他节点发送心跳消息(Heartbeat Message), 以维持自己的 leader 地位。

如果系统有 2 * F + 1 个服务器，那么系统最多可以接受 F 个服务器出现故障，仍然可以正常工作。

#### Leader 是如何被选举出来的？
raft 使用 **心跳机制** 触发 leader 选举。
所有节点的初始状态都是 follower, 只要它在一定时间内收到来自 candidate/leader 的有效 rpc 请求(这表明集群中有 leader 或者有其他节点正在选举)，那么它就一直保持为 leader 状态。
一旦一个 follower 在一定时间内没有收到消息(这叫做 election timeout), 那么它认为没有有效的 leader， 并且发起选举。

follower -> candidate， 发起选举
```plaintext
myTerm += 1
myRole = candidate
myVoteFor = self
issue Request Vote RPC to all other nodes in the cluster
```

candidate 持续为 candidate 状态, 直到以下任意一件事发生:
1. candidate 赢得了选举(收到过半的票数)，那么它成为了 leader
2. 集群中出现了 leader(收到其他节点的 rpc, 且 term 大于 candidate 的 term, 应该退回 follower)
3. 一定时间范围内仍旧没有 leader(选举超时, 可能因为网络分区长期没有收到其他节点回复投票, 退回 follower)

为避免**多个节点同时发起选举**, Raft提出，为每个选举定时器的选举超时时间设定为随机值。

由于它们的选举超时时间不同，所以总会有一个选举定时器先超时，当它发出 Request Vote RPC 时，只要它的任期比其他节点认为的任期要大，而且日志足够新, 那么其他节点就会投票给它，同时也会重置自己的选举定时器，这在很大程度上能够避免多个节点同时发起选举, 以及因为分裂投票而导致票选不出 leader 的情况发生。

#### 为什么需要过半(所有服务器数量的一半)票决？

Raft 引入过半票决的直接目的，是为了避免网络分区或者其他原因导致的脑裂(Split Brain)。

##### 脑裂(Split Brain)

什么是脑裂？举个例子？
当网络出现故障，将网络分割成两半，网络的两边独自运行，且不能访问对方，这通常被称为网络分区。==脑裂是指由于网络分区(Network Partition)等原因，集群中同时出现多个节点都认为自己是 Leader，并且都开始对外提供服务。==例如
```plaintext
C1 ---|--- S1(Primary)
      x(当网络断开时，S1认为自己是Primary; S2认为S1挂了，从而升级为Primary)
C2 ---|--- S2(Secondary)
```
两个互为副本的服务器同时对外提供服务，导致数据不一致，这就是脑裂。

在网络发生分区时，如果允许少数节点自行选举 leader，就可能同时出现多个 leader。

##### 过半票决

Raft 规定只有获得超过半数节点支持的 candidate 才能成为 leader。由于一个集群在任意时刻最多只能存在一个多数派，因此同一任期内最多只会产生一个 leader。

当网络分区发生时，只有包含多数节点的分区能够继续选举新的 leader 并对外提供服务，其余分区由于无法获得多数票，所以不会有新的 leader 诞生，从而避免了脑裂。

再者，当网络恢复后，旧 leader 会收到新 leader 的心跳，发现对方 term(任期号) 更高，也会自动降级为 follower。这也保证了一个集群在任意时刻最多只会存在一个有效的 leader。

#### lab 3: Part 3A
题外话: 这一部分我最开始花了大概两三天就搞定了, 但是之后我在实现日志复制的时候遇到了一些问题，导致了我花了很多时间去修改代码, 越改越乱, 改到最后连这块内容我都要重新修改。不过总体而言, 与 Part 3B 相比, Part 3A 的实现还是比较简单的。

接下来, 我会简单罗列一下我认为比较重要的几个点, 以及我踩过的坑。

首先, 就是很多人提到的选举超时重置的时机:
1. 当 follower 在一定时间内没有收到 leader 的心跳时, 它会认为 leader 挂了, 这时就需要重置心跳, 同时还要为此次选举随机设置一个选举的超时时间。(我设置的 follower 心跳是 150ms, 超时时间在 450~600 范围内, 仅供参考)
具体实现中, 每个节点都会有一个后台协程`ticker()`定期检查自己是不是 follower, 如果是, 就看是不是已经很长时间没有收到心跳了, 这些条件都满足的情况下, 它就应该发起选举。类似地, 如果检查自己是 candidate, 就特判一下本次选举是不是超时了……
2. 当 follower/candidate 收到投票请求时, 如果它们投出自己的一票, 那么也应该重置自己的心跳^[1]。
3. 收到 appendEntry rpc, 且对方的 term >= 自己的 term

[^1]: 个人的理解是，拉票环节可能是因为某些节点认为没有 leader，选举新的 leader 总要耗费一点时间的。而你既然投了票, 你就不应该在这段时间内捣乱(不重置自己的心跳, 就很有可能发起选举)
[^2]: 只有 leader 才有可能发起 appendEntry rpc, 那么如何区分这是一个过期的 leader 还是有效的 leader 呢？term 就是这个集群的逻辑钟, 只有对方比自己权威, 你才承认对方是你的 leader, 所以重置心跳

需要注意的是选举途中, 也可能超时, 以及选举途中可能受到来自其他节点的回复说, 它的 term 比你的term要大, 这说明对方是一个更新的 leader, 你要降级为 follower, 并且重置自己的心跳。

其次, 就是关于锁和并发的问题。

但凡是需要修改节点的状态, 都需要加锁。
但是在发送 rpc 请求之前, 你需要释放锁。原因在于 rpc 远端调用本质上是掩盖我们在不可靠网络上进行通信的事实, 我们也希望这个过程能够很快执行完成, 但是事实上网络通信会增加很多不确定性。
因此, 我们需要先释放锁, 然后再利用协程并发地发送 rpc 请求。

至于请求的结果这里, 我用到 go 语言的 channel 来实现接收(忘记参考的知乎上哪篇文章了)。尽管我认为这并不是一个好的做法, 不过它是一个行之有效的做法。

### 日志复制
论文中提到, term(任期号) 除了作为逻辑上的时钟之外, 还可以用于检测日志序列的不一致性。

一旦一个 log 被 leader 复制到过半的节点, 那么 leader 就会认为这个 log 可以提交(commit)了。提交的意思是说, 这个 log 所涉及的命令最终都会被所有的状态机执行。

#### 为什么 leader 需要将一个 log 复制到过半的节点才能提交这个操作?
试想一下, 如果 leader 不复制, 它只保证自己写完自己提交, 那么一旦 leader 挂了, 别的节点都不知道有这条日志, 结果就是原本互为副本的集群数据不一致。

所以, leader 需要将这个 log 复制给其他节点。

那么为什么过半即可?

原因在于当 leader 将这个 log 复制给过半节点之后, 即便 leader 此时崩溃, 新的 leader 也一定知道这条日志。毕竟 raft 规定, candidate 的日志只有足够新, 才有可能赢得选举成为新的 leader。

#### 日志是如何同步的？
raft 保证一个集群中会有一个强势且有效的 leader。 leader 通过心跳检测的回复来判定一个节点的日志是否存在不一致。
具体而言, leader 会定期向所有 follower 发送心跳(心跳相当于空的日志), 并等待 follower 回复。
follower 的回复要么成功, 要么失败。
成功则说明 follower 日志与 leader 日志一致, 失败则说明 follower 日志与 leader 日志不一致。

当存在不一致时, 论文这部分描述比较模糊。

个人的理解是, 当存在不一致时, follower 能够从请求中推断出是哪条日志不一致, 这条日志的任期号是多少, 与该任期号相同的第一条日志的位置。
然后 leader 收到 follower 的回复, 会根据回复的结果, 在下一次心跳中重试(立即重试应该是正确的做法, 不过因为心跳检测很快，所以下一次心跳检测重试也可以通过测试)。
具体实现中,

1. `sender.PrevLogIndex > len(receiver.log)`: 这种情况下, follower 日志中没有 sender 日志中指定的 prevLogIndex, 所以需要返回一个失败的回复。
`conflictTerm = none, conflictIndex = len(receiver.log)`。当 leader 将 `nextIndex[p]=max(1, conflictIndex)`时, 即表明验证 follower 的最后一条日志是否匹配。
2. `sender.PrevLogIndex <= len(receiver.log) && sender.PrevLogTerm != receiver.log[sender.PrevLogIndex].Term`: 这种情况下, follower 日志中有 sender 日志中指定的 prevLogIndex, 但是两者的任期号不一致。于是 follower可以在自己的日志中快速找到与该任期号相同的第一条日志的位置, 即 `conflictTerm = log[sender.PrevLogIndex].term, conflictIndex = 与该任期号相同的第一条日志的位置`。当 leader 收到回复后, 回先在自己的日志查找有没有这样一个冲突的 `conflictTerm`。如果没有, 那么 `nextIndex[p]=max(1, conflictIndex)`^[1]; 如果找到了, 那么 `nextIndex[p]=大于conflictTerm的第1个位置`^[2]。

[^1]: leader 的日志中完全没有这个任期号的任何日志，说明这个任期是在 leader 当选之前产生的，leader 对此一无所知。既然 leader 没有这个任期的日志，那 follower 在这个任期内的所有日志都是**"过时"的**（不可能被提交）

[^2]: leader 的日志中有这个任期号的日志，那么它选择跳到自己日志中该任期的最后一个位置之后，即 大于 conflictTerm 的第一个位置。这样设计的原因是: leader 确信自己在这个任期内的日志是完整的、权威的。

#### lab 3: Part 3B
题外话: 关于日志复制这部分实验, 我觉得比选主要复杂的多, 需要考虑的边界条件也比较多, 实现起来还是比较不容易的。这个实验需要自己写日志, 个人也是通过日志发现了一些奇怪的 bug， 找了很久才找到原因。

关于提交 commit: 可以参考 `ticker` 的思想， 令每个节点运行一个后台go协程定期检查自己的 `commitIndex` 和 `appliedIndex`, 如果 `commitIndex` 大于 `appliedIndex`, 则说明可以进行提交了。

再者关于日志不一致的搜索策略, 可以用二分查找, 因为 term 是单调递增的。

### 持久存储

#### 哪些状态需要持久化存储? 为什么?
论文中提到, `log, currentTerm, votedFor` 这三种数据需要持久化存储。

- `log` 被持久化存储的原因比较好理解, 因为这是唯一记录服务器状态的地方。服务器重启时, 需要根据 log 来恢复自己的状态信息。
- `votedFor`和`currentTerm`被持久化的原因是为了保证集群中只有 1 个有效的 leader。
举个例子, 如果不持久化 votedFor,
```plaintext
s0 s1 s2
```
s1 和 s2 都发起选举, 请求投票, s0 先收到 s1 的投票请求, 投给了 s1, 然后挂了重启, 这时收到 s2 的投票请求, s0 以为自己没投过票, 所以接着投给了 s2, 结果就是 s1 和 s2 都认为自己有了过半的票数, 它们都有可能成为 leader。

#### lab 3: Part 3C
这块没什么好说的, 相比前者实现较为简单, 没有通过的话只能多多打印 log 找一下 bug了

### 日志压缩

对于一个长期运行的服务器，永远记得所有的 raft 日志是不现实的。随着客户端请求不断增加，日志会持续增长，占用越来越多的磁盘空间; 节点重启时，还需要从第一条日志开始重放才能恢复状态机，恢复时间会越来越长。此外，当一个落后很久的 follower 重新加入集群时，leader 需要发送大量历史日志才能使其追赶到最新状态，网络和同步开销也会变得十分巨大。

为了解决这一问题，raft 引入了快照(Snapshot)机制，也称为日志压缩(log compaction)。

#### 快照
用一个快照来存储某个节点时服务器的状态信息, 进而对该节点之前的日志进行截断。

在这一部分, 快照记录了当前服务器的状态信息, 因此也需要持久化存储。

#### 如果一个 follower 落后 leader 很多, 怎么处理?
如果 leader 发现一个 follower 落后很多, 那么 leader 会向该 follower 发送一个快照。follower 通过这个快照来与 leader 保持同步。

#### 为什么需要快照？
这也很好理解, 因为随着运行的时间越来越长, 日志会占据越来越多的磁盘空间。所以一个想法就是， 定期将一个节点的状态存储进一个快照, 这样该节点包括之前的日志就不再被需要。

## 为什么 raft 要多数派?
原因是保证已提交的日志(还没有执行)不会因为 leader 挂了而丢失。
新的 leader 一定会从多数派中选出，它一定会含有那条日志。
#### lab 3: Part 3D
题外话: 具体实现上, 建议在开始写代码前先存一下, 这样出现问题还可以回溯到正确的一版。事实上, 每次对代码做出修改之前存一个副本都是一个很好的习惯。

关于这部分的话, 因为要对日志进行截断, 所以会有个偏移。
例如说原始的日志是 `0 1 2 3 4 5`， 我们将 `4` 之后的做一个快照, 这样日志就变成 `4 5`。
