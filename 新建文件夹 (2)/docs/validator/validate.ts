/**
 * 模块文档格式校验器
 *
 * 用法：
 *   node --experimental-strip-types docs/validator/validate.ts [文件路径...]
 *
 * 不传参数时校验 docs/modules/ 下所有 README.md 文件
 * 传参数时校验指定文件
 *
 * 退出码：0 = 全部通过，1 = 存在错误
 */

import * as fs from 'fs';
import * as path from 'path';

// ─── 类型定义 ───────────────────────────────────────────

interface Frontmatter {
	module?: string;
	title?: string;
	scope?: string;
	version?: string;
	lastUpdated?: string;
	status?: string;
	parent?: string;
	tags?: string[];
}

interface ValidationError {
	file: string;
	line: number;
	rule: string;
	message: string;
	severity: 'error' | 'warning';
}

interface ValidationResult {
	file: string;
	errors: ValidationError[];
	warnings: ValidationError[];
	passed: boolean;
}

// ─── 常量 ────────────────────────────────────────────────

const REQUIRED_FRONTMATTER_FIELDS = ['module', 'title', 'scope', 'version', 'lastUpdated', 'status'];
const VALID_STATUS_VALUES = ['draft', 'review', 'stable'];
const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const REQUIRED_SECTIONS = [
	{ title: '概述', anchor: 'overview' },
	{ title: '架构设计', anchor: 'architecture' },
	{ title: '核心概念', anchor: 'concepts' },
	{ title: '模块依赖', anchor: 'dependencies' },
	{ title: '公共 API', anchor: 'public-api' },
	{ title: '设计模式', anchor: 'patterns' },
];

const OPTIONAL_SECTIONS = [
	{ title: '运行时行为', anchor: 'runtime' },
	{ title: '扩展指南', anchor: 'extension-guide' },
	{ title: '常见问题', anchor: 'faq' },
	{ title: '变更记录', anchor: 'changelog' },
];

// ─── 编码规范条目校验 ────────────────────────────────────

const CONVENTION_REQUIRED_FIELDS = ['级别', '范围', '状态', '交叉验证'];
const CONVENTION_VALID_LEVELS = ['必须', '推荐', '可选'];
const CONVENTION_VALID_STATUSES = ['已验证', '待验证', '已废弃'];
const CONVENTION_ID_REGEX = /^### R-(\d{3}): .+$/;

// ─── Frontmatter 解析 ─────────────────────────────────────

function parseFrontmatter(content: string): { frontmatter: Frontmatter; bodyStartLine: number } | null {
	const lines = content.split('\n');
	if (lines[0]?.trim() !== '---') {
		return null;
	}

	let endIndex = -1;
	for (let i = 1; i < lines.length; i++) {
		if (lines[i]?.trim() === '---') {
			endIndex = i;
			break;
		}
	}

	if (endIndex === -1) {
		return null;
	}

	const frontmatter: Frontmatter = {};
	for (let i = 1; i < endIndex; i++) {
		const line = lines[i]!;
		const colonIndex = line.indexOf(':');
		if (colonIndex === -1) {
			continue;
		}
		const key = line.substring(0, colonIndex).trim();
		let value = line.substring(colonIndex + 1).trim();

		// 处理数组值 (tags: [a, b, c])
		if (value.startsWith('[') && value.endsWith(']')) {
			(frontmatter as Record<string, unknown>)[key] = value
				.slice(1, -1)
				.split(',')
				.map(s => s.trim())
				.filter(s => s.length > 0);
		} else {
			(frontmatter as Record<string, unknown>)[key] = value;
		}
	}

	return { frontmatter, bodyStartLine: endIndex + 1 };
}

// ─── 章节提取 ──────────────────────────────────────────────

interface Section {
	title: string;
	level: number;
	lineNumber: number;
	content: string;
}

function extractSections(lines: string[], startLine: number): Section[] {
	const sections: Section[] = [];
	const headingRegex = /^(#{1,6})\s+(.+)$/;

	for (let i = startLine; i < lines.length; i++) {
		const match = lines[i]?.match(headingRegex);
		if (match) {
			sections.push({
				title: match[2]!.trim(),
				level: match[1]!.length,
				lineNumber: i + 1, // 转为 1-based
				content: '',
			});
		}
	}

	// 填充各章节的内容（到下一个同级或更高级标题为止）
	for (let i = 0; i < sections.length; i++) {
		const current = sections[i]!;
		const nextSameOrHigher = sections.find(
			(s, j) => j > i && s.level <= current.level
		);
		const endLine = nextSameOrHigher
			? nextSameOrHigher.lineNumber - 2
			: lines.length - 1;
		current.content = lines
			.slice(current.lineNumber, endLine + 1)
			.join('\n')
			.trim();
	}

	return sections;
}

// ─── 模块文档校验 ─────────────────────────────────────────

function validateModuleDoc(filePath: string, content: string): ValidationResult {
	const errors: ValidationError[] = [];
	const warnings: ValidationError[] = [];
	const lines = content.split('\n');

	const addError = (line: number, rule: string, message: string) => {
		errors.push({ file: filePath, line, rule, message, severity: 'error' });
	};
	const addWarning = (line: number, rule: string, message: string) => {
		warnings.push({ file: filePath, line, rule, message, severity: 'warning' });
	};

	// 1. Frontmatter 校验
	const parsed = parseFrontmatter(content);
	if (!parsed) {
		addError(1, 'frontmatter-exists', 'Frontmatter 缺失：文档必须以 --- 开头的 YAML frontmatter 起始');
		return { file: filePath, errors, warnings, passed: false };
	}

	const { frontmatter, bodyStartLine } = parsed;

	// 1.1 必填字段检查
	for (const field of REQUIRED_FRONTMATTER_FIELDS) {
		if (!(field in frontmatter) || !(frontmatter as Record<string, unknown>)[field]) {
			addError(1, 'frontmatter-required', `Frontmatter 缺少必填字段: ${field}`);
		}
	}

	// 1.2 版本格式
	if (frontmatter.version && !SEMVER_REGEX.test(frontmatter.version)) {
		addError(1, 'frontmatter-version', `版本号格式错误: "${frontmatter.version}"，应为 X.Y.Z`);
	}

	// 1.3 日期格式
	if (frontmatter.lastUpdated && !DATE_REGEX.test(frontmatter.lastUpdated)) {
		addError(1, 'frontmatter-date', `日期格式错误: "${frontmatter.lastUpdated}"，应为 YYYY-MM-DD`);
	}

	// 1.4 状态值
	if (frontmatter.status && !VALID_STATUS_VALUES.includes(frontmatter.status)) {
		addError(1, 'frontmatter-status', `状态值无效: "${frontmatter.status}"，有效值: ${VALID_STATUS_VALUES.join(', ')}`);
	}

	// 2. 章节校验
	const sections = extractSections(lines, bodyStartLine);
	const h2Sections = sections.filter(s => s.level === 2);
	const h2Titles = h2Sections.map(s => s.title);

	// 2.1 必需章节存在性
	for (const required of REQUIRED_SECTIONS) {
		if (!h2Titles.includes(required.title)) {
			addError(bodyStartLine + 1, 'section-required', `缺少必需章节: "## ${required.title}"`);
		}
	}

	// 2.2 章节顺序校验（必需章节之间的相对顺序）
	const requiredTitles = REQUIRED_SECTIONS.map(s => s.title);
	const foundRequiredIndices: number[] = [];
	for (const rt of requiredTitles) {
		const idx = h2Titles.indexOf(rt);
		if (idx !== -1) {
			foundRequiredIndices.push(idx);
		}
	}
	for (let i = 1; i < foundRequiredIndices.length; i++) {
		if (foundRequiredIndices[i]! < foundRequiredIndices[i - 1]!) {
			const currentTitle = requiredTitles[i];
			const prevTitle = requiredTitles[i - 1];
			addError(
				h2Sections[foundRequiredIndices[i]!]?.lineNumber ?? 0,
				'section-order',
				`章节顺序错误: "## ${currentTitle}" 应在 "## ${prevTitle}" 之后`
			);
		}
	}

	// 2.3 概述章节内容检查
	const overviewSection = h2Sections.find(s => s.title === '概述');
	if (overviewSection && overviewSection.content) {
		const paragraphs = overviewSection.content
			.split(/\n\n+/)
			.filter(p => p.trim().length > 0 && !p.trim().startsWith('<!--'));
		if (paragraphs.length > 3) {
			addWarning(overviewSection.lineNumber, 'overview-length', `概述章节超过 3 段（当前 ${paragraphs.length} 段），建议精简`);
		}
	}

	// 2.4 模块依赖表格检查
	const depSection = h2Sections.find(s => s.title === '模块依赖');
	if (depSection && depSection.content) {
		if (!depSection.content.includes('|')) {
			addWarning(depSection.lineNumber, 'dependencies-table', '模块依赖章节应包含表格');
		}
	}

	// 2.5 变更记录检查
	const changelogSection = h2Sections.find(s => s.title === '变更记录');
	if (!changelogSection) {
		addWarning(lines.length, 'changelog-missing', '建议添加 "## 变更记录" 章节追踪文档变更');
	}

	return { file: filePath, errors, warnings, passed: errors.length === 0 };
}

// ─── 编码规范校验 ─────────────────────────────────────────

function validateCodingConventions(filePath: string, content: string): ValidationResult {
	const errors: ValidationError[] = [];
	const warnings: ValidationError[] = [];
	const lines = content.split('\n');

	const addError = (line: number, rule: string, message: string) => {
		errors.push({ file: filePath, line, rule, message, severity: 'error' });
	};
	const addWarning = (line: number, rule: string, message: string) => {
		warnings.push({ file: filePath, line, rule, message, severity: 'warning' });
	};

	const seenIds = new Set<string>();

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i]!;
		const lineNum = i + 1;

		// 检测规范条目
		const idMatch = line.match(CONVENTION_ID_REGEX);
		if (!idMatch) {
			continue;
		}

		const ruleId = `R-${idMatch[1]}`;

		// 编号唯一性
		if (seenIds.has(ruleId)) {
			addError(lineNum, 'convention-unique-id', `规范编号重复: ${ruleId}`);
		}
		seenIds.add(ruleId);

		// 扫描该条目后面几行，检查必填字段
		const blockLines: string[] = [];
		for (let j = i + 1; j < Math.min(i + 15, lines.length); j++) {
			const nextLine = lines[j]!;
			// 遇到下一个 ### 或 ## 停止
			if (nextLine.match(/^#{2,3}\s/)) {
				break;
			}
			blockLines.push(nextLine);
		}
		const blockText = blockLines.join('\n');

		for (const field of CONVENTION_REQUIRED_FIELDS) {
			if (!blockText.includes(`**${field}**`)) {
				addError(lineNum, 'convention-field', `规范条目 ${ruleId} 缺少必填字段: ${field}`);
			}
		}

		// 检查级别值
		const levelMatch = blockText.match(/\*\*级别\*\*:\s*(.+)/);
		if (levelMatch) {
			const level = levelMatch[1]!.trim();
			if (!CONVENTION_VALID_LEVELS.includes(level)) {
				addWarning(lineNum, 'convention-level', `规范条目 ${ruleId} 级别值无效: "${level}"，有效值: ${CONVENTION_VALID_LEVELS.join(', ')}`);
			}
		}

		// 检查状态值
		const statusMatch = blockText.match(/\*\*状态\*\*:\s*(.+)/);
		if (statusMatch) {
			const status = statusMatch[1]!.trim();
			if (!CONVENTION_VALID_STATUSES.includes(status)) {
				addWarning(lineNum, 'convention-status', `规范条目 ${ruleId} 状态值无效: "${status}"，有效值: ${CONVENTION_VALID_STATUSES.join(', ')}`);
			}
		}

		// 检查规则描述
		if (!blockText.includes('**规则描述**')) {
			addError(lineNum, 'convention-description', `规范条目 ${ruleId} 缺少规则描述`);
		}
	}

	return { file: filePath, errors, warnings, passed: errors.length === 0 };
}

// ─── 索引文档校验 ─────────────────────────────────────────

function validateIndex(filePath: string, content: string): ValidationResult {
	const errors: ValidationError[] = [];
	const warnings: ValidationError[] = [];
	const lines = content.split('\n');

	const addWarning = (line: number, rule: string, message: string) => {
		warnings.push({ file: filePath, line, rule, message, severity: 'warning' });
	};

	// 检查索引中引用的文档文件是否存在
	const docDir = path.dirname(filePath);
	const linkRegex = /\[查看\]\(([^)]+)\)/g;

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i]!;
		let match;
		while ((match = linkRegex.exec(line)) !== null) {
			const targetPath = path.resolve(docDir, match[1]!);
			if (!fs.existsSync(targetPath)) {
				addWarning(i + 1, 'index-link-broken', `索引链接指向不存在的文件: ${match[1]}`);
			}
		}
	}

	return { file: filePath, errors, warnings, passed: errors.length === 0 };
}

// ─── 自动检测文档类型 ─────────────────────────────────────

type DocType = 'module' | 'conventions' | 'index' | 'unknown';

function detectDocType(filePath: string, content: string): DocType {
	const basename = path.basename(filePath);
	if (basename === 'INDEX.md') {
		return 'index';
	}
	if (basename === 'CODING-CONVENTIONS.md') {
		return 'conventions';
	}
	if (content.trimStart().startsWith('---')) {
		return 'module';
	}
	return 'unknown';
}

// ─── 文件收集 ──────────────────────────────────────────────

function collectDocFiles(dir: string): string[] {
	const results: string[] = [];

	if (!fs.existsSync(dir)) {
		return results;
	}

	const entries = fs.readdirSync(dir, { withFileTypes: true });
	for (const entry of entries) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name !== 'validator' && entry.name !== 'templates') {
				results.push(...collectDocFiles(fullPath));
			}
		} else if (entry.name.endsWith('.md')) {
			results.push(fullPath);
		}
	}

	return results;
}

// ─── 输出格式化 ────────────────────────────────────────────

function formatResults(results: ValidationResult[]): string {
	const lines: string[] = [];
	let totalErrors = 0;
	let totalWarnings = 0;

	for (const result of results) {
		const relPath = path.relative(process.cwd(), result.file);

		if (result.errors.length === 0 && result.warnings.length === 0) {
			lines.push(`  PASS  ${relPath}`);
			continue;
		}

		lines.push(`  ${result.passed ? 'WARN' : 'FAIL'}  ${relPath}`);

		for (const err of result.errors) {
			lines.push(`    L${err.line}  ERROR  [${err.rule}] ${err.message}`);
			totalErrors++;
		}
		for (const warn of result.warnings) {
			lines.push(`    L${warn.line}  WARN   [${warn.rule}] ${warn.message}`);
			totalWarnings++;
		}
	}

	lines.push('');
	lines.push(`--- 校验完成: ${results.length} 个文件, ${totalErrors} 个错误, ${totalWarnings} 个警告 ---`);

	return lines.join('\n');
}

// ─── 主入口 ────────────────────────────────────────────────

function main() {
	const args = process.argv.slice(2);
	let filesToValidate: string[];

	if (args.length > 0) {
		filesToValidate = args.map(a => path.resolve(a));
	} else {
		// 默认校验 docs/ 目录下所有 .md 文件（排除 templates/ 和 validator/）
		const docsDir = path.resolve(process.cwd(), 'docs');
		filesToValidate = collectDocFiles(docsDir);
	}

	if (filesToValidate.length === 0) {
		console.log('没有找到需要校验的文档文件。');
		process.exit(0);
	}

	console.log(`正在校验 ${filesToValidate.length} 个文档文件...\n`);

	const results: ValidationResult[] = [];

	for (const filePath of filesToValidate) {
		if (!fs.existsSync(filePath)) {
			results.push({
				file: filePath,
				errors: [{ file: filePath, line: 0, rule: 'file-exists', message: '文件不存在', severity: 'error' }],
				warnings: [],
				passed: false,
			});
			continue;
		}

		const content = fs.readFileSync(filePath, 'utf-8');
		const docType = detectDocType(filePath, content);

		switch (docType) {
			case 'module':
				results.push(validateModuleDoc(filePath, content));
				break;
			case 'conventions':
				results.push(validateCodingConventions(filePath, content));
				break;
			case 'index':
				results.push(validateIndex(filePath, content));
				break;
			default:
				results.push({
					file: filePath,
					errors: [],
					warnings: [{ file: filePath, line: 0, rule: 'doc-type-unknown', message: '无法识别文档类型，跳过校验', severity: 'warning' }],
					passed: true,
				});
		}
	}

	console.log(formatResults(results));

	const hasErrors = results.some(r => !r.passed);
	process.exit(hasErrors ? 1 : 0);
}

main();
