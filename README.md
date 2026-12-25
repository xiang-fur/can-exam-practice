# 广州白云机场长期证考试刷题工具

面向「2025白云机场长期证考试题库（长期证新办考试）」的轻量级纯前端 HTML5 刷题工具，采用现代半透明磨砂视觉风格与原生 ES Modules 模块化架构，无需后端与构建打包，部署至 GitHub Pages 即可在手机与桌面端直接使用。

- **题库规模**：共 535 题（单选题 171 题、判断题 364 题），分 7 大分类（含第 7 类飞行区安全知识 77 张配图）
- **开源 / 源码可用协议**：`MIT + NO CLAUDE (MITNC-1.0)`（详见 [LICENSE](./LICENSE)）

## 特性

- **题库范围按需选择**：首次打开时自动弹出独立「题库范围选择」弹窗（也可随时点击顶栏设置旁的按钮调整），1～5 类设为「必选」锁定，6 类「引领人」与 7 类「飞行区安全知识」设为「可选」自由勾选，保存后持久化至 `localStorage` 且不再主动弹出；实时联动首页总题数与顺序练习、随机刷题、模拟考试出题范围，未纳入范围的分类隐藏进度与刷题入口且不可点击。
- **图文题目与灯箱放大预览**：支持题干配图与 2×2 选项配图懒加载渲染，点击任意题目或选项图片即可全屏灯箱（Lightbox）放大检视机场标志牌细节，练习、模考复盘与搜题背题模式同步支持。
- **现代磨砂界面 & 高易读性优化**：半透明磨砂层次、悬浮顶栏与底部操作栏，阅读区专门提高对比度与不透明度，兼顾通透质感与长时间刷题的文字清晰度，良好适配移动端单手操作与桌面端浏览。
- **浏览器接口自适应夜间模式**：通过 `window.matchMedia('(prefers-color-scheme: dark)')`、`color-scheme` 与动态 `<meta name="theme-color">` 实时跟随系统深浅色切换，同时支持在设置或顶栏一键手动切换。
- **题库逻辑与 UI 彻底解耦**：题库加载、检索、抽题与判题逻辑封装在独立的 `./js/question-bank.js` 模块中，无任何 DOM 依赖，可独立引入或替换题库数据源。
- **完整刷题模式**：分类顺序/随机练习、全库顺序/随机刷题、模拟考试（自定义题数与时长、倒计时交卷、自动评分与错题解析）、错题本重练、收藏夹。
- **搜题与背题模式**：支持按题干或选项关键词高亮检索、分类/题型筛选、一键显示全部答案，以及直接刷当前筛选结果。
- **答题辅助与快捷键**：答对自动跳下一题开关、底部抽屉答题卡、二次确认清理本地数据、桌面端键盘快捷键（`A-D`/`1-4` 选答案，`←`/`→` 切题，`S` 收藏，`G` 答题卡）。
- **WebApp / PWA 离线适配**：提供 `manifest.webmanifest`、主屏幕应用图标与离线 Service Worker 缓存，支持添加到手机主屏幕全屏离线刷题；首页内置非强制安装引导卡片，点击关闭后自动记录永久不再显示。
- **判断错题自动纠正**：所有答案为「错误」的判断题均附带基于题库交叉核对的「正确应为」说明，帮助准确记忆规范。
- **纯本地存储**：通过浏览器 `localStorage` 保存各分类进度、错题本、收藏与偏好设置，无需登录。

## 项目结构

```text
.
├── index.html             # 页面骨架（ES Module 入口与 WebApp 元信息）
├── style.css              # 现代磨砂样式与深浅色主题变量
├── app.js                 # UI 视图与交互控制器
├── manifest.webmanifest   # WebApp 清单文件
├── sw.js                  # 离线缓存 Service Worker
├── icons/
│   ├── apple-touch-icon.png
│   ├── icon-192.png
│   └── icon-512.png
├── js/
│   ├── question-bank.js   # 独立题库调用与判题模块（零 UI 依赖）
│   ├── storage.js         # localStorage 进度、错题与收藏存储模块
│   ├── theme.js           # 浏览器 prefers-color-scheme 自适应主题模块
│   └── webapp.js          # WebApp 适配与非强制安装引导管理模块
├── data/
│   ├── manifest.json             # 题库索引与 7 个分类统计
│   ├── all_questions.json        # 全量题目合并文件（535 题）
│   ├── 1_通行证简介.json
│   ├── 2_通行证的培训考核.json
│   ├── 3_通行证的使用.json
│   ├── 4_记分管理.json
│   ├── 5_基本知识.json
│   ├── 6_引领人.json
│   ├── 7_飞行区安全知识.json
│   └── images/cat7/*.webp        # 飞行区安全知识配图（77 张）
├── .nojekyll              # 禁用 GitHub Pages Jekyll 处理
├── LICENSE                # MIT + NO CLAUDE License (MITNC-1.0)
└── README.md
```

## 独立调用题库模块

`./js/question-bank.js` 不依赖任何界面代码，可在其他页面或脚本中直接通过原生 ES Module 引入：

```js
import { createQuestionBank, isAnswerCorrect, getCorrectAnswerText } from './js/question-bank.js';

const bank = createQuestionBank({ basePath: './data' });
const { manifest, questions } = await bank.loadAll();

// 按分类独立加载
const cat1 = await bank.loadCategory('cat1');

// 关键词检索与随机组卷
const matches = bank.search({ keyword: '身份证', type: 'single' });
const mockPaper = bank.sample(100);

// 判题（兼容 single / judge 及未来 multiple）
const q = questions[0];
console.log(isAnswerCorrect(q, 'C'), getCorrectAnswerText(q));
```

## 本地预览

由于浏览器安全策略禁止在 `file://` 协议下加载 ES 模块与读取本地 JSON，请通过本地静态服务器打开：

```bash
python3 -m http.server 8000
```

然后在浏览器访问 `http://localhost:8000`。

## 题库来源与免责声明

本项目内置题库及配套示例图片均整理自网络公开文件与学习资料，仅限个人备考与学习交流使用，不得用于任何商业用途。如相关内容涉及版权或其他合法权益问题，请联系仓库维护者，核实后将第一时间删除或调整。

## 协议（License）

本项目代码采用 **MIT + NO CLAUDE License (`MITNC-1.0`)**（`SPDX-License-Identifier: LicenseRef-MITNC-1.0`），完整条款请参阅 [LICENSE](./LICENSE)。
