# 《射雕英雄传》内容审计

本目录记录网站内容的核验过程，不收录用户提供的小说正文。

## 基准版本

- 版本：2002 年第三次修订文本（世纪新修版体系，以文件内新序为准）
- 正文：40 回
- 原文：仅在本地读取，不进入仓库或部署产物
- 识别：通过 `corpus-manifest.json` 中的 SHA-256 固定版本

## 状态文件

- `corpus-manifest.json`：语料版本、范围与纳入规则
- `chapter-ledger.jsonl`：逐回审计状态、人物与关系变化
- `identity-ledger.json`：人物名、别名、合并及排除判断
- `coverage-report.json`：覆盖率与两轮扫漏结果
- `source-ledger.json`：语料与种子名单的来源、用途和版权边界
- `manual-decisions.json`：逐回人工判断与身份归并；重新提取时保留

每回必须依次完成姓名、称谓角色、组合展开、别名归并和尾部扫漏五轮。只有五轮均完成且状态为 `audited` 的回目，才计入人工审计完成数。

## 校验账本

```bash
npm run audit:shediao:validate
```

若本地已有与清单哈希一致的原文，可附带路径同时复核全文哈希、40 回切分和逐回指纹：

```bash
npm run audit:shediao:validate -- /absolute/path/to/corpus.txt
```

当前 40 回均已完成五轮审计，身份归并与四轮全书复核完成：前两轮分别新增 6、4 位实际出场人物，因新增率高于 1% 不计为饱和轮；随后两轮均为 0 新增，满足连续两轮低于 1% 的门槛。最终账本记录 158 位实际出场人物、57 位仅被提及人物、69 个组合实体和 0 个未决身份。

在指定版本和本项目审计口径下，覆盖报告现为 `verified`。这代表流程门槛已满足，不代表对文学文本作绝对零遗漏声明。

## 当前原文状态

项目当前已恢复清单中登记的《射雕英雄传》TXT，路径为 `corpus-input/金庸-射雕英雄传txt精校版 (3).txt`。校验器要求文件大小为 1,952,980 字节且 SHA-256 为 `bed85657394265e01db47fd64375c43af2e73ce6a7fedeb16d1c57c394c2a1a3`。

逐回工作方式与批次校验规则见 `docs/BOOK_AUDIT_WORKFLOW.md`。第 1–40 回及全书扫漏均已完成；审计数据可用以下命令重新生成并校验应用层数据：

```bash
npm run audit:shediao:generate
npm run audit:shediao:validate -- "corpus-input/金庸-射雕英雄传txt精校版 (3).txt"
```

## 重新初始化

```bash
npm run audit:shediao:init -- /absolute/path/to/corpus.txt
```

重新初始化会覆盖尚未完成的审计账本；进入人工审计阶段后不要运行该命令。
