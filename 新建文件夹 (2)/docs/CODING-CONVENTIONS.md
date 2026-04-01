# 项目编码规范

> 本文件记录经 Agent 交叉验证、已在多模块中确认成立的编码规范。
> 条目编号永久不变，只增不改编号。规范条目格式见 [SPEC.md](SPEC.md) 第六节。

---

## 层级 1：架构约束

<!-- 最高级别的结构性约束，跨越所有模块 -->

### R-001: 分层依赖方向

- **级别**: 必须
- **范围**: 全局
- **状态**: 已验证
- **交叉验证**: vs/base, vs/platform, vs/editor, vs/workbench

**规则描述**：依赖关系只允许上层引用下层：`workbench → editor → platform → base`。同层之间不可直接引用，除非通过 DI 注入服务接口。

**正例**：

```typescript
// workbench 中引用 platform 的服务接口
import { IFileService } from "../../../platform/files/common/files.js";
```

**反例**：

```typescript
// platform 中引用 workbench — 违反分层
import { IEditorService } from "../../../workbench/services/editor/common/editorService.js";
```

### R-002: 依赖注入声明

- **级别**: 必须
- **范围**: 全局
- **状态**: 已验证
- **交叉验证**: vs/platform, vs/editor, vs/workbench

**规则描述**：所有服务依赖必须通过构造函数注入，使用 `@IServiceIdentifier` 装饰器。非服务参数必须在服务参数之前。禁止在构造函数以外通过 `IInstantiationService` 获取服务。

**正例**：

```typescript
class MyFeature extends Disposable {
	constructor(
		options: IMyOptions, // 非服务参数在前
		@IFileService private readonly fileService: IFileService,
		@IConfigurationService private readonly configService: IConfigurationService
	) {
		super();
	}
}
```

**反例**：

```typescript
class MyFeature {
	doSomething() {
		// 在方法中动态获取服务 — 违反 DI 声明规则
		const service = this.instantiationService.invokeFunction((accessor) => {
			return accessor.get(IFileService);
		});
	}
}
```

## 层级 2：模式约束

<!-- 通用设计模式与编码模式层面的约束 -->

### R-010: Disposable 生命周期管理

- **级别**: 必须
- **范围**: 全局
- **状态**: 已验证
- **交叉验证**: vs/base, vs/workbench/contrib/terminal, vs/workbench/contrib/chat

**规则描述**：所有实现 `IDisposable` 的对象必须在创建后立即注册到 `DisposableStore`、`MutableDisposable` 或 `DisposableMap` 中。在重复调用的方法中创建的 disposable 不能注册到所属类上，而应由调用者管理。

**正例**：

```typescript
class MyWidget extends Disposable {
    private readonly _store = this._register(new DisposableStore());

    update() {
        this._store.clear();
        this._store.add(this.service.onDidChange(() => { ... }));
    }
}
```

**反例**：

```typescript
class MyWidget extends Disposable {
    update() {
        // 每次调用都注册到类上，但旧的永远不会清理 — 内存泄漏
        this._register(this.service.onDidChange(() => { ... }));
    }
}
```

### R-011: 事件不驱动控制流

- **级别**: 推荐
- **范围**: 全局
- **状态**: 已验证
- **交叉验证**: vs/platform, vs/workbench

**规则描述**：事件应仅用于广播状态变更或通知，不应用于组件间的控制流编排。组件间交互优先使用直接方法调用或服务交互。

### R-012: 箭头函数优于 bind/call/apply

- **级别**: 推荐
- **范围**: 全局
- **状态**: 已验证
- **交叉验证**: vs/base, vs/editor

**规则描述**：仅在 API 要求时使用 `bind()`、`call()`、`apply()` 控制 `this`。其他场景使用箭头函数或闭包捕获上下文。

## 层级 3：风格约束

<!-- 代码风格层面的约束，不涉及架构 -->

### R-020: 缩进使用 Tab

- **级别**: 必须
- **范围**: 全局
- **状态**: 已验证
- **交叉验证**: 全项目

**规则描述**：统一使用 Tab 缩进，不使用空格缩进。

### R-021: 字符串引号规则

- **级别**: 必须
- **范围**: 全局
- **状态**: 已验证
- **交叉验证**: 全项目

**规则描述**：面向用户的可本地化字符串使用双引号 `""`，其他字符串一律使用单引号 `''`。

### R-022: 命名规范

- **级别**: 必须
- **范围**: 全局
- **状态**: 已验证
- **交叉验证**: 全项目

**规则描述**：类型名使用 PascalCase，枚举值使用 PascalCase，函数/方法/属性/局部变量使用 camelCase。命名尽量使用完整单词。

### R-023: 导出限制

- **级别**: 推荐
- **范围**: 全局
- **状态**: 已验证
- **交叉验证**: vs/base, vs/platform

**规则描述**：除非需要跨组件共享，否则不导出类型或函数。不向全局命名空间引入新类型或值。

---

## 变更记录

- **2026-04-01** (v1.0.0): 初始版本，提炼 copilot-instructions.md 中的核心编码规范
