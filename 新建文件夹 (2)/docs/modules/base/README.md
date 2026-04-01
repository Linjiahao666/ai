---
module: vs/base
title: 基础工具库
scope: src/vs/base/
version: 1.0.0
lastUpdated: 2026-04-01
status: draft
tags: [utility, lifecycle, event, observable, async, uri, collections]
---

# 基础工具库 (vs/base)

## 概述

`vs/base` 是 VS Code 的**基础工具层**，提供零外部依赖的跨平台基础抽象，包括生命周期管理（Disposable）、事件系统（Event/Emitter）、响应式编程（Observable）、异步工具（CancellablePromise）、URI 解析、集合类型等核心基础设施。所有上层模块（platform、editor、workbench、code、server）均依赖本层。

本模块不包含任何业务逻辑，不依赖其他 VS Code 层级。所有 `common/` 下的代码可在浏览器、Node.js 和 Electron 环境中使用。

## 架构设计

```
┌─────────────────────────────────────────────────────────────┐
│  Public API Surface: Common Abstractions + Platform Wrappers │
├───────────────────────┬─────────────────────┬────────────────┤
│     common/           │      browser/       │     node/      │
│  (Platform-agnostic)  │  (DOM/Web APIs)     │  (Node.js APIs)│
├───────────────────────┴─────────────────────┴────────────────┤
│  parts/                                                       │
│  (ipc/, sandbox/, storage/ — 模块化可选组件)                  │
└─────────────────────────────────────────────────────────────┘
```

1. **common/** — 跨平台核心抽象层，零外部依赖。职责：生命周期管理、事件系统、响应式模式、异步工具、URI、集合数据结构、错误处理。关键文件：`lifecycle.ts`, `event.ts`, `observable.ts`, `async.ts`, `uri.ts`, `errors.ts`, `cancellation.ts`
2. **browser/** — 浏览器/DOM 平台层。职责：DOM 事件封装、多窗口管理、IndexedDB、拖放、广播。关键文件：`dom.ts`, `window.ts`, `browser.ts`, `event.ts`, `indexedDB.ts`, `dnd.ts`
3. **node/** — Node.js 平台层。职责：进程管理、文件系统抽象、Shell 执行、加密、压缩。关键文件：`processes.ts`, `pfs.ts`, `shell.ts`, `crypto.ts`, `zip.ts`
4. **parts/** — 模块化可选组件。子模块：`ipc/`（IPC 消息帧）、`sandbox/`（沙箱通信协议）、`storage/`（存储基础设施）

## 核心概念

**IDisposable / Disposable**
: 核心生命周期抽象。`IDisposable` 接口定义 `dispose(): void` 方法用于释放资源。`Disposable` 抽象基类内部维护 `DisposableStore`，通过 `_register()` 注册子 disposable。`DisposableStore` 管理 disposable 集合，`MutableDisposable` 持有可替换的单个 disposable，`DisposableMap` 提供自动释放值的 Map。开发模式下 `DisposableTracker` 可检测泄漏。参见 `lifecycle.ts`。

**Event\<T\> / Emitter\<T\>**
: 函数式事件系统。`Event<T>` 是可调用接口 `(listener: (e: T) => unknown) => IDisposable`，订阅后返回 disposable 用于取消订阅。`Emitter<T>` 发射事件给所有监听者。支持事件变换工厂函数：`Event.map()`、`Event.filter()`、`Event.once()`、`Event.debounce()` 等。监听者以链表存储以支持安全移除。参见 `event.ts`。

**CancellationToken / CancellationTokenSource**
: 取消令牌模式。`CancellationTokenSource` 创建令牌，调用 `cancel()` 后 `isCancellationRequested` 变为 true 并触发 `onCancellationRequested` 事件。与 `CancelablePromise` 配合实现异步操作的取消传播。参见 `cancellation.ts`。

**IObservable\<T\> / derived()**
: 响应式/计算属性模式。`observableValue()` 创建可变 observable，`derived()` 创建自动重算的派生值。`autorun()` 在依赖变化时重新执行函数。`transaction()` 支持批量更新。现代代码中逐步替代手动事件订阅链。参见 `observable.ts` 及 `observableInternal/` 子目录。

**URI**
: RFC 3986 URI 解析器/构建器。解析为 `scheme`、`authority`、`path`、`query`、`fragment`。不可变对象，使用 `.with()` 创建变体。特殊处理 `file://`、`https://`、`http://` 等协议。参见 `uri.ts`。

**Promise 工具**
: `CancelablePromise` 封装可取消的 Promise，`raceCancellation()` 在取消令牌与 Promise 之间竞赛，`createCancelablePromise()` 自动关联令牌。`Lazy` 提供惰性单次求值，`AbstractIdleValue` 支持空闲时初始化。参见 `async.ts`。

**错误处理**
: `ErrorHandler` 单例通过遥测记录未捕获错误。`BugIndicatingError` 标记内部逻辑错误，`CancellationError` 信号取消。参见 `errors.ts`。

## 模块依赖

| 依赖方向 | 目标模块           | 依赖内容                               | 耦合程度 |
| -------- | ------------------ | -------------------------------------- | -------- |
| 引用 ←   | 无                 | base/common 无任何外部依赖             | N/A      |
| 暴露 →   | vs/platform        | IDisposable, Event, URI, collections   | 接口契约 |
| 暴露 →   | vs/editor          | IDisposable, Event, Observable, errors | 接口契约 |
| 暴露 →   | vs/workbench       | Event, Disposable, DOM API, URI        | 接口契约 |
| 暴露 →   | vs/code, vs/server | IPC, Event, Disposable, async          | 接口契约 |

## 公共 API

### 生命周期管理

| 名称                   | 签名摘要                                         | 用途                                  |
| ---------------------- | ------------------------------------------------ | ------------------------------------- |
| `IDisposable`          | `interface { dispose(): void }`                  | 核心生命周期接口                      |
| `Disposable`           | `abstract class { _register<T>(o: T): T }`       | disposable 基类，内置 DisposableStore |
| `DisposableStore`      | `class implements IDisposable`                   | 管理 disposable 集合                  |
| `MutableDisposable<T>` | `class implements IDisposable`                   | 可替换的单个 disposable 持有者        |
| `DisposableMap<K, V>`  | `class extends Map`                              | 值自动 dispose 的 Map                 |
| `toDisposable(fn)`     | `(fn: () => void) => IDisposable`                | 将清理函数转为 disposable             |
| `combinedDisposable()` | `(...disposables: IDisposable[]) => IDisposable` | 合并多个 disposable                   |

### 事件与响应式

| 名称                      | 签名摘要                                                         | 用途                 |
| ------------------------- | ---------------------------------------------------------------- | -------------------- |
| `Event<T>`                | `(listener: (e: T) => unknown) => IDisposable`                   | 可调用事件源接口     |
| `Emitter<T>`              | `class { event: Event<T>; fire(e: T): void }`                    | 事件发射器           |
| `Event.map(event, fn)`    | 静态工厂                                                         | 变换事件值           |
| `Event.once(event)`       | 静态工厂                                                         | 仅触发一次的事件     |
| `Event.filter(event, fn)` | 静态工厂                                                         | 按谓词过滤事件       |
| `CancellationToken`       | `interface { isCancellationRequested; onCancellationRequested }` | 取消信号             |
| `CancellationTokenSource` | `class { token; cancel(): void }`                                | 创建可取消令牌       |
| `IObservable<T>`          | `interface { read(reader: IReader): T }`                         | 响应式计算值         |
| `observableValue()`       | `(value: T) => ISettableObservable<T>`                           | 创建可变 observable  |
| `derived(fn)`             | `(fn: (reader) => T) => IObservable<T>`                          | 创建派生计算值       |
| `autorun(fn)`             | `(fn: (reader) => void) => IDisposable`                          | 依赖变化时自动重执行 |

### 数据结构与工具

| 名称                     | 签名摘要                                             | 用途                   |
| ------------------------ | ---------------------------------------------------- | ---------------------- |
| `URI`                    | `class { scheme, authority, path, query, fragment }` | RFC 3986 URI 解析/构建 |
| `ResourceMap<T>`         | `class implements Map<URI, T>`                       | URI 键的 Map           |
| `LinkedList<E>`          | `class { push, unshift, pop, shift }`                | 双向链表               |
| `TernarySearchTree<K,V>` | `class { findSuperstrings, findSubstrings }`         | 前缀树                 |
| `Lazy<T>`                | `class { get value(): T }`                           | 惰性求值与缓存         |
| `CancelablePromise<T>`   | `interface Promise<T> { cancel(): void }`            | 可取消的 Promise       |

## 设计模式

### Disposable 模式

- **应用场景**：所有持有资源的对象（事件监听、定时器、文件句柄）
- **实现方式**：`DisposableStore` 用 `Set` 追踪 disposable，`Disposable` 基类通过 `_register()` 注册子资源。开发模式下 `DisposableTracker` 检测泄漏
- **代码示例**：参见 `src/vs/base/common/lifecycle.ts`

### 事件工厂模式 (Event Transformations)

- **应用场景**：`Event.map()`、`Event.once()`、`Event.filter()` 等
- **实现方式**：无状态变换函数订阅源事件并发射派生事件，避免对象分配开销
- **代码示例**：参见 `src/vs/base/common/event.ts`

### 惰性初始化模式

- **应用场景**：`Lazy<T>`、`AbstractIdleValue`、延迟创建的 Emitter
- **实现方式**：`Lazy.value` getter 检查状态，首次访问时执行，后续返回缓存值。状态机：Uninitialized → Running → Completed
- **代码示例**：参见 `src/vs/base/common/lazy.ts`

### Observable/响应式模式

- **应用场景**：`observableValue()`、`derived()`、`autorun()`
- **实现方式**：observable 在读取时通过 `IReader` 注册依赖追踪，`transaction()` 批量更新，`derived` 在输入变化时自动重算
- **代码示例**：参见 `src/vs/base/common/observable.ts`

### 平台抽象模式

- **应用场景**：`browser/`、`node/` 子层与 `common/` 并列
- **实现方式**：`common/` 导出抽象接口，`browser/` 添加 DOM 封装，`node/` 添加进程抽象。导入方按平台选择实现
- **代码示例**：`src/vs/base/browser/dom.ts`、`src/vs/base/node/pfs.ts`

### 取消令牌模式

- **应用场景**：异步操作取消传播（用户取消、导航变更）
- **实现方式**：令牌是只读接口，源控制触发。`onCancellationRequested` 事件仅触发一次。`raceCancellation()` 在取消与 Promise 之间竞赛
- **代码示例**：参见 `src/vs/base/common/cancellation.ts`

## 变更记录

- **2026-04-01** (v1.0.0): 初始版本，建立 vs/base 模块文档结构
