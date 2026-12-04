---
title: 状态机DP
date: 2026-10-07 15:02:53
description: "以买卖股票系列问题（121、122、123、188、309、714）为线索，讲解如何用「状态机」对问题进行建模，把持有/未持有等状态及其转移抽象成图，统一解决不同约束（冷冻期、手续费、交易次数）下的股票买卖问题。"
tags:
  - dp
  - algorithm
categories:
  - algorithm
top_img: false
---
# 状态机DP
$$
\textbf{状态机DP}\begin{cases}
    122 买卖股票的最佳时机 II （不限制交易次数）\\
    309 买卖股票的最佳时机含冷冻期 \\
    714 买卖股票的最佳时机含手续费 \\
    188 买卖股票的最佳时机 IV （至多交易k次) \\
    变形题：恰好/至少交易k次 \\
    (k=1) 121 买卖股票的最佳时机 \\
    (k=2) 123 买卖股票的最佳时机 III 
    \end{cases}
$$

## 122 [买卖股票的最佳时机 II （不限制交易次数）](https://leetcode.cn/problems/best-time-to-buy-and-sell-stock-ii)

### 解题思路

定义状态： dfs(i, j) 表示在第 i 天结束时，是否持有股票时的最大利润。j=0 表示不持有股票，j=1 表示持有股票。

状态转移方程
$$
dfs(i, j) = \begin{cases}
\max(dfs(i - 1, 0), dfs(i - 1, 1) + prices[i - 1]),    \quad j = 0, \\
\max(dfs(i - 1, 1), dfs(i - 1, 0) - prices[i - 1]),    \quad j = 1,
\end{cases}
$$

记忆化搜索
```cpp
class Solution {
public:
    int maxProfit(vector<int>& prices) {
        int n = prices.size();
        vector<array<int, 2>> dp(n + 1, {-1, -1});
        auto dfs = [&](this auto && dfs, int i, int j) -> int {
            if (i == 0) {
                return j == 0 ? 0: INT_MIN / 2;
            }
            int& res = dp[i][j];
            if (res != -1) {
                return res;
            }
            if (j == 0) { // 当天结束时没有股票
                res = max(dfs(i - 1, 0), dfs(i - 1, 1) + prices[i - 1]);
            } else {
                res = max(dfs(i - 1, 1), dfs(i - 1, 0) - prices[i - 1]);
            }
            return res;
        };
        return dfs(n, 0);
    }
};
```
翻译成递推
$$
f[i][j] = \begin{cases}
\max(f[i - 1][0], f[i - 1][1] + prices[i - 1]),    \quad j = 0, \\
\max(f[i - 1][1], f[i - 1][0] - prices[i - 1]),    \quad j = 1,
\end{cases}
$$

由于 $i$ 依赖于 $i-1$ 时刻的状态，所以是正序遍历；

```cpp
class Solution {
public:
    int maxProfit(vector<int>& prices) {
        int n = prices.size();
        vector<array<int, 2>> f(n + 1, {0, 0});
        f[0][1] = INT_MIN / 2;
        for (int i = 1; i <= n; ++i) {
            f[i][0] = max(f[i-1][0], f[i-1][1]+prices[i-1]);
            f[i][1] = max(f[i-1][1], f[i-1][0]-prices[i-1]);
        }
        return f[n][0];  
    }
};
```

继续优化空间复杂度
```cpp
class Solution {
public:
    int maxProfit(vector<int>& prices) {
        int n = prices.size();
        int f0 = 0, f1 = INT_MIN / 2;
        int prev0 = 0, prev1 = 0;
        for (int i = 1; i <= n; ++i) {
            prev0 = f0;
            prev1 = f1;
            f0 = max(prev0, prev1+prices[i-1]);
            f1 = max(prev1, prev0-prices[i-1]);
        }
        return f0;  
    }
};
```

## 309 [买卖股票的最佳时机含冷冻期](https://leetcode.cn/problems/best-time-to-buy-and-sell-stock-with-cooldown)

卖出-冷冻期-买入

记忆化搜索
```cpp
class Solution {
public:
    int maxProfit(vector<int>& prices) {
        int n = prices.size();
        vector<array<int, 2>> dp(n + 1, {-1, -1});
        auto dfs = [&](this auto && dfs, int i, int j) -> int {
            if (i <= 0) {
                return j == 0 ? 0: INT_MIN / 2;
            }
            int& res = dp[i][j];
            if (res != -1) {
                return res;
            }
            if (j == 0) { 
                res = max(dfs(i - 1, 0), dfs(i - 1, 1) + prices[i - 1]);
            } else {
                // 在 第 i 天 买入股票，第 i - 1 天是冷冻期，不能卖出股票，所以 第 i - 1 天如果没有股票，第 i - 2 天也一定没有股票
                res = max(dfs(i - 1, 1), dfs(i - 2, 0) - prices[i - 1]);
            }
            return res;
        };
        return dfs(n, 0);
    }
};
```

## [188 买卖股票的最佳时机 IV （至多交易k次）](https://leetcode.cn/problems/best-time-to-buy-and-sell-stock-iv)

定义状态
$dfs(i, j, 0)$ 表示在第 $i$ 天结束时，还能至多交易 $j$ 次，且当前不持有股票的最大利润。
$dfs(i, j, 1)$ 表示在第 $i$ 天结束时，还能至多交易 $j$ 次，且当前持有股票的最大利润。
买入-卖出，算是交易 1 次。

状态转移方程
$$
dfs(i, j, 0) = 
\max(dfs(i - 1, j, 0), dfs(i - 1, j - 1, 1) + prices[i - 1]), \\
dfs(i, j, 1) = 
\max(dfs(i - 1, j, 1), dfs(i - 1, j, 0) - prices[i - 1]), 
$$

递归边界
$$dfs(\cdot, -1, \cdot)= -\infty$$

记忆化搜索
```cpp
class Solution {
public:
    int maxProfit(int k, vector<int>& prices) {
        int n = prices.size();
        vector<vector<array<int, 2>>> dp(n + 1, vector<array<int, 2>>(k + 1, {-1, -1}));
        auto dfs = [&](this auto&& dfs, int i, int j, int hold) -> int {
            if (j < 0) {
                return INT_MIN / 2; 
            }
            if (i <= 0) {
                return hold == 0 ? 0: INT_MIN / 2;
            }
            int& res = dp[i][j][hold];
            if (hold == 0) {
                res = max(dfs(i - 1, j, 0), dfs(i - 1, j - 1, 1) + prices[i - 1]);
            } else {
                res = max(dfs(i - 1, j, 1), dfs(i - 1, j , 0) - prices[i - 1]);
            }
            return res;
        };
        return dfs(n, k, 0);
    }
};
```

递推
$$
f[i][j][0] = 
\max(f[i - 1][j][0], f[i - 1][j - 1][1] + prices[i - 1]), \\
f[i][j][1] = 
\max(f[i - 1][j][1], f[i - 1][j][0] - prices[i - 1]), 
$$
思考一下取值范围
$$
i \in [1, n] \\
j \in [0, k]
$$
当 $j=0$ 时， $f[\cdot][-1][\cdot]$ 是非法状态，因此，我们需要在 $j=0$ 前面插入 $j=-1$ 这个非法状态
$$
f[i][j+1][0] = 
\max(f[i - 1][j+1][0], f[i - 1][j][1] + prices[i - 1]), \\
f[i][j+1][1] = 
\max(f[i - 1][j+1][1], f[i - 1][j+1][0] - prices[i - 1]), 
$$
得到边界条件
$$
f[\cdot][0][\cdot] = -\infty \\
f[0][j][0] = 0, \quad j >= 1 \\
f[0][j][1] = -\infty, \quad j >= 1 \\
$$
答案是 $f[n][k+1][0]$。

```cpp
class Solution {
public:
    int maxProfit(int k, vector<int>& prices) {
        int n = prices.size();
        vector<vector<array<int, 2>>> f(n + 1, vector<array<int, 2>>(k + 2, {0, 0}));
        // 初始化
        for (int i = 0; i < n + 1; ++i) { // j == 0
            f[i][0][0] = INT_MIN / 2;
            f[i][0][1] = INT_MIN / 2;
        }
        for (int j = 1; j < k + 2; ++j) { // j >= 1, i == 0
            f[0][j][0] = 0;
            f[0][j][1] = INT_MIN / 2;
        }
        // 递推
        for (int i = 1; i <= n; ++i) {
            for (int j = 0; j <= k; ++j) {
                f[i][j+1][0] = max(f[i-1][j+1][0], f[i-1][j][1] + prices[i-1]);
                f[i][j+1][1] = max(f[i-1][j+1][1], f[i-1][j+1][0] - prices[i-1]);
            }
        }
        return f[n][k+1][0];
    }
};
```

空间优化
```cpp
class Solution {
public:
    int maxProfit(int k, vector<int>& prices) {
        int n = prices.size();
        vector<array<int, 2>> f(k + 2, {0, 0});
        // 初始化 
        // j == 0
        f[0][0] = INT_MIN / 2;
        f[0][1] = INT_MIN / 2;
        for (int j = 1; j < k + 2; ++j) { // j >= 1, i == 0
            f[j][0] = 0;
            f[j][1] = INT_MIN / 2;
        }
        int prev = 0;
        // 递推
        for (int i = 1; i <= n; ++i) {
            for (int j = 0; j <= k; ++j) {
                prev = f[j+1][0];
                f[j+1][0] = max(f[j+1][0], f[j][1] + prices[i-1]);
                f[j+1][1] = max(f[j+1][1], prev - prices[i-1]);
            }
        }
        return f[k+1][0];
    }
};
```
### 变形题 恰好/至少交易k次

树形DP
