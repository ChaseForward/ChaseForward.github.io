---
title: meta
date: 2026-12-14 02:42:30
tags:
  - algorithm
categories:
  - notes
top_img: false
---
# `meta`的可观测性问题
## 问题重述
meta client(Graph/Store)掉线时，meta Server日志只有client id，但是无法定位是哪个机器上的哪个Graph/Store进程掉线

### 1. 恢复现场
![](<attachments/Pasted image 20260901142656.png>)
![](<attachments/Pasted image 20260901142725.png>)

查看meta Server日志，发现只有client id，无法定位是哪台机器上的Graph/Store进程掉线。
### 2. 解决思路
1. client 在请求时，上报自己的身份(role: graph/store?)
2. client 注册后，server 记下 client 的 IP 地址。
### 3.  结果
![](<attachments/Pasted image 20260901181400.png>)
Store连接->断开->连接，可以看到meta Server日志能够正常显示client所扮演的角色以及服务器的IP地址。
![](<attachments/Pasted image 20260901181439.png>)

# 讲一下`meta`是如何通过`etcd`成为`leader`的吧

`meta`启动后，先要通过`grpc`和`etcd`建立连接，申请**租约**(一个`id`，以后写入的`key value`都挂到这个租约上。
然后每个`meta`都监听`leader`这个键被删除这个事件。
租约的作用是保活，`meta`需要在租约到期之前向`etcd`发请求，重置租约过期的时间。
然后`meta`向`etcd`注册自己，写`key(租约的id号) value(ip地址：端口号)`，表明自己是谁。
做完这之后，`meta`向`etcd`发起一个事务请求：
先检查`etcd`有没有一个叫做`leader`的键，如果没有，我就写入。这一步是抢锁。
抢锁成功后`meta`正式对外提供服务。


