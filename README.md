# 江湖谱

金庸武侠人物关系互动图谱。项目保留十四部作品的全景关系网络，并以《射雕英雄传》作为首个深度产品化入口。

## 当前产品入口

- `/`：金庸宇宙全景图谱
- `/shediao`：《射雕英雄传》独立卷首
- `/shediao/map`：《射雕英雄传》纯净关系图
- `/shediao/characters/:id`：可分享人物档案
- `/shediao/topics/:slug`：天下五绝、江南七怪、全真七子专题
- `/game`：从《射雕英雄传》开始的十四部线性大关
- `/game/:bookId`：单书十题关系链积分挑战；满分 1000，达到 600 分通关
- `/game/huashan`：跨书“华山论剑”入口

《射雕》视图使用分作品人物档案和关系范围，默认不混入《神雕侠侣》的生平与关系剧透。

## 技术栈

- React 19、TypeScript、Vite
- Tailwind CSS 4
- D3 Force、Drag 与 Zoom
- React Router
- Vitest 数据完整性测试

## 本地运行

```bash
npm install
npm run dev
```

默认地址为 `http://localhost:3000`。

## 质量检查

```bash
npm run lint
npm test
npm run build
```

数据测试会检查人物 ID、关系端点、作品过滤、跨书剧透和专题名单完整性。

## 数据结构

人物基础数据位于 `src/data/`。跨作品人物可以通过 `profiles` 保存每一部作品中的身份、生平和武功；关系由聚合层自动标记所属作品。

页面与图谱组件位于：

- `src/pages/`
- `src/components/`
- `src/data/`

原著文件放入本地 `corpus-input/` 目录，该目录不进入 Git。审计账本和覆盖率报告位于 `research/`。

正式发布前仍应完成内容校对、版权评估和部署环境的 SPA 路由回退验证。
