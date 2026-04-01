---
module: vs/platform
title: 平台服务层
scope: src/vs/platform/
version: 1.0.0
lastUpdated: 2026-04-01
status: draft
tags:
  [
    services,
    di,
    dependency-injection,
    commands,
    configuration,
    files,
    contextkey,
  ]
---

# 平台服务层 (vs/platform)

## 概述

`vs/platform` 是 VS Code 的**平台服务层**，提供依赖注入（DI）基础设施和 60+ 个跨平台服务接口与实现。该层定义了应用的核心服务契约（`IFileService`、`IConfigurationService`、`ICommandService` 等），通过 `createDecorator` 模式实现类型安全的服务标识与注入。所有上层模块通过 DI 消费本层服务。

本模块依赖 `vs/base` 层的基础工具，不涉及具体 UI 实现（由 workbench 层负责）。每个服务域按 `common/`、`browser/`、`node/`、`electron-main/` 子目录组织平台特定实现。

## 架构设计

```
┌──────────────────────────────────────────────────────────┐
│              vs/platform — 60+ 服务域                     │
├──────────────────────────────────────────────────────────┤
│  instantiation/     ← DI 基础设施 (createDecorator)       │
│  commands/          ← 命令注册与执行                       │
│  contextkey/        ← 上下文键条件表达式                   │
│  files/             ← 文件系统抽象 (多 Provider)           │
│  configuration/     ← 配置/设置管理                        │
│  keybinding/        ← 键绑定解析与分派                     │
│  actions/           ← 菜单与操作注册                       │
│  lifecycle/         ← 应用生命周期事件                     │
│  storage/           ← 持久化存储 (多 Scope)                │
│  log/               ← 结构化日志                           │
│  theme/             ← 颜色/图标主题管理                    │
│  telemetry/         ← 遥测数据收集                         │
│  extensions/        ← 扩展管理                             │
│  workspace/         ← 工作区上下文                         │
│  ... (50+ more)                                           │
├──────────────────────────────────────────────────────────┤
│  每个服务域的目录结构:                                     │
│  {service}/common/    ← 接口 + createDecorator            │
│  {service}/browser/   ← 浏览器实现                         │
│  {service}/node/      ← Node.js 实现                       │
│  {service}/electron-main/ ← Electron 主进程实现            │
│  {service}/test/      ← Mock 与测试                        │
└──────────────────────────────────────────────────────────┘
          ↓ 依赖
┌──────────────────────────────────────────────────────────┐
│  vs/base — 基础工具层 (Event, Disposable, URI, async)     │
└──────────────────────────────────────────────────────────┘
```

1. **instantiation/** — DI 核心：`createDecorator` 生成服务标识符，`InstantiationService` 解析依赖并实例化，`registerSingleton` 注册单例。关键文件：`instantiation.ts`, `extensions.ts`
2. **commands/** — 全局命令注册表 `CommandsRegistry` 与执行服务 `ICommandService`
3. **contextkey/** — 运行时上下文表达式引擎，支持 `when` 条件（And/Or/Equals/Regex 等 15+ 运算符）
4. **files/** — 多 Provider 文件系统抽象，按 URI scheme 路由到不同实现
5. **configuration/** — 多 Target 配置管理（Default/User/Workspace/Folder/Memory）
6. **storage/** — 多 Scope 持久化（Workspace/Profile/Application）

## 核心概念

**createDecorator\<T\>(serviceId)**
: 服务标识符工厂。返回 `ServiceIdentifier<T>`，同时作为 TypeScript 参数装饰器标记 DI 注入点，在全局注册表中唯一。用法：`export const IMyService = createDecorator<IMyService>('myService')`。参见 `instantiation/common/instantiation.ts`。

**IInstantiationService**
: 智能构造注入服务。`createInstance()` 自动注入带装饰器的服务参数，非服务参数在前。`invokeFunction()` 提供 `ServicesAccessor` 访问服务。`createChild()` 创建继承父级服务的子容器。参见 `instantiation/common/instantiation.ts`。

**registerSingleton(id, ctor, type)**
: 将服务实现注册为延迟或急切的单例。`InstantiationType.Delayed` 在首次请求时实例化，`InstantiationType.Eager` 在容器创建时立即实例化。参见 `instantiation/common/extensions.ts`。

**CommandsRegistry**
: 全局命令注册表。`registerCommand(id, handler)` 注册命令，handler 接收 `ServicesAccessor` 用于服务访问。支持元数据（描述、参数约束、返回类型）。支持同一 ID 多个处理器（LinkedList）。参见 `commands/common/commands.ts`。

**IContextKeyService**
: 运行时上下文键引擎。`createKey()` 创建上下文键，`contextMatchesRules()` 评估复合表达式。表达式类型包括 `Defined`、`Equals`、`And`、`Or`、`Regex`、`In`、`Greater` 等。用于 keybinding `when`、菜单可见性、功能门控。参见 `contextkey/common/contextkey.ts`。

**IFileService**
: 多 Provider 文件系统抽象。`registerProvider(scheme, provider)` 按 URI scheme 注册文件系统实现（本地 `file://`、远程 `ssh://`、虚拟 `git://` 等）。提供 `resolve()`、`readFile()`、`writeFile()`、`delete()`、`watch()` 等完整文件操作。参见 `files/common/files.ts`。

**IConfigurationService**
: 配置管理服务。`getValue<T>(section)` 按路径获取配置值，`inspect()` 查看各层级配置详情，`updateValue()` 修改配置。支持 `ConfigurationTarget`：Default、User、UserLocal、UserRemote、Workspace、WorkspaceFolder、Memory。参见 `configuration/common/configuration.ts`。

**IStorageService**
: 多 Scope 持久化存储。`StorageScope.WORKSPACE` 工作区级、`StorageScope.PROFILE` 配置文件级、`StorageScope.APPLICATION` 应用级。提供类型安全的 get/store/remove 方法（string/boolean/number/object）。参见 `storage/common/storage.ts`。

**IKeybindingService**
: 键绑定解析与分派。`resolveKeybinding()` 解析键位组合，`dispatchEvent()` 在上下文中分派键盘事件，`lookupKeybinding()` 查找命令绑定。支持 chord（多键序列）。参见 `keybinding/common/keybinding.ts`。

## 模块依赖

| 依赖方向 | 目标模块       | 依赖内容                                   | 耦合程度 |
| -------- | -------------- | ------------------------------------------ | -------- |
| 引用 ←   | vs/base/common | Event, Disposable, URI, LinkedList, async  | 强依赖   |
| 引用 ←   | vs/base/parts  | IPC 基础设施                               | 中依赖   |
| 暴露 →   | vs/editor      | IInstantiationService, IContextKeyService  | 接口契约 |
| 暴露 →   | vs/workbench   | 全部 I\*Service 接口                       | 接口契约 |
| 暴露 →   | vs/code        | ILifecycleMainService, IWindowsMainService | 接口契约 |
| 暴露 →   | vs/server      | IFileService, IConfigurationService 等     | 接口契约 |

## 公共 API

### 核心 DI

| 名称                     | 签名摘要                                            | 用途                  |
| ------------------------ | --------------------------------------------------- | --------------------- |
| `createDecorator<T>(id)` | `(serviceId: string) => ServiceIdentifier<T>`       | 生成服务标识符/装饰器 |
| `IInstantiationService`  | `createInstance(), invokeFunction(), createChild()` | DI 容器核心           |
| `registerSingleton()`    | `(id, ctor, type) => void`                          | 注册服务单例          |

### 服务接口

| 名称                          | 关键方法                                                   | 用途           |
| ----------------------------- | ---------------------------------------------------------- | -------------- |
| `ICommandService`             | `executeCommand(id, ...args): Promise<R>`                  | 命令执行       |
| `IFileService`                | `resolve(), readFile(), writeFile(), delete(), watch()`    | 文件系统抽象   |
| `IConfigurationService`       | `getValue(), inspect(), updateValue()`                     | 配置管理       |
| `IContextKeyService`          | `createKey(), createScoped(), contextMatchesRules()`       | 上下文键       |
| `IKeybindingService`          | `resolveKeybinding(), dispatchEvent(), lookupKeybinding()` | 键绑定         |
| `IStorageService`             | `get(), store(), remove(), onDidChangeValue`               | 持久化存储     |
| `ILogService`                 | `trace(), debug(), info(), warn(), error()`                | 结构化日志     |
| `INotificationService`        | `notify(), prompt(), status()`                             | 通知显示       |
| `IWorkspaceContextService`    | `getWorkspace(), getWorkspaceFolder()`                     | 工作区上下文   |
| `IEnvironmentService`         | `stateResource, userRoamingDataHome, logsHome`             | 运行时环境     |
| `IProgressService`            | `withProgress(options, task): Promise<R>`                  | 进度报告       |
| `IThemeService`               | `getColorTheme(), onDidColorThemeChange`                   | 主题管理       |
| `ITelemetryService`           | `publicLog2(), publicLogError2()`                          | 遥测数据       |
| `IDialogService`              | `confirm(), input(), showOpenDialog()`                     | 对话框         |
| `IOpenerService`              | `open(resource, options)`                                  | 资源打开器     |
| `IClipboardService`           | `readText(), writeText()`                                  | 剪贴板         |
| `ILabelService`               | `getUriLabel(), registerFormatter()`                       | URI 标签格式化 |
| `IExtensionManagementService` | `installFromGallery(), getInstalled()`                     | 扩展安装管理   |
| `ISecretStorageService`       | `get(), store(), delete()`                                 | 密钥存储       |

### 注册表

| 名称               | 签名摘要                                         | 用途           |
| ------------------ | ------------------------------------------------ | -------------- |
| `CommandsRegistry` | `registerCommand(), getCommand(), getCommands()` | 全局命令注册表 |
| `MenuRegistry`     | `registerMenuItem(), getMenuItems()`             | 菜单注册表     |

## 设计模式

### Service Decorator + Singleton 注册

- **应用场景**：所有 60+ 平台服务均遵循此模式
- **实现方式**：(1) `createDecorator<T>('id')` 生成标识符 (2) 定义 `interface IMyService` (3) 实现类 (4) `registerSingleton(IMyService, MyServiceImpl, InstantiationType.Delayed)`
- **代码示例**：参见 `src/vs/platform/instantiation/common/instantiation.ts`, `src/vs/platform/instantiation/common/extensions.ts`

### Registry 模式

- **应用场景**：`CommandsRegistry`、`MenuRegistry`、`ViewContainersRegistry`
- **实现方式**：全局单例注册表，`register()` 返回 `IDisposable` 用于注销，内部使用 `Map` 或 `LinkedList`
- **代码示例**：参见 `src/vs/platform/commands/common/commands.ts`

### Provider 模式 (文件系统)

- **应用场景**：`IFileService` 的多 scheme 文件系统
- **实现方式**：`registerProvider(scheme, provider)` 按 URI scheme 路由，`IFileSystemProvider` 定义完整的文件操作接口
- **代码示例**：参见 `src/vs/platform/files/common/files.ts`

### 上下文键表达式引擎

- **应用场景**：`when` 子句（keybinding、菜单项、命令可见性）
- **实现方式**：表达式 AST（ContextKeyExpression）支持 And/Or/Defined/Equals/Regex/In 等运算符，`contextMatchesRules()` 评估表达式
- **代码示例**：参见 `src/vs/platform/contextkey/common/contextkey.ts`

## 变更记录

- **2026-04-01** (v1.0.0): 初始版本，建立 vs/platform 模块文档结构
