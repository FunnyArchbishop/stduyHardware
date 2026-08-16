# 硬件学习助手 / Hardware Study Companion

一套**系统学习硬件**的辅助学习工具：以 Markdown 知识库为教材本体，配套一个零依赖的交互式静态网站（模块导航、Markdown 渲染、全文搜索、学习进度追踪）。内容覆盖**零基础到进阶全链路**，中英双语（中文讲解为主、术语附英文、每章附英文摘要），每章统一包含**教材正文 + 实例代码 + 论文精读 + 练习**。

> **关于"一生一芯"**：本工具将[一生一芯（One Student One Chip）](https://ysyx.oscc.cc/)式的处理器设计实战作为**一个模块（模块 07）**纳入学习路径，其体量被严格控制在**全部内容的 20% 以内**（实测 **6.9%**，构建时自动审计）。其余 93%+ 的内容来自电路、数字逻辑、组成原理、体系结构、验证、SoC、物理设计、领域专用架构等方向的教材体系与经典论文体系（50+ 篇）。

## 内容规模 / Scale

- **11 个模块、49 章 + 3 个附录**，共 **12,777 行、约 32.3 万字符**（以 `node build.js` 输出为准）
- 每章：双语标题 → 中英导语 → 英文 Abstract → 4~8 个二级小节 → 核心术语表 → 实例代码（标注运行命令）→ 论文精读五段式 → 分层练习 → 参考资料
- 实测各模块体量占比：

| 模块 | 内容 | 占比 |
| --- | --- | --- |
| 00 导论与学习地图 | 芯片全景、路线图、黄金时代、抽象层次 | 6.8% |
| 01 电路基础 | 电路定律、MOSFET/CMOS、噪声容限 | 5.4% |
| 02 数字逻辑设计 | 布尔代数、组合/时序逻辑、FSM、时序分析 | 9.3% |
| 03 计算机组成原理 | 数据表示、ALU、数据通路、存储层次、I/O | 8.9% |
| 04 计算机体系结构 | ISA、流水线、ILP/Tomasulo、缓存一致性、多核、量化方法 | 13.9% |
| 05 HDL 与数字系统工程 | Verilog、编码风格、SystemVerilog、仿真调试、FPGA | 11.4% |
| 06 验证与测试 | 方法论、UVM、形式验证、DFT/测试 | 8.8% |
| 07 处理器设计实战（一生一芯式） | 模拟器、五级流水、AM/SoC、流片之路 | **6.9% ✓ ≤20%** |
| 08 片上系统设计 | AMBA/AXI、外设、DMA、软硬件协同 | 10.3% |
| 09 物理设计与芯片制造 | 综合、布局布线、开源 EDA 流、制造与封装 | 7.6% |
| 10 领域专用架构与前沿 | DSA/TPU、脉动阵列、GPU、存内计算、Chiplet/香山 | 10.8% |

## 快速开始 / Quick Start

**方式一（推荐）：交互式网站**

1. 安装 [Node.js](https://nodejs.org/)（仅构建时需要一次）；
2. 双击 `start.bat` —— 自动执行 `node build.js` 构建数据并启动本地服务器；
3. 浏览器打开 http://127.0.0.1:8080/site/ ；
4. 也可以不启动服务器：构建后直接双击 `site/index.html`（纯静态、可离线打开）。

**方式二：只读 Markdown** —— 用 Obsidian / Typora / VS Code 直接打开 `docs/` 目录阅读。

## 网站功能 / Features

- 🌐 **模块目录树**：11 模块 + 附录可折叠导航，显示每模块"已学/总章数"
- 🔍 **全文搜索**：按标题、英文标题、标签、正文检索，结果带上下文摘要
- ✅ **学习进度追踪**：每章"标记为已学"，进度存于浏览器 localStorage，侧栏显示总进度条
- 📖 **章节导航**：上一章/下一章、章节元信息（模块/难度/字数/标签）
- 🎨 **自适应布局**：移动端侧栏抽屉式展开，支持打印（打印自动隐藏导航）

## 目录结构 / Layout

```
stduy硬件/
├── docs/                     # 教材知识库（Markdown，本工具的内容本体）
│   ├── README.md             # 知识库主页（网站首页即渲染此文件）
│   ├── manifest.json         # 模块清单（新增模块需在此登记）
│   ├── _template.md          # 章节模板（新增章节请复制此模板）
│   ├── modules/              # 11 个模块（00-intro ~ 10-dsa-frontiers）
│   └── appendix/             # 00 论文清单 / 01 术语表 / 02 工具速查
├── scripts/                  # 构建与校验脚本
│   ├── test-render.js        #   Markdown 渲染器单元测试
│   ├── check-chapters.js     #   章节结构与 front matter 完整性检查
│   └── final-audit.js        #   一键验收（体量占比 + 完整度 + 结构 + 渲染）
├── site/                     # 网站壳（index.html + style.css + app.js + data.js）
│   └── data.js               # 构建产物：全部教材内容的打包数据（自动生成）
├── build.js                  # 构建脚本：Markdown → site/data.js（含体量占比审计）
├── server.js                 # 零依赖本地静态服务器（node server.js）
└── start.bat                 # 一键构建 + 启动（Windows）
```

## 学习路径建议 / Suggested Paths

| 目标 | 路径 | 周期参考 |
| --- | --- | --- |
| 打基础（本科主干） | 00 → 01 → 02 → 03 → 04 | 3~4 个月 |
| 工程实践（写代码） | 02 → 05 → 06 → 07 → 08 | 4~6 个月 |
| 芯片后端（物理设计） | 01 → 02 → 09 | 2~3 个月 |
| 科研方向（架构研究） | 04 → 10 + 附录论文清单精读 | 6 个月以上 |

学习节奏建议：每章按"**正文 → 实例（亲手跑一遍）→ 练习 → 论文精读**"的顺序推进；论文精读不要跳过——它是理解每个领域"来龙去脉"的关键，也是本工具区别于普通教程的核心设计。

## 质量与验收 / Verification

本项目自带三层自动化校验，全部为原生 Node 实现、无第三方依赖：

```bash
node scripts/test-render.js docs/modules/00-intro/00-1-panorama.md  # 渲染器测试（可传多个文件）
node scripts/check-chapters.js                                       # 49 章结构/front matter 检查
node scripts/final-audit.js                                          # 一键全量验收
node build.js                                                        # 构建 + 体量占比审计
```

`final-audit.js` 会输出：① 各模块章节完整度与字符量占比（**校验一生一芯 ≤ 20%**）；② 章节结构检查（必备小节、双语标题、体量范围）；③ 全部文档的 Markdown 渲染测试。当前全量验收结果：**49/49 章通过、53/53 文档渲染通过、一生一芯占比 6.9%**。

## 维护与扩展 / Extending

1. **新增章节**：复制 `docs/_template.md` 到对应模块目录，改写 front matter（module/chapter/title/tags/level/weight 必填）与正文；
2. **新增模块**：在 `docs/manifest.json` 的 `modules` 数组中登记目录，再创建章节文件；
3. 运行 `node build.js` 重新生成 `site/data.js`，运行 `node scripts/final-audit.js` 复验；
4. `build.js` 每次构建都会打印各模块占比，用于持续监控"一生一芯 ≤ 20%"约束。

## 常见问题 / FAQ

**Q：为什么双击 index.html 就能用，不需要服务器？**
构建产物 `site/data.js` 通过 `<script>` 标签注入全部内容，`file://` 协议下即可加载；`server.js` 只是可选的增强（更好的缓存行为、支持移动端访问）。

**Q：学习进度存在哪里？**
浏览器 localStorage（键 `hw-study-progress-v1`），换浏览器/清除站点数据会丢失；网站底部有"重置进度"按钮。

**Q：实例代码都能直接跑吗？**
各实例均标注了运行命令与依赖工具（iverilog、Verilator、Python、Yosys、OpenLane 等），工具安装见 `docs/appendix/02-tools.md`。个别标注"骨架/教学版"的代码用于讲解结构，正文中已注明其适用边界。

**Q：如何参与一生一芯？**
见 `docs/modules/07-ysyx-practicum/07-4-ysyx-program.md` 的参与路线图，官方入口 https://ysyx.oscc.cc/ 。

## 说明 / Notes

- 本工具的教材内容为**辅助学习材料**，基于公开课程体系、教材与论文重新组织撰写，不可替代原版教材（如 *Computer Organization and Design*、*Computer Architecture: A Quantitative Approach*、*CMOS VLSI Design* 等），建议配合原书学习；
- 所有引用论文的完整清单见 `docs/appendix/00-papers.md`，术语定义见 `docs/appendix/01-glossary.md`；
- 内容由多智能体并行撰写并经自动校验，个别数值/史实请以参考文献原文为准；发现错误欢迎直接修改对应 Markdown 文件后重新构建。
