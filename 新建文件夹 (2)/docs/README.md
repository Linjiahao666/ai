# 项目文档体系

本目录包含 VS Code 项目的**模块化文档体系**，用于帮助开发者理解项目架构、梳理编程思路、进行二次开发。

## 快速入门

### 阅读文档

- **从 [INDEX.md](INDEX.md) 开始** → 查看项目全貌与模块索引
- **选择感兴趣的模块** → 点击链接进入模块详细文档
- **查阅编码规范** → 参见 [CODING-CONVENTIONS.md](CODING-CONVENTIONS.md)

### 生成/更新文档

使用 Agent 体系自动生成文档：

1. **扫描单个模块**：在 Copilot Chat 中使用 `doc-module-scan` prompt

   ```
   /doc-module-scan 扫描 src/vs/workbench/contrib/chat/ 模块
   ```

2. **全量扫描并汇总**：使用 `doc-master` prompt

   ```
   /doc-master 对所有核心模块执行文档扫描并汇总索引
   ```

3. **提炼编码规范**：使用 `doc-convention-scan` prompt

   ```
   /doc-convention-scan 扫描 base 和 platform 模块提炼编码规范
   ```

4. **验证文档质量**：使用 `doc-reader-verify` prompt
   ```
   /doc-reader-verify 验证当前文档体系的完整性和可用性
   ```

### 校验文档格式

```bash
# 校验所有文档
node --experimental-strip-types docs/validator/validate.ts

# 校验指定文件
node --experimental-strip-types docs/validator/validate.ts docs/modules/base/README.md
```

## 目录结构

```
docs/
├── README.md                    ← 本文件
├── SPEC.md                      ← 文档格式规范
├── INDEX.md                     ← 总索引目录
├── CODING-CONVENTIONS.md        ← 项目编码规范
├── templates/
│   ├── MODULE-TEMPLATE.md       ← 模块文档模板
│   └── CODING-CONVENTIONS-TEMPLATE.md ← 编码规范条目模板
├── validator/
│   └── validate.ts              ← 文档格式校验器
└── modules/                     ← 各模块文档（由 Agent 生成）
    ├── base/README.md
    ├── platform/README.md
    ├── editor/README.md
    ├── workbench/
    │   ├── README.md
    │   └── contrib/
    │       └── <module>/README.md
    ├── code/README.md
    └── extensions/README.md
```

## Agent 体系

| 角色         | Prompt 文件                                     | 职责                         |
| ------------ | ----------------------------------------------- | ---------------------------- |
| 总 Agent     | `.github/prompts/doc-master.prompt.md`          | 编排扫描、汇总索引、交叉验证 |
| 模块子 Agent | `.github/prompts/doc-module-scan.prompt.md`     | 扫描单个模块、生成文档       |
| 规范子 Agent | `.github/prompts/doc-convention-scan.prompt.md` | 提炼与验证编码规范           |
| 阅读者 Agent | `.github/prompts/doc-reader-verify.prompt.md`   | 验证文档质量、模拟需求开发   |
| 分析 Skill   | `.agents/skills/doc-analysis/SKILL.md`          | 模块分析方法论               |

## 维护原则

- **渐进式增补**：只增不删，每次更新追加内容并记录变更
- **规范收敛**：编码规范经交叉验证后不再随意变更
- **自治与汇总**：每个子 Agent 独立维护模块文档，总 Agent 汇总索引
