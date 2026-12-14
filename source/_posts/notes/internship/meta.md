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

