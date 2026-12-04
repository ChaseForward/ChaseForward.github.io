---
title: 区间DP
date: 2026-07-16 09:11:09
description: "以「最长回文子序列」等经典题目切入，讲解区间动态规划的核心套路——「选或不选」、从两侧向内缩小问题规模，定义 dfs(i,j) 表示区间 [i,j] 的最优解，并演示如何把问题转化为最长公共子序列或直接做区间递推求解。"
tags:
  - dp
  - algorithm
categories:
  - algorithm
top_img: false
---
# 区间DP

## [最长回文子序列](https://leetcode-cn.com/problems/longest-palindromic-subsequence/)

### 解题思路
思路1：由于回文子序列的定义，所以可以求 $s$ 和 $s-reversed$ 的最长公共子序列
如,s = "eacbba"，最长回文子序列为 "abba"
s_reversed = "abbcae", 它和 s 的最长公共子序列为 "abba"

思路2：选或不选，从两侧向内缩小问题规模

定义 dfs(i,j) 表示从 s[i] 到 s[j] 的最长回文子序列长度。
$$
dfs(i, j) = \begin{cases} dfs(i + 1, j - 1) + 2, \quad s[i] = s[j] \\
  max(dfs(i + 1, j), dfs(i, j - 1)), \quad s[i] \neq s[j]
\end{cases}
$$

递归边界
$$
dfs(i, i) = 1 \\
dfs(i+1, i) = 0 
$$

递归入口
$$
dfs(0, n-1)
$$

记忆化搜索
```cpp
class Solution {
public:
    int longestPalindromeSubseq(string s) {
        int n = s.length();
        vector<vector<int>> dp(n, vector<int>(n, -1));
        auto dfs = [&](this auto&&dfs, int i, int j) -> int {
            if (i > j) {
                return 0;
            }
            if (i == j) {
                return 1;
            }
            int& res = dp[i][j];
            if (res != -1) {
                return res;
            }
            if (s[i] == s[j]) {
                return res = dfs(i + 1, j - 1) + 2;
            }
            return res = max(dfs(i + 1, j), dfs(i, j - 1));
        };
        return dfs(0, n - 1);
    }
};
```
- 时间复杂度：$O(n^2)$
- 空间复杂度：$O(n^2)$

翻译成递推
$$
f[i][j]=\begin{cases} 0 \quad i > j \\
1 \quad i = j \\
f[i + 1][j - 1] + 2 \quad s[i] = s[j] \\
max(f[i + 1][j], f[i][j - 1]) \quad s[i] \neq s[j]
\end{cases}
$$

循环顺序
关于 $i$, 由于 $i$ 依赖于 $i+1$, 所以 $i$ 要倒序枚举；
关于 $j$, 由于 $j$ 依赖于 $j-1$, 所以 $j$ 要正序枚举；

迭代做法
```cpp
class Solution {
public:
    int longestPalindromeSubseq(string s) {
        int n = s.length();
        vector<vector<int>> f(n, vector<int>(n, 0));
        for (int i = n - 1; i >= 0; --i) {
            f[i][i] = 1; // i < j 才需要递归
            for (int j = i + 1; j < n; ++j) {
                if (s[i] == s[j]) {
                    f[i][j] = f[i + 1][j - 1] + 2;
                } else {
                    f[i][j] = max(f[i + 1][j], f[i][j - 1]);
                }
            }
        }
        return f[0][n - 1];
    }
};
```
- 时间复杂度：$O(n^2)$
- 空间复杂度：$O(n^2)$


空间优化
```cpp
class Solution {
public:
    int longestPalindromeSubseq(string s) {
        int n = s.length();
        vector<int> f(n, 0);
        for (int i = n - 1; i >= 0; --i) {
            f[i] = 1; // i < j 才需要递归
            int prev = 0; // f[i+1][j-1]
            for (int j = i + 1; j < n; ++j) {
                int temp = f[j];
                if (s[i] == s[j]) {
                    f[j] = prev + 2;
                } else {
                    f[j] = max(f[j], f[j - 1]);
                }
                prev = temp;
            }
        }
        return f[n - 1];
    }
};
```


## [多边形三角剖分的最低得分](https://leetcode-cn.com/problems/minimum-score-triangulation-of-polygon/)

状态机DP
