---
title: 树形DP
date: 2026-10-07 15:02:52
description: "围绕「树的直径」这一经典问题，覆盖二叉树最大深度（104）、边权型直径（543）、点权型最大路径和（124）等题目，讲解如何在树上做后序遍历式动态规划，从子树向上合并信息。"
tags:
  - dp
  - algorithm
categories:
  - algorithm
top_img: false
---
# 树形DP

$$
\begin{equation*}
\textbf{树的直径}
\begin{cases}
  \text{二叉树}
  \begin{cases}
    \text{复习 104 二叉树的最大深度} \\
    \text{边权型 543 二叉树的直径} \\
    \text{点权型 124 二叉树中的最大路径和}
  \end{cases} \\
  \text{一般树}
  \begin{cases}
    \text{一般树的性质} \\
    \text{1245 树的直径} \\
    \text{2246 相邻字符不同的最长路径}
  \end{cases}
\end{cases}
\end{equation*}
$$

### [104 二叉树的最大深度](https://leetcode.cn/problems/maximum-depth-of-binary-tree)

$$
\text{整棵树的最大深度}=
  \max{\text{(左子树的最大深度)}, \text{(右子树的最大深度)}}+1
$$

### [543 二叉树的直径](https://leetcode.cn/problems/diameter-of-binary-tree)

二叉树的 **直径** 是指树中任意两个节点之间最长路径的 **长度** 。这条路径可能经过也可能不经过根节点 `root` 。
两节点之间路径的 **长度** 由它们之间边数表示。

#### 解题思路
从一个叶子节点出发，在某个 **节点** 处 **拐弯**，向下到达另一个叶子节点。
枚举每个节点，假设该节点是拐弯点，
$$
\text{该节点的直径}=\text{左子树的最长链} + \text{右子树的最长链} + 2$$
注：$+2$ 表示该节点的两条边。
因此，返回给父节点的是该节点的最长链。
$$
\text{该节点的最长链}=\max{\text{(左子树的最长链)}, \text{(右子树的最长链)}}+1
$$
```cpp
class Solution {
public:
    int diameterOfBinaryTree(TreeNode* root) {
        int ans = 0;
        auto dfs = [&](this auto&& dfs, TreeNode* root) -> int {
            if (root == nullptr) {
                return -1; // 思考：这里为什么返回 -1？
            }
            int l = dfs(root->left);
            int r = dfs(root->right);
            ans = max(ans, l + r + 2); // root 是叶子节点时，刚好返回 0
            return max(l, r) + 1; // root 是叶子节点时，刚好返回 0
        };
        dfs(root);
        return ans;
    }
};
```
- 时间复杂度：$O(n)$
- 空间复杂度：$O(n)$

### [124 二叉树中的最大路径和](https://leetcode.cn/problems/binary-tree-maximum-path-sum)

#### 解题思路
具体思路同上。
枚举每个节点，假设该节点是拐弯点，

$$
\text{该节点的最大路径和}=\\
\max\text{(左子树的最大链和, 0)} + \max\text{(右子树的最大链和, 0)} + \text{该节点的权值}
$$
同理，返回给父节点的是该节点的最大链和。
$$
\text{该节点的最大链和}=\max\text{(}\max\text{(左子树的最大链和}, \text{右子树的最大链和)}, 0\text{)}+ \text{该节点的权值}
$$
```cpp
class Solution {
public:
    int maxPathSum(TreeNode* root) {
        int ans = -INT_MAX;
        auto dfs = [&](this auto&& dfs, TreeNode* root) -> int {
            if (root == nullptr) {
                return 0;
            }
            int l_val = dfs(root->left);
            int r_val = dfs(root->right);
            ans = max(ans, max(l_val, 0) + max(r_val, 0) + root->val);
            return max(max(l_val, r_val), 0) + root->val; // 经过该节点的最大链和
        };
        dfs(root);
        return ans;
    }
};
```
- 时间复杂度：$O(n)$
- 空间复杂度：$O(n)$

### [1245 树的直径](https://leetcode.cn/problems/tree-diameter)

### [2246 相邻字符不同的最长路径](https://leetcode.cn/problems/longest-path-with-different-adjacent-characters)

**邻居**：如果两个点x和y之间有边相连，那么称x是y的邻居，y是x的邻居。
- 在二叉树中，一个节点至多有3个邻居，分别是它的左子节点、右子节点和父节点。
- 在一般树中，邻居的个数不定，需要用`for`循环依次枚举它的邻居。

#### 解题思路
针对一般树，找最长路径。
- 思路一：以当前节点x为根节点，遍历x的子树，记录下来，排序，取最大的两个。
- 思路二：遍历x的子树的同时维护最长长度=最长+次长。

```cpp
class Solution {
public:
    int longestPath(vector<int>& parent, string s) {
        int n = parent.size();
        vector<vector<int>> adj_table(n, vector<int>()); // 邻接表
        for (int i = 1; i < n; ++i) { // parent[0]=-1
            adj_table[parent[i]].push_back(i);
        }
        int ans = 0;
        // dfs(i) 表示 以当前节点 i 为起点向下延伸的最长路径
        auto dfs = [&](this auto&& dfs, int x) -> int {
            int x_len = 0;
            int y_len = 0;
            // 遍历 x 的 所有儿子
            for (int y: adj_table[x]) {
                y_len = dfs(y) + 1;
                if (s[x] != s[y]) { // 相邻节点不能有相同字符
                    ans = max(ans, x_len + y_len);
                    x_len = max(x_len, y_len); // 维护最大链长
                }
            }
            return x_len; // 当 x 为叶子节点时，链长为 0
            // x_len 以当前节点 i 为起点向下延伸的最大链长
            // ans 枚举每个当前节点 i ，假设是拐弯的节点，求最大链长
        };
        dfs(0);
        return ans + 1; // ans 是路径个数(边的个数)，ans + 1 是节点个数
    }
};
```


$$
\textbf{树上最大独立集}
\begin{cases}
    \text{二叉树 337 打家劫舍} \\
    \text{一般树 没有上司的舞会}
\end{cases}
$$

**最大独立集** 需要从图中选择尽量多的点，使这些点互不相邻。

### [337 打家劫舍 III](https://leetcode.cn/problems/house-robber-iii)

#### 解题思路
分类讨论
- 选根节点，左/右儿子都不能选
- 不选根节点，左/右儿子可以选，也可以不选

对于每个节点，都有两种状态：选或不选。
状态转移方程
$$
\begin{cases}
    \text{选} = \text{左子不选} + \text{右子不选} + \text{当前节点值} \\
    \text{不选} = \max\text{(左选，左不选)} + \max\text{(右选，右不选)}
\end{cases}
$$
```cpp
class Solution {
public:
    int rob(TreeNode* root) {
        auto dfs = [&](this auto&& dfs, TreeNode* root) -> pair<int, int> {
            if (root == nullptr) {
                return {0, 0}; 
            }
            auto [l_rob, l_not_rob] = dfs(root->left);
            auto [r_rob, r_not_rob] = dfs(root->right);
            int rob = l_not_rob + r_not_rob + root->val;
            int not_rob = max(l_rob, l_not_rob) + max(r_rob, r_not_rob);
            return {rob, not_rob};
        };
        auto [rob, not_rob] = dfs(root);
        return max(rob, not_rob);
    }
};
```
</details>
- 时间复杂度：$O(n)$
- 空间复杂度：$O(n)$

推广到一般树：[没有上司的舞会](https://www.luogu.com.cn/problem/P1352)

$$
\begin{cases}
\text{选} = \sum\text{不选子节点} + 当前节点值 \\
\text{不选} = \sum\text{(选子节点，不选子节点)}
\end{cases}
$$


```cpp
#include <bits/stdc++.h>
using namespace std;
int main() {
    int n = 0;
    cin >> n;
    vector<int> nums(n, 0);
    for (int i = 0; i < n; ++i) {
        cin >> nums[i]; // 快乐指数
    }
    vector<vector<int>> adj_table(n + 1, vector<int>()); // 邻接表
    vector<bool> has_father(n, false);
    int l = 0, k = 0;
    while (cin >> l >> k) {
        adj_table[k].push_back(l);
        has_father[l - 1] = true;
    }
    // 找到根节点
    int root = 0;
    for (int i = 0; i < n; ++i) {
        if (!has_father[i]) {
            root = i + 1;
        }
    }
    auto dfs = [&](this auto&& dfs, int x) -> pair<int, int> {
        int take_x = nums[x - 1], no_take_x = 0;
        for (int y: adj_table[x]) {
            auto [take_y, no_take_y] = dfs(y);
            take_x += no_take_y;
            no_take_x += max(take_y, no_take_y);
        }
        return {take_x, no_take_x};
    };
    int ans = 0;
    auto [take, no_take] = dfs(root);
    ans = max(take, no_take);
    cout << ans << endl;
    return 0;
}
```

### [968 监控二叉树](https://leetcode.cn/problems/binary-tree-cameras)

#### 解题思路
选/不选
1. 选，在当前节点安装摄像头
2. 不选，在它的父节点安装摄像头
3. 不选，在它的左/右子节点安装摄像头

定义状态
<font color="blue">蓝色：安装摄像头</font>
<font color="yellow">黄色：不安装摄像头，且它的父节点安装摄像头</font>
<font color="red">红色：不安装摄像头，且它的至少一个子节点安装摄像头</font>

分类讨论
子树根节点为蓝色，左/右子节点可以是蓝色、黄色、红色
$$
\textbf{蓝色}=\min{(左蓝、左黄、左红)} + \min{(右蓝、右黄、右红)} + 1
$$

子树根节点为黄色，左/右子节点可以是蓝色或者红色

$$
\textbf{黄色}=\min{(左蓝、左红)} + \min{(右蓝、右红)}
$$

子树根节点为红色，左/右子节点至少有一个是蓝色，另一个可以是蓝色或者红色

$$
\textbf{红色}=\min{\text{(左蓝+右红}, \text{左蓝+右蓝}， \text{左红+右蓝)}}
$$

对于根节点，只能选蓝色或者红色，所以
$$
ans = \min{\text{(蓝色}, \text{红色)}}
$$

递归边界
- 空节点不能装摄像头，蓝色为 $\infty$，表示非法状态
- 空节点不需要监控，黄色和红色为 $0$^[1]

[^1]: 这里的值可以理解为子节点的最小监控摄像头数量

### 变形题1

在节点 $x$ 安装摄像头，需要花费 $cose[x]$
求监控所有节点的最小花费

### 变形题2 [P2458 保安站岗](https://www.luogu.com.cn/problem/P2458)

针对一般树，如果根节点为红色，要求子节点至少有一个是蓝色。
$$
\min{(\text{蓝1，红1})}+\min{(\text{蓝2，红2})}+\min{(\text{蓝3，红3})}
$$
$$
\min(5,2)+\min(7,6)+\min(5,1)
$$
当红色都比蓝色小时，如何保证至少选择一个蓝色儿子呢？

要改一个 **蓝色-红色** 最小的儿子。

因此，得到：
$$
红色=黄色+max(0, \min(蓝1-红1，蓝2-红2，蓝3-红3))
$$
单调栈
背包问题
