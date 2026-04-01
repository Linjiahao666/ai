---
module: vs/editor
title: 文本编辑器 (Monaco)
scope: src/vs/editor/
version: 1.0.0
lastUpdated: 2026-04-01
status: draft
tags:
  [editor, monaco, text-model, code-editor, language-features, contributions]
---

# 文本编辑器 (vs/editor)

## 概述

`vs/editor` 是 VS Code 的**文本编辑器内核**（即 Monaco Editor），实现了文本缓冲（ITextModel）、编辑器视图（ICodeEditor）、语言服务集成（ILanguageFeaturesService）、编辑器贡献扩展（IEditorContribution）等核心功能。该模块同时支持集成模式（嵌入 workbench）和独立模式（Standalone Monaco Editor）。

本模块依赖 `vs/base` 的基础工具和 `vs/platform` 的 DI/命令/上下文键服务，但不涉及工作台级 UI（由 workbench 层负责）和具体业务逻辑。

## 架构设计

```
┌──────────────────────────────────────────────┐
│  入口点 & 外部 API (Standalone)               │
│  editor.api.ts, editor.main.ts                │
│  StandaloneEditor, StandaloneLanguages        │
├──────────────────────────────────────────────┤
│  浏览器层 (browser/)                          │
│  CodeEditorWidget — 核心编辑器类              │
│  View, ViewParts (行号/滚动条/装饰/小地图)    │
├──────────────────────────────────────────────┤
│  贡献层 (contrib/)                            │
│  60+ 内置特性 (find/hover/suggest/folding...) │
│  通过 IEditorContribution 扩展                │
├──────────────────────────────────────────────┤
│  公共层 (common/)                             │
│  ITextModel, ICodeEditor 接口定义             │
│  LanguageFeaturesService                      │
│  Position, Range, Selection 数据结构          │
└──────────────────────────────────────────────┘
```

1. **common/** — 编辑器核心模型层。职责：文本模型（ITextModel）、编辑器接口定义、语言特性注册中心、核心数据结构。关键文件：`model.ts`, `editorCommon.ts`, `languages.ts`, `core/position.ts`, `core/range.ts`, `services/languageFeatures.ts`
2. **browser/** — 编辑器视图/UI 层。职责：编辑器小部件、视图渲染管线、ViewParts。关键文件：`editorBrowser.ts`, `widget/codeEditor/codeEditorWidget.ts`, `view/viewPart.ts`
3. **contrib/** — 编辑器贡献特性层。60+ 内置特性模块，每个实现 `IEditorContribution`。关键模块：`find/`, `hover/`, `suggest/`, `folding/`, `codelens/`, `inlineCompletions/`
4. **standalone/** — 独立 Monaco Editor API 包装层

## 核心概念

**ITextModel**
: 文本缓冲和内容模型。维护完整文本内容、装饰信息、撤销栈。与视图分离，支持多视图绑定同一模型。提供 `getLineContent()`、`applyEdits()`、`undo()/redo()`、`changeDecorations()` 等方法，以及 `onDidChangeContent`、`onDidChangeDecorations` 等事件。参见 `common/model.ts`。

**ICodeEditor**
: 编辑器小部件核心接口。提供光标/选择控制（`getSelection()`、`setSelection()`）、视图操作（`revealLine()`、`revealRange()`）、装饰管理（`createDecorationsCollection()`）、事件（`onMouseDown`、`onKeyDown`）。参见 `browser/editorBrowser.ts`。

**IEditorContribution**
: 编辑器特性扩展基类。仅定义 `dispose(): void`。每个编辑器实例创建时实例化所有已注册的 contributions，销毁时一起销毁。find、hover、suggest 等功能均通过此机制注册。参见 `common/editorCommon.ts`。

**ILanguageFeaturesService**
: 语言特性注册中心。维护 20+ 个 `LanguageFeatureRegistry<T>` 注册表：`hoverProvider`、`completionProvider`、`definitionProvider`、`codeActionProvider`、`codeLensProvider`、`documentFormattingEditProvider` 等。编辑器功能通过此服务查询已注册的语言提供者。参见 `common/services/languageFeatures.ts`。

**ViewPart**
: 编辑器 UI 组件基类。所有视图组件（行号、滚动条、装饰线、小地图等）继承此类，通过 `prepareRender()`（计算）和 `render()`（写入 DOM）参与视图渲染管线。参见 `browser/view/viewPart.ts`。

**Position / Range / Selection**
: 编辑器核心数据结构。`Position` 表示文本位置（line:1, column:1），`Range` 表示文本范围 [start, end]，`Selection` 是带方向的选择范围。参见 `common/core/position.ts`, `common/core/range.ts`, `common/core/selection.ts`。

**EditorAction / registerAction2**
: 编辑器命令/动作注册。`registerAction2` 注册带有 ID、标签、键绑定、菜单和 `when` 条件的编辑器动作。handler 接收 `ServicesAccessor`。参见 `common/editorAction.ts`。

## 模块依赖

| 依赖方向 | 目标模块         | 依赖内容                                                   | 耦合程度   |
| -------- | ---------------- | ---------------------------------------------------------- | ---------- |
| 引用 ←   | vs/base          | Event, Disposable, URI, 基础工具                           | 强依赖     |
| 引用 ←   | vs/platform      | IInstantiationService, IContextKeyService, ICommandService | 强依赖     |
| 暴露 →   | vs/workbench     | ICodeEditor, ITextModel, IEditorContribution               | 接口契约   |
| 内部     | common → browser | 模型层为视图层提供接口                                     | 模块内依赖 |
| 内部     | common ← contrib | 贡献层实现 IEditorContribution                             | 模块内依赖 |

## 公共 API

### 接口

| 名称                       | 位置                                  | 用途                 |
| -------------------------- | ------------------------------------- | -------------------- |
| `ICodeEditor`              | `browser/editorBrowser.ts`            | 编辑器小部件核心接口 |
| `ITextModel`               | `common/model.ts`                     | 文本缓冲和内容模型   |
| `IEditorContribution`      | `common/editorCommon.ts`              | 编辑器扩展基类       |
| `ILanguageFeaturesService` | `common/services/languageFeatures.ts` | 语言特性注册中心     |
| `IViewZone`                | `browser/editorBrowser.ts`            | 编辑器内插入视图区域 |
| `IContentWidget`           | `browser/editorBrowser.ts`            | 内嵌内容小部件       |
| `IOverlayWidget`           | `browser/editorBrowser.ts`            | 覆盖层小部件         |

### 类

| 名称                         | 位置                                | 用途                    |
| ---------------------------- | ----------------------------------- | ----------------------- |
| `Position`                   | `common/core/position.ts`           | 文本位置 (line, column) |
| `Range`                      | `common/core/range.ts`              | 文本范围 [start, end]   |
| `Selection`                  | `common/core/selection.ts`          | 带方向的选择范围        |
| `LanguageFeatureRegistry<T>` | `common/languageFeatureRegistry.ts` | 泛型特性注册表          |

### 语言提供者接口

| 名称                             | 用途              |
| -------------------------------- | ----------------- |
| `HoverProvider`                  | 悬停提示          |
| `CompletionItemProvider`         | 自动完成          |
| `DefinitionProvider`             | 转到定义          |
| `ReferenceProvider`              | 查找所有引用      |
| `CodeActionProvider`             | 代码操作/快速修复 |
| `CodeLensProvider`               | 代码镜头          |
| `DocumentFormattingEditProvider` | 格式化文档        |
| `SignatureHelpProvider`          | 参数提示          |
| `InlineCompletionsProvider`      | 内联补全          |
| `DocumentSymbolProvider`         | 文档符号          |

### 关键贡献 (contrib/)

| 特性      | 文件路径                                         | Contribution 类               |
| --------- | ------------------------------------------------ | ----------------------------- |
| 查找/替换 | `contrib/find/browser/findController.ts`         | `FindController`              |
| 悬停      | `contrib/hover/browser/hoverContribution.ts`     | `HoverController`             |
| 自动完成  | `contrib/suggest/browser/suggestController.ts`   | `SuggestController`           |
| 代码操作  | `contrib/codeAction/browser/`                    | `CodeActionController`        |
| 折叠      | `contrib/folding/browser/folding.ts`             | `FoldingController`           |
| 代码镜头  | `contrib/codelens/browser/codelensController.ts` | `CodeLensContribution`        |
| 内联补全  | `contrib/inlineCompletions/browser/`             | `InlineCompletionsController` |
| 参数提示  | `contrib/parameterHints/browser/`                | `ParameterHintsController`    |

## 设计模式

### Model-View 分离

- **应用场景**：`ITextModel`（模型层）与 `ICodeEditor` + View（视图层）分离
- **实现方式**：模型维护文本内容并发出事件（onDidChangeContent），视图订阅事件并渲染。支持多视图绑定同一模型
- **代码示例**：参见 `common/model.ts`、`browser/widget/codeEditor/codeEditorWidget.ts`

### Editor Contribution 模式

- **应用场景**：所有编辑器特性（find、hover、suggest 等 60+ 个）
- **实现方式**：特性类实现 `IEditorContribution`，通过 `editor.all.ts` 中 side-effect import 注册。编辑器创建时实例化所有 contributions，销毁时统一 dispose
- **代码示例**：参见 `contrib/find/browser/findController.ts`

### Language Feature Registry 模式

- **应用场景**：语言特性（Hover、Completion、Definition 等 20+ 种）
- **实现方式**：`ILanguageFeaturesService` 维护泛型注册表 `LanguageFeatureRegistry<T>`。提供者通过 `register(selector, provider)` 注册，编辑器通过 `.all(model)` 按语言过滤并调用
- **代码示例**：参见 `common/services/languageFeatures.ts`

### View Rendering Pipeline

- **应用场景**：编辑器 UI 渲染（行号、装饰、滚动条、小地图等）
- **实现方式**：所有 ViewPart 在渲染周期内先 `prepareRender()`（计算），再 `render()`（写入 DOM）。由 ViewModel 触发的 `validateViewport()` 驱动
- **代码示例**：参见 `browser/view/viewPart.ts`

## 变更记录

- **2026-04-01** (v1.0.0): 初始版本，建立 vs/editor 模块文档结构
