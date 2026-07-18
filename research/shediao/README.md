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

完成全部 40 回、身份归并和两轮尾部扫漏前，不对外声明“完整”或具体覆盖率。

## 重新初始化

```bash
npm run audit:shediao:init -- /absolute/path/to/corpus.txt
```

重新初始化会覆盖尚未完成的审计账本；进入人工审计阶段后不要运行该命令。
