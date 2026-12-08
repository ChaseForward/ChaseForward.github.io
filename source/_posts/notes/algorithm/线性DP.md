---
title: 线性DP
date: 2026-10-07 15:02:53
description: "以「最长公共子序列」为例，运用回溯三问分析「选或不选」，推导出线性 DP 的状态定义与转移方程，是理解动态规划从暴力回溯到递推优化的典型范例。"
tags:
  - dp
  - algorithm
categories:
  - algorithm
top_img: false
---
# 线性DP
## [最长公共子序列](https://leetcode.cn/problems/longest-common-subsequence)

### 解题思路
考虑最后一对字母 $x$ 和 $y$，选或不选。

回溯三问：
- 当前操作：$s$ 的第 $i$ 个字符 和 $t$ 的第 $j$ 个字符 选或不选
- 当前的子问题：$s$ 的前 $i$ 个字符和 $t$ 的前 $j$ 个字符的最长公共子序列
- 下一个子问题：
   - $s$ 的前 $i-1$ 个字符和 $t$ 的前 $j$ 个字符的最长公共子序列
   - $s$ 的前 $i$ 个字符和 $t$ 的前 $j-1$ 个字符的最长公共子序列
   - $s$ 的前 $i-1$ 个字符和 $t$ 的前 $j-1$ 个字符的最长公共子序列

状态转移方程
$$
dfs(i, j) = \begin{cases}
    \max(dfs(i - 1, j), dfs(i, j - 1)), dfs(i-1, j-1) + 1)    \quad s[i] = t[j], \\
    \max(dfs(i - 1, j), dfs(i, j - 1))    \quad s[i] \neq t[j], 
    \end{cases}
$$

问题1：在 $s[i]=t[j]$ 时，我们需要考虑只选 $x$ 或 $y$ 的情况吗？
不需要

问题2：在 $s[i]\neq t[j]$ 时，我们需要考虑都不选的情况吗？
不需要

递归实现
```cpp
class Solution {
public:
    int longestCommonSubsequence(string text1, string text2) {
        int m = text1.length();
        int n = text2.length();
        vector<vector<int>> dp(m + 1, vector<int>(n + 1, -1));
        // dfs(i, j) 表示s前i个字符和t前j个字符的LCS
        auto dfs = [&](this auto&& dfs, int i, int j) -> int {
            if (i <= 0 || j <= 0) {
                return 0;
            }
            int& res = dp[i][j];
            if (res != -1) {
                return res;
            }
            if (text1[i - 1] == text2[j - 1]) {
                res = dfs(i - 1, j - 1) + 1;
            } else {
                res = max(dfs(i - 1, j), dfs(i, j - 1));
            }
            return res;
        };
        return dfs(m, n);
    }
};
```

$$
f[i][j] = \begin{cases}
    f[i - 1][j - 1] + 1,    \quad s[i] = t[j], \\
    \max(f[i - 1][j], f[i][j - 1])    \quad s[i] \neq t[j], 
    \end{cases} \\
i \in [0, m - 1], j \in [0, n - 1]
$$

$$
f[i+1][j+1] = \begin{cases}
    f[i][j ] + 1,    \quad s[i] = t[j], \\
    \max(f[i][j+1], f[i+1][j])    \quad s[i] \neq t[j], 
    \end{cases}
$$

迭代实现
```cpp
class Solution {
public:
    int longestCommonSubsequence(string text1, string text2) {
        int m = text1.length();
        int n = text2.length();
        // i in {0, m} j in {0, n}
        vector<vector<int>> f(m + 1, vector<int>(n + 1, 0));
        for (int i = 1; i <= m; ++i) {
            for (int j = 1; j <= n; ++j) {
                if (text1[i - 1] == text2[j - 1]) {
                    f[i][j] = f[i-1][j-1] + 1;
                } else {
                    f[i][j] = max(f[i - 1][j], f[i][j - 1]);
                }
            }
        }
        return f[m][n];
    }
};
```
优化空间复杂度
```cpp
class Solution {
public:
    int longestCommonSubsequence(string text1, string text2) {
        int m = text1.length();
        int n = text2.length();
        // i in {0, m} j in {0, n}
        vector<int> f(n + 1, 0);
        for (int i = 1; i <= m; ++i) {
            int prev = 0;
            for (int j = 1; j <= n; ++j) {
                int temp = f[j];
                if (text1[i - 1] == text2[j - 1]) {
                    f[j] = prev + 1;
                } else {
                    f[j] = max(f[j], f[j - 1]);
                }
                prev = temp;
            }
        }
        return f[n];
    }
};
```

## [编辑距离](https://leetcode.cn/problems/edit-distance)
### 解题思路
删除1个字母，相当于去掉 $s[i]$;
插入1个字母，相当于在 $s$ 中插入一个和 $t[j]$一样的，可以看做去掉 $t[j]$;

$$
dfs(i, j) = 
\begin{cases}
    dfs(i-1, j-1) \quad s[i] = t[j], \\
    \min\left(
        dfs(i-1,j)\underset{\text{删除}}{\uparrow}, \\
        dfs(i,j-1)\underset{\text{插入}}{\uparrow}, \\
        dfs(i-1,j-1)\underset{\text{替换}}{\uparrow} 
    \right) + 1 \quad s[i] \neq t[j]
\end{cases}
$$

```cpp
class Solution {
public:
    int minDistance(string word1, string word2) {
        int m = word1.length();
        int n = word2.length();
        vector<vector<int>> dp(m, vector<int>(n, -1));
        auto dfs = [&](this auto&& dfs, int i, int j) -> int {
            if (i < 0) {
                return j + 1; // 0-j 的字符串长度为 j + 1
            }
            if (j < 0) {
                return i + 1;
            }
            int& res = dp[i][j];
            if (word1[i] == word2[j]) {
                res = dfs(i - 1, j - 1);
            } else {
                res = min(min(dfs(i - 1, j), dfs(i, j - 1)), dfs(i - 1, j - 1)) + 1;
            }
            return res;
        };
        return dfs(m - 1, n - 1);
    }
};
```

翻译成递推
$$
f[i][j] = 
\begin{cases}
    f[i-1][j-1] \quad s[i] = t[j], \\
    \max\left(
        f[i-1][j]\underset{\text{删除}}{\uparrow}, \\
        f[i][j-1]\underset{\text{插入}}{\uparrow}, \\
        f[i-1][j-1]\underset{\text{替换}}{\uparrow} 
    \right) + 1 \quad s[i] \neq t[j]
\end{cases}
$$

$$
i \in [0, m) \\
j \in [0, n) \\
$$
当 $i=0$ 时，有 $f[-1][-1]$ 这种状态，因此，不妨整体向右平移1，得到：
$$
f[i+1][j+1] = 
\begin{cases}
    f[i][j] \quad s[i] = t[j], \\
    \max\left(
        f[i][j+1]\underset{\text{删除}}{\uparrow}, \\
        f[i+1][j]\underset{\text{插入}}{\uparrow}, \\
        f[i][j]\underset{\text{替换}}{\uparrow} 
    \right) + 1 \quad s[i] \neq t[j]
\end{cases}
$$

```cpp
class Solution {
public:
    int minDistance(string word1, string word2) {
        int m = word1.length();
        int n = word2.length();
        vector<vector<int>> f(m + 1, vector<int>(n + 1, 0));
        // 初始化
        for (int i = 0; i <= m; ++i) {
            f[i][0] = i;
        }
        for (int j = 0; j <= n; ++j)  {
            f[0][j] = j;
        }
        // 递推
        for (int i = 0; i < m; ++i) {
            for (int j = 0; j < n; ++j) {
                if (word1[i] == word2[j]) {
                    f[i+1][j+1] = f[i][j];
                } else {
                    f[i+1][j+1] = min(min(f[i][j+1], f[i+1][j]), f[i][j]) + 1;
                }
            }
        }
        return f[m][n];
    }
};
```

## [最长递增子序列](https://leetcode.cn/problems/longest-increasing-subsequence)

### 解题思路
思路1：回溯

为什么会想到回溯？

因为子序列是原数组的一个子集，因此这是一种 **子集型回溯** 问题。
对于 **子集型回溯** 问题，我们一般有两种思路：
1. 选或不选
2. 枚举选哪个

对于 1. 选或不选，举个例子 $[1,6,7,2,4,5,3]$，假设我们从后往前，倒着思考，我们选择了 $3$，那么以 $3$ 结尾的合法的上一个数字是选择 $2$，$4$ 不能选， $5$ 也不能选。
因为要和 $3$ 比较大小，所以 $dfs(i)$ 需要知道上一个数字的下标。

对于 2. 枚举选哪个，我们可以直接枚举前面比 $3$ 小的数字，作为子序列的倒数第 $2$ 个数字，因此只需要知道当前所选的数字下标。

回溯三问：
1. 子问题？ 以 $nums[i]$ 结尾的最长递增子序列的长度
2. 当前操作 枚举 $nums[j], j \in [0, i - 1] \&\& nums[j] < nums[i]$
3. 下一个子问题 以 $nums[j]$ 为结尾的最长递增子序列的长度

$$
dfs(i) = \max(dfs(j)) + 1, \quad j \in [0, i - 1] \&\& nums[j] < nums[i]
$$

枚举选哪个
```cpp
class Solution {
public:
    int lengthOfLIS(vector<int>& nums) {
        // 枚举选哪个
        int n = nums.size();
        vector<int> dp(n, -1);
        // dfs(i) 表示以 nums[i] 为结尾的最长递增子序列的长度
        auto dfs = [&](this auto&& dfs, int i) -> int {
            // if (i < 0) {
            //     return 0;
            // }
            int& res = dp[i];
            if (res != -1) {
                return res;
            }
            res = 0;
            for (int j = 0; j < i; ++j) { // 尝试所有可能，选择一个回溯
                if (nums[j] < nums[i]) {
                    res = max(res, dfs(j));
                }
            }
            return res = res + 1;
        };
        int ans = 0;
        for (int i = 0; i < n; ++i) {
            ans = max(ans, dfs(i));
        }
        return ans;
    }
};
```
- 时间复杂度：状态个数 * 单个状态的计算时间 = $O(n^2)$
- 空间复杂度：$O(n)$

改成递推
$$
f(i) = \max(f(j)) + 1, \quad i \in [0, n) \&\&j \in [0, i - 1] \&\& nums[j] < nums[i]
$$

```cpp
class Solution {
public:
    int lengthOfLIS(vector<int>& nums) {
        // 枚举选哪个
        int n = nums.size();
        vector<int> f(n, 0);
        int ans = 0;
        for (int i = 0; i < n; ++i) {
            for (int j = 0; j < i; ++j) {
                if (nums[j] < nums[i]) {
                    f[i] = max(f[i], f[j]);
                }
            }
            f[i] += 1;
            ans = max(ans, f[i]);
        }
        return ans;
    }
};
```

暴力回溯：会计算许多重复子问题。对于  $[1,6,7,2,4,5,3]$ 这样一个例子，你从 $3$ 递归到 $2$，你从 $5$ 也可以递归到 $2$，对于此类重复的子问题，可以进一步采用 **动态规划** 来优化。

记忆化搜索就是动态规划的一种自顶向下的实现方式。

思路3
把数组排序去重后，它的任意一个子序列必然是递增子序列，因此将其和原数组计算最长公共子序列，记得到最长递增子序列。

如 $nums=[1,3,3,2,4]$

排序去重后 $nums=[1,2,3,4]$

最长递增子序列为 $[1, 2, 4]$ 或者 $[1, 3, 4]$。

区间DP
