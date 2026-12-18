---
title: C++ 语法笔记：std::array、sort 自定义排序与 lambda
date: 2026-08-10 10:29:11
description: "C++ 语法细节笔记，覆盖 std::array 固定数组的初始化、sort 自定义排序的 lambda 写法等实用技巧，帮助厘清日常编码中容易混淆的语法点。"
permalink: "2026/08/10/notes/cpp/20260531_cpp语法相关/"
tags:
  - cpp
categories:
  - cpp
top_img: false
---
# `array` (cpp14引入)如何申请固定大小的数组并初始化？

`std::array` 是**固定大小**的栈上数组（必须在**编译期确定大小**）。

```cpp
array<int, 5> arr = {}; // 空列表执行零初始化
int arr[9] = {}; // 普通数组执行零初始化
// 如果不零初始化的话，默认初始化的值是不确定的，可能是垃圾值
```

```C++
vector<int> path;
path.reserve(10);

cout << path.size();     // 0
cout << path.capacity(); // 至少为 10
```

`reserve(n)` 的作用是：提前分配至少能够容纳 n 个元素的内存，但不增加 vector 的元素数量，也不初始化元素。

# `sort` 自定义排序的方法
1. `lambda` 表达式
```cpp
sort(v.begin(), v.end(), [](int a, int b) -> bool { 
		return a < b; 
	}
);
```
2. 自定义函数
```cpp
bool cmp(int a, int b) { 
	return a > b;
}
sort(v.begin(), v.end(), cmp);
```

3. 仿函数(函数对象)
```cpp
class Cmp { 
	bool operator()(int a, int b) { 
		return a < b; 
	} 
}; 
sort(v.begin(), v.end(), Cmp());
```

# lambda 表达式在使用时有哪些注意事项？
值捕获时，被捕获的变量是在Lambda表达式被创建时捕获，而非被调用时捕获。

C++11
```cpp
function<void(int, int)> dfs = [&](int x, int depth) {
	\\ 函数体
};
dfs(0, 0);
```

`function`是通用容器，内部是虚函数/间接跳转封装，存在运行时开销。

`C++17`递归 `lambda`语法。
```cpp
[捕获](this auto&& 自身引用， 参数...) -> 返回类型 {函数体}
auto dfs = [&](this auto&& dfs, int x, int depth) }
	dfs(x, depth);
```

`C++17`设计不完善，原因是如果不声明返回类型，那么编译器需要读完函数体才能进行类型推导。但是函数体内部又要递归调用`dfs`。
所以使用时如果存在**递归调用**，注意提前声明好返回类型。

`C++20`
```cpp
auto dfs = [&](auto&& dfs, int x, int depth) {
	dfs(dfs, x, depth);
};
dfs(dfs, 0, 0);
```


# cpp语法相关
## std::function
本质是函数包装器，内部存一个可调用的对象，对外提供统一的接口实现，底层:
- 缓冲区(小对象优化，捕获少的，直接放在这里，多的就堆上开辟)
- 存3个函数指针(invoke、clone、destroy)
- invoke负责调用对象

调用路径为`std::function::operator()` → 调用 invoke 指针 → invoke 再去调用 lambda 的 `operator()`
所以存在间接调用开销。

## lambda函数
本质是编译器自动生成了一个匿名的类，重载了operator()，被捕获的变量，成为这个类的成员变量
