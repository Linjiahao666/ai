---
module: vs/workbench
title: 主工作台
scope: src/vs/workbench/
version: 1.0.0
lastUpdated: 2026-04-01
status: draft
tags:
  [
    workbench,
    layout,
    parts,
    ui-framework,
    services,
    contributions,
    extension-api,
  ]
---

# 主工作台 (vs/workbench)

## 概述

`vs/workbench` 是 VS Code 的**核心 UI 框架和服务层**，负责应用壳层的布局管理、UI 部件组织、工作台级别服务提供、以及扩展 API 桥接。它通过 **Parts（部件）** 模式划分 UI 区域（标题栏、活动栏、编辑区、侧边栏、面板、状态栏），通过 **Contribution System（贡献系统）** 让特性动态注册和加载，通过 **Services（服务）** 和 **DI** 提供跨模块通信。

本模块不涉及编辑器内核（editor 层）的文本编辑和语言特性，不涉及平台层（platform 层）的基础设施，不涉及具体贡献特性（contrib/\*）的业务逻辑实现。

## 架构设计

```
┌────────────────────────────────────────────────────────┐
│  应用程序入口                                           │
│  workbench.desktop.main.ts / workbench.web.main.ts      │
├────────────────────────────────────────────────────────┤
│  Workbench 主类 (extends Layout)                        │
│  ├─ Parts（UI 部件） → IWorkbenchLayoutService          │
│  ├─ Services（50+ 工作台服务） → DI                     │
│  └─ Contributions（贡献注册） → Registry                │
├────────────────────────────────────────────────────────┤
│  API Host (Extension Bridge)                            │
│  mainThread* ◄──► Extension Host Process                │
├────────────────────────────────────────────────────────┤
│  Services Layer                                         │
│  IEditorService, IViewsService, IActivityService ...    │
├────────────────────────────────────────────────────────┤
│  vs/editor → vs/platform → vs/base                      │
└────────────────────────────────────────────────────────┘
```

**UI 部件布局**：

```
Workbench Canvas
├─ TitleBar (ActivityBar + CommandCenter)
├─ Main Content Grid
│  ├─ Sidebar (左: Explorer, Search, SCM, Debug...)
│  ├─ Editor Area (多 EditorGroup 并排)
│  ├─ Panel (下: Terminal, Debug Console, Output)
│  └─ Auxiliary Bar (右: 辅助面板)
└─ StatusBar (底部状态指示)
```

1. **browser/** — 核心工作台 UI。关键类：`Workbench`、`Layout`、`ActivitybarPart`、`EditorPart`、`SidebarPart`、`PanelPart`、`StatusbarPart`、`TitlebarPart`
2. **common/** — 共享类型与贡献注册。关键文件：`contributions.ts`、`views.ts`、`editor/editorInput.ts`
3. **services/** — 50+ 工作台级服务接口与实现。关键服务：`IEditorService`、`IEditorGroupsService`、`IViewsService`、`IActivityService`
4. **contrib/** — 功能贡献模块（chat、terminal、debug、git、search 等 90+ 模块）
5. **api/** — Extension Host API 桥接器（`mainThread*` 系列）

## 核心概念

**Workbench Part**
: 代表 UI 中的一个可见区域。所有 Part 继承自抽象基类 `Part`，实现生命周期管理、DOM 更新、布局约束。9 大部件：TITLEBAR、ACTIVITYBAR、SIDEBAR、EDITOR、PANEL、AUXILIARYBAR、STATUSBAR、BANNER、CHATBAR。参见 `browser/parts/`。

**IWorkbenchLayoutService**
: 核心布局管理接口。管理 Part 的可见性、大小、位置，处理 Zen 模式、全屏、分屏等布局变更。参见 `services/layout/browser/layoutService.ts`。

**EditorGroup / IEditorGroupsService**
: 编辑区中的编辑器标签组。单个 EditorGroup 包含多个打开的编辑器标签，多个 EditorGroup 可并排显示。`IEditorGroupsService` 管理组的创建、拆分、关闭。参见 `services/editor/common/editorGroupsService.ts`。

**EditorInput / EditorPane**
: `EditorInput` 代表要编辑的文件/资源的模型表示，`EditorPane` 是 UI 呈现器。通过 `IEditorResolverService` 匹配：`FileEditorInput` → `TextEditorPane`、`DiffEditorInput` → `TextDiffEditorPane`。参见 `common/editor/editorInput.ts`。

**ViewContainer / View / ViewPane**
: `ViewContainer` 是侧边栏/面板中的容器（如"资源管理器"），`View` 是容器内的单个视图，`ViewPane` 是 View 的 UI 容器。通过 `ViewContainersRegistry` 和 `ViewsRegistry` 注册。参见 `common/views.ts`。

**registerWorkbenchContribution2()**
: 工作台特性贡献注册函数。指定贡献类、ID 和生命周期阶段：`BlockStartup`（阻塞启动）、`BlockRestore`（阻塞恢复）、`AfterRestored`（非阻塞）、`Eventually`（延迟，2-5 秒后）。支持 `lazy: true` 和 `editorTypeId` 条件加载。参见 `common/contributions.ts`。

**Extension Host API Bridge**
: `api/browser/` 中的 `mainThread*` 类实现 VS Code Extension API 的主线程侧。扩展进程通过 IPC 与 mainThread 通信，实现 `vscode.*` API。参见 `api/`。

## 模块依赖

| 依赖方向 | 目标模块          | 依赖内容                                                              | 耦合程度 |
| -------- | ----------------- | --------------------------------------------------------------------- | -------- |
| 引用 ←   | vs/base           | Event, Disposable, DOM API, URI                                       | 强依赖   |
| 引用 ←   | vs/platform       | IInstantiationService, IConfigurationService, IStorageService, 注册表 | 强依赖   |
| 引用 ←   | vs/editor         | ICodeEditor, ITextModel, EditorInput                                  | 中依赖   |
| 暴露 →   | workbench/contrib | IWorkbenchContribution, 部件 API, 注册表                              | 接口契约 |
| 暴露 →   | Extension Host    | VS Code Extension API (vscode.\*)                                     | 接口契约 |

## 公共 API

### 布局与部件

| 名称                        | 位置                                       | 用途                           |
| --------------------------- | ------------------------------------------ | ------------------------------ |
| `IWorkbenchLayoutService`   | `services/layout/browser/layoutService.ts` | 核心布局服务                   |
| `IPaneCompositePartService` | `services/panecomposite/browser/`          | 侧边栏/面板 PaneComposite 管理 |
| `IStatusbarService`         | `services/statusbar/browser/statusbar.ts`  | 状态栏项管理                   |

### 编辑器

| 名称                     | 位置                                              | 用途                             |
| ------------------------ | ------------------------------------------------- | -------------------------------- |
| `IEditorService`         | `services/editor/common/editorService.ts`         | 编辑器高级 API（打开/关闭/切换） |
| `IEditorGroupsService`   | `services/editor/common/editorGroupsService.ts`   | 编辑器组管理                     |
| `IEditorResolverService` | `services/editor/common/editorResolverService.ts` | 编辑器类型解析                   |
| `EditorInput`            | `common/editor/editorInput.ts`                    | 编辑器输入基类                   |

### 视图

| 名称                     | 位置                                    | 用途                 |
| ------------------------ | --------------------------------------- | -------------------- |
| `IViewsService`          | `services/views/common/viewsService.ts` | 视图管理             |
| `IViewDescriptorService` | `common/views.ts`                       | 视图描述符与栏位管理 |
| `ViewContainersRegistry` | `common/views.ts`                       | 视图容器注册表       |
| `ViewsRegistry`          | `common/views.ts`                       | 视图注册表           |

### 贡献系统

| 名称                               | 位置                      | 用途             |
| ---------------------------------- | ------------------------- | ---------------- |
| `IWorkbenchContribution`           | `common/contributions.ts` | 贡献标记接口     |
| `registerWorkbenchContribution2()` | `common/contributions.ts` | 注册工作台贡献   |
| `WorkbenchPhase`                   | `common/contributions.ts` | 生命周期阶段枚举 |

### 其他重要服务

| 名称                     | 位置                                   | 用途                           |
| ------------------------ | -------------------------------------- | ------------------------------ |
| `IActivityService`       | `services/activity/common/activity.ts` | 活动徽章管理                   |
| `IWorkbenchThemeService` | `services/themes/common/`              | 主题管理（扩展 IThemeService） |
| `IWorkingCopyService`    | `services/workingCopy/common/`         | 脏文件跟踪                     |
| `IHostService`           | `services/host/browser/host.ts`        | 宿主窗口操作                   |

## 设计模式

### Part-Based Layout

- **应用场景**：UI 被划分为 9 个 Part 部件，每个可独立管理
- **实现方式**：所有 Part 继承 `Part` 基类，通过 `IWorkbenchLayoutService` 统一管理可见性、大小、位置。Zen 模式/全屏等通过隐藏/调整部件实现
- **代码示例**：参见 `src/vs/workbench/browser/parts/`

### Contribution Registration

- **应用场景**：所有工作台特性（chat、search、terminal、git 等 90+ 模块）
- **实现方式**：`registerWorkbenchContribution2(id, Class, phase)` 在指定生命周期阶段实例化。支持 lazy（按需）和 onEditor（编辑器打开时）条件加载
- **代码示例**：参见 `src/vs/workbench/common/contributions.ts`

### EditorInput → EditorPane

- **应用场景**：编辑器模型与视图分离
- **实现方式**：`EditorInput` 代表资源模型，`EditorPane` 为对应 UI 渲染器。`IEditorResolverService` 自动匹配输入到面板。支持自定义编辑器
- **代码示例**：参见 `src/vs/workbench/common/editor/editorInput.ts`

### View / ViewContainer 注册

- **应用场景**：侧边栏/面板内的视图容器与视图
- **实现方式**：容器通过 `ViewContainersRegistry` 注册，视图通过 `ViewsRegistry` 注册到容器。`ViewContainerLocation` 枚举位置（Sidebar/Panel/AuxiliaryBar/ChatBar）。支持 `when` 条件可见性
- **代码示例**：参见 `src/vs/workbench/common/views.ts`

## 运行时行为

```
启动时序:

workbench.desktop.main.ts / web.main.ts
  → Import workbench.common.main.ts
  → Workbench 类实例化
  → Layout 初始化 (Parts 创建)
  → Contributions 注册与实例化:
     ├─ WorkbenchPhase.BlockStartup (扩展 API、菜单、命令)
     ├─ WorkbenchPhase.BlockRestore (窗口恢复前)
     ├─ WorkbenchPhase.AfterRestored (视图恢复后，非阻塞)
     └─ WorkbenchPhase.Eventually (延迟，2-5 秒后)
  → Extension Host 激活
  → 工作台完全就绪
```

## 扩展指南

### 添加新 WorkbenchContribution

```typescript
class MyFeature implements IWorkbenchContribution {
	static readonly ID = "workbench.contrib.myFeature";
	constructor(
		@IEditorService private editorService: IEditorService,
		@ICommandService private commandService: ICommandService
	) {
		// 初始化逻辑
	}
}
registerWorkbenchContribution2(
	MyFeature.ID,
	MyFeature,
	WorkbenchPhase.AfterRestored
);
```

### 注册新 View

1. 通过 `ViewContainersRegistry` 注册容器（或使用已有容器）
2. 通过 `ViewsRegistry.registerViews()` 注册视图描述符
3. 实现 `IViewPaneContainer` 或 `ViewPane` 子类

## 变更记录

- **2026-04-01** (v1.0.0): 初始版本，建立 vs/workbench 模块文档结构
