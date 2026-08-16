---
module: "09"
module_title: "物理设计与芯片制造"
module_title_en: "Physical Design & Fabrication"
chapter: "9.2"
title: "物理设计流程"
title_en: "The Physical Design Flow"
tags: [floorplan, placement, CTS, routing, signoff]
level: 进阶
weight: 20
---

# 9.2 物理设计流程 / The Physical Design Flow

> 一句话中文导语：物理设计把门级网表"摆"进芯片、"连"起来，并让它跑得够快、做得出来。
> One-sentence English lead: Physical design places a gate-level netlist onto silicon, wires it up, and makes it fast enough to manufacture.

## Abstract

Physical design transforms the synthesized gate-level netlist into a manufacturable layout, following the classic flow of floorplanning, placement, clock tree synthesis, routing, and signoff. This chapter explains the physical structure of standard cells and why placement and routing are NP-hard combinatorial problems solved with heuristics. We study clock tree synthesis as a skew-balancing problem, global versus detailed routing with congestion, parasitic extraction, and the signoff checks of STA, DRC, and LVS. Power-integrity issues (IR drop, electromigration) and the iterative nature of timing closure round out the picture.

## 1. 物理设计全流程 / The Full Flow

**物理设计（physical design）** 承接第 9.1 章的门级网表，产出**版图（layout/GDSII）**，也就是"能在晶圆上制造出来的几何图形"。它是一条相对固定的流水线：

1. **布局规划（floorplan）**：划分芯片区域，摆放宏单元（如 SRAM、模拟模块）、确定 IO 焊盘（pad）位置、规划电源网络（power grid）与电源环。
2. **布局（placement）**：把成千上万的标准单元摆到具体位置。目标是让连线尽量短、拥塞尽量低、时序尽量好。
3. **时钟树综合（Clock Tree Synthesis, CTS）**：为时钟信号构造均衡的缓冲器树，让时钟尽可能"同时"到达所有触发器。
4. **布线（routing）**：完成所有信号的实际连线，分**全局布线（global routing）** 与**详细布线（detailed routing）** 两步。
5. **签核（signoff）**：对最终版图做寄生参数提取（parasitic extraction）、**静态时序分析（Static Timing Analysis, STA）**、**DRC（设计规则检查）** 与 **LVS（版图与原理图一致性检查）**，全部通过才允许交付制造（**流片，tape-out**）。

这条流水线并非"跑一遍就完"。实践中，从 placement 到 signoff 往往要**迭代**：布线后发现时序不达标，就得回头重新布局或重综合，甚至修改约束。这种反复打磨直到满足所有指标的过程叫**设计收敛（timing closure）**。

## 2. 标准单元的物理概念 / Standard Cell Physical View

在版图里，标准单元不是"自由的方块"，而是被严格约束的几何对象（承接第 9.1 章的单元抽象）。

- **行（row）**：单元排成一行行，所有单元**高度相同**（如 SkyWater 130nm 的 HD 单元高约 3.3 µm），行高决定布线轨（track）的容量。
- **电源轨（power rail）**：每行上下边缘是交替的 `VDD` 与 `VSS` 金属线，单元翻转后自动接到相邻电源轨。多个单元"肩并肩"就共享了电源。
- **引脚（pin）位置**：单元的输入输出引脚通常落在网格交点上，方便布线器把金属线从单元内部引出到布线通道。
- **单元朝向与镜像**：单元可以左右镜像（mirror）、甚至翻转，以优化连线；这也是布线器可用的自由度之一。

布局器看到的就是"一堆等高矩形，每个矩形带若干引脚，要放进若干行里，并满足不重叠、对齐电源轨"的几何约束，同时优化连线与拥塞。

## 3. 布局布线问题的本质 / Placement & Routing as NP-Hard Problems

布局和布线看似"摆格子、连线条"，本质却是极其困难的**组合优化（combinatorial optimization）** 问题。

- 布局（placement）可建模为**二次分配 / 划分**：把 n 个可移动单元放进 n 个位置，使总连线长度（wirelength）最小。n 达到百万量级时，穷举（n! 种排列）完全不可能。
- 布线（routing）可建模为在网格上为每张"网（net）"找一条连通路径，且不同网不能短路、要满足间距规则。它包含 NP 难的子问题（如斯坦纳树 Steiner tree 与通道布线）。

因此现实工具一律用**启发式（heuristic）** 与**解析式**方法：布局用二次布局（quadratic placement）先求近似解，再用模拟退火（simulated annealing）、力导向（force-directed）等迭代改进；布线用迷宫算法（maze routing，如 Lee/Dijkstra 算法）、基于模式的快速方法等。理解"这是 NP 难问题、所以没有完美解、只能迭代逼近"是理解整个物理设计的思想基石。这一点正是 Kahng 教材（见论文精读）用"图划分到时序收敛"串起来的主线。

## 4. 时钟树综合 CTS / Clock Tree Synthesis

时钟是最"苛刻"的信号：它要扇出到芯片上几十万个触发器，且希望**同时到达**。如果时钟到达不同触发器的时间差——**时钟偏斜（clock skew）**——太大，就会吃掉本可用于数据传递的时间预算（有效周期被压缩），导致建立违例。

**时钟树综合（CTS）** 构造一棵从时钟源到各触发器的缓冲器树：

- **H 树（H-tree）**：几何上对称的树，每级把信号一分为二，路径长度物理上相等，偏斜最小，但布线代价高、对障碍物不灵活。
- **网格（clock mesh/grid）**：把时钟布成覆盖全芯片的网格，触发器就近接入，鲁棒性好但功耗大，用于高频 CPU。
- **平衡缓冲树（buffered tree）**：工业主流，按负载插缓冲器、调整各支路长度与缓冲器级数，用"导线延迟 + 缓冲器延迟"的模型计算并平衡各叶子延迟。

CTS 还常引入**有用偏斜（useful skew）**：故意让某些触发器"早一点"或"晚一点"收到时钟，把时间从宽松路径挪给紧张路径。此外，现代设计用**时钟门控（clock gating）** 配合 CTS 在空闲时关断时钟以省功耗。

## 5. 布线：全局与详细布线、拥塞 / Global & Detailed Routing, Congestion

布线分两层抽象，避免"直接在全芯片网格上精细连线"带来的爆炸性复杂度。

- **全局布线（global routing）**：把芯片划分成大块（g-cell/网格单元），为每张网规划"从源到各 sink 走哪几个大块"的粗略路径。它主要解决**拥塞（congestion）**——太多线要穿过同一个区域。拥塞会导致局部没有布线资源，是布局质量的重要反馈信号。
- **详细布线（detailed routing）**：在每个大块内部，把粗略路径落实为具体的金属层、轨道（track）、通孔（via），满足最小间距、最小宽度、禁止区等**设计规则（DRC）**，并尽量修掉短路/开路。

金属层越多，布线资源越丰富，但每层通孔（via）都会带来额外电阻与电容。关键路径往往要"走高层金属"（高层线宽、间距大，电阻小），信号线走低层。布线完成后的寄生电阻电容（RC）会显著改变时序，所以布线后的 STA 才真正接近真实。

## 6. 寄生参数提取与签核 / Parasitic Extraction & Signoff

布线完成后，每根线都有真实的几何形状，据此可提取**寄生参数（parasitic）**：电阻 R、电容 C（高速工艺还要考虑电感 L）。**寄生参数提取（parasitic extraction, PEX）** 产出 `SPEF` 等标准文件，交给 STA 工具。

**签核（signoff）** 是交付前的最终验收，三大件缺一不可：

- **STA（静态时序分析）**：不靠仿真，穷举所有时序路径，检查建立/保持是否满足（见第 9.1 章 SDC 与附录术语）。签核 STA 使用"最坏工艺角"的延迟模型，并考虑片上变异（OCV/on-chip variation）。
- **DRC（Design Rule Check）**：检查版图是否违反制造规则——线太窄、间距太小、通孔包围不足等。违反 DRC 的版图无法被 fab 制造。
- **LVS（Layout Versus Schematic）**：把版图反向抽取出电路，与门级网表逐一对齐，证明"你画的"和"你设计的"是同一个电路，杜绝版图阶段的意外断/短路。

三者全过，才算完成签核，可交付流片。

## 7. 功耗分析与电源完整性 / Power Analysis, IR Drop & EM

现代芯片的电源网络不是理想的 0 欧姆导线。大电流流过电源网格的电阻会在局部造成**电压降（IR drop）**：离电源焊盘远的单元实际 `VDD` 可能低于额定值，导致单元变慢甚至功能错误。

- **IR drop 分析**：计算电源网络上各点的电压降，定位"饿肚子"的区域，通过加粗电源线、加密网格、增加电源焊盘来修复。
- **电迁移（electromigration, EM）**：大电流密度长期流过细金属线时，电子"推"动金属原子迁移，最终可能使导线断裂或短路。EM 规则限制每条线允许的电流密度，由电流大小与寿命要求决定。

这两项与 STA 并列，是现代签核的"第四、第五大件"，尤其在高性能 CPU/GPU 中决定性影响可靠性。

## 8. 设计收敛：迭代思想 / Timing Closure as Iteration

**设计收敛（timing closure）** 描述的是一条反复的路径：**布局 → 时序估算 → 布线 → 寄生提取 → STA → 不满足则回头**。每一轮都要决定"回到哪一步、改什么"：

- 布线后发现某路径太长 → 回头给关键单元**更高的权重**重新布局，把它们拉近；
- 拥塞导致布线绕远 → 调整 floorplan 或单元密度（density screen）；
- 时钟偏斜太大 → 重跑 CTS 或手动调整；
- 实在优化不动 → 回到综合（9.1 章）重写 RTL 或改约束。

工程上，收敛是"约束 → 分析 → 修复"的闭环，常以"达到零违例（或可签核的少量违例）"为结束标志。理解"物理设计没有一次性解，只有迭代逼近"，是本章最重要的心智模型。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 布局规划 | Floorplan | 划分区域、摆放宏单元与 IO、规划电源 |
| 布局 | Placement | 决定标准单元的具体位置 |
| 时钟树综合 | Clock Tree Synthesis (CTS) | 均衡时钟到达时间 |
| 布线 | Routing | 完成所有信号线的实际连线 |
| 拥塞 | Congestion | 布线资源需求超过供给的区域 |
| 静态时序分析 | Static Timing Analysis (STA) | 不靠仿真验证所有时序路径 |
| 设计规则检查 | Design Rule Check (DRC) | 检查版图是否满足制造规则 |
| 版图与原理图一致性 | Layout Versus Schematic (LVS) | 证明版图与网表电路一致 |
| 电迁移 | Electromigration (EM) | 大电流导致金属原子迁移的失效 |
| 设计收敛 | Timing closure | 迭代优化直至满足所有指标 |

## 实例 / Examples

### 例 1：物理设计各阶段的输入/输出产物

下表给出每个阶段"吃进什么、吐出什么"，是理解流程与工具链的骨架：

| 阶段 | 输入 | 输出 | 关键工具/产物 |
| --- | --- | --- | --- |
| 综合 | RTL + .lib + SDC | 门级网表 | Yosys/DC → `.v` 网表 |
| 布局规划 | 网表 + 面积/IO 约束 | 版图框架 + 电源规划 | Floorplan DEF |
| 布局 | 网表 + 行/电源 + 目标 | 单元坐标 | Placement DEF |
| 时钟树综合 | 布局 + 时钟定义 | 均衡时钟树 | CTS DEF + clock report |
| 布线 | 布局 + 时钟树 | 完整连线 | Routed DEF + GDSII |
| 签核 | 布线版图 + SDC | 通过报告 | STA/DRC/LVS/PEX 报告 |

其中 **DEF（Design Exchange Format）** 记录"谁在哪"（单元位置、行、布线网格），**LEF（Library Exchange Format）** 记录单元抽象视图（尺寸、引脚、阻挡层），二者与 `.lib`、网表共同构成物理设计的标准数据接口。

### 例 2：一次"设计收敛"的故事化案例

> 团队拿到一个 300 MHz 的小型 SoC 网表。第一次布局布线后，STA 报告 **34 条建立违例**，最差一条 slack 为 −0.18 ns（负 slack 表示晚了）。
>
> 工程师先看**拥塞图**：发现 ALU 到寄存器堆之间布线拥挤，线绕了远路。于是**第一步**：提高这两块区域的单元密度权重，重新布局，违例降到 9 条。
>
> **第二步**：检查时钟报告，发现两个时钟支路偏斜 120 ps，吃掉不少预算。重跑 CTS 并把这两支归入同一时钟组，违例降到 3 条。
>
> **第三步**：剩下的 3 条都在同一条关键路径上——一条 5 级异或的加法器链。物理层已到极限，于是回到**综合**，用"逻辑重构"把它平衡成 3 级（见 9.1 章），面积略增但路径变短。
>
> 最终重跑全流程，slack 全部为正，DRC/LVS 通过，签核交付。整个收敛过程花了 4 轮迭代，充分体现"布局—时序—修复"的闭环。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：*VLSI Physical Design: From Graph Partitioning to Timing Closure*（第 1 章）
- 作者 / Authors：Andrew B. Kahng, Jens Lienig, Igor L. Markov, Jin Hu
- 发表 / Venue & Year：Springer, 2011（**教材精读**，替代论文）

### 背景 / Background
物理设计在 20 世纪末从"手工画版图"演变为高度自动化的工业流程，但其中涉及的图论、优化与算法散见于各领域。本书（也常作为开放课件发布）第一次把这些方法系统串联，是物理设计方向的标准教材。第 1 章给出全貌与问题定义，是本章流程框架的直接来源。

### 核心方法 / Key Ideas
第 1 章把物理设计抽象为一系列图论问题：**图划分（graph partitioning）** 用于把网表切分到可管理的块，**布局（placement）** 是二次分配问题的近似求解，**布线（routing）** 是斯坦纳树与迷宫搜索，**时序收敛（timing closure）** 则把这些目标统一在延迟预算之下。教材强调"每步优化都会影响后续步骤"，因此提出用**连续收敛（continuous convergence）** 而不是孤立优化来组织流程。

### 结论 / Conclusions
物理设计的每个子问题都是 NP 难或近似困难的，工程上靠分层抽象（全局/详细）与启发式迭代逼近；时序收敛不是某个工具的单一动作，而是贯穿流程的持续过程。教材主张从"图划分到时序收敛"的完整视角理解物理设计，而非孤立记忆工具命令。

### 对学习的启示 / Takeaways
一是建立"整条链路"的 mental model：综合的每个决定都会在布局布线时被放大或抵消；二是记住 NP 难这一底色，理解为什么工具"慢"且"结果不确定"；三是把拥塞、偏斜、IR drop 都视为"预算"问题——它们与 slack 一样，是需要分配和平衡的资源。

## 练习 / Exercises

1. （基础）按先后顺序列出物理设计的 5 个主要阶段，并各写一句它在"输入→输出"上做了什么。
2. （基础）解释为什么标准单元必须"等高"且电源轨位置对齐；这给布局器带来哪些便利？
3. （进阶）时钟偏斜过大为什么会导致建立违例？结合 `T_clk − tsu ≥ t_comb + t_skew` 这一近似关系说明。
4. （思考）假设布线后出现大量 DRC 违例且集中在某一区域，试从拥塞、单元密度、floorplan 三个角度提出排查与修复思路。

## 参考资料 / References

1. *VLSI Physical Design: From Graph Partitioning to Timing Closure* — A. B. Kahng, J. Lienig, I. L. Markov, J. Hu, Springer, 2011.（教材）
2. *CMOS VLSI Design: A Circuits and Systems Perspective* — N. H. E. Weste & D. M. Harris, Pearson.（教材）
3. *An Introduction to VLSI Physical Design* — M. Sarrafzadeh & C. K. Wong, McGraw-Hill, 1996.
4. OpenROAD 文档（开源布局布线/CTS/STA 流程）— https://openroad.readthedocs.io/
5. LEF/DEF 语言参考 — Cadence Design Systems, LEF/DEF Reference.
