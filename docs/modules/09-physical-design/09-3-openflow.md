---
module: "09"
module_title: "物理设计与芯片制造"
module_title_en: "Physical Design & Fabrication"
chapter: "9.3"
title: "开源 EDA 流"
title_en: "The Open-Source EDA Flow"
tags: [OpenLane, OpenROAD, SkyWater, KLayout, 开源流片]
level: 进阶
weight: 30
---

# 9.3 开源 EDA 流 / The Open-Source EDA Flow

> 一句话中文导语：开源工具链让"从 RTL 到真实芯片"这条过去昂贵的路变得人人可走。
> One-sentence English lead: The open-source toolchain makes the once-expensive RTL-to-silicon path accessible to everyone.

## Abstract

This chapter surveys the open-source EDA ecosystem — Yosys, OpenROAD, OpenLane, KLayout, Magic, and netgen — and the significance of the SkyWater 130 nm open PDK. We walk through the OpenLane RTL-to-GDSII flow stage by stage, explaining the artifacts produced at each step and how to read the timing and area reports. We then show how to inspect a GDSII layout in KLayout, describe the TinyTapeout path to real manufactured silicon, and finally compare the open flow against commercial tools from Synopsys and Cadence.

## 1. 开源 EDA 生态全景 / The Open-Source Ecosystem

2020 年之前，"从 RTL 走到 GDSII"几乎被三大商业工具（Synopsys、Cadence、Siemens EDA）垄断，授权费高昂。以 Google 与 SkyWater 合作开源 PDK、efabless 组织 Open MPW 多项目晶圆（shuttle）为转折点，一套**完整可用的开源 EDA 流**迅速成熟：

| 工具 | 角色 | 说明 |
| --- | --- | --- |
| Yosys | 逻辑综合 | 把 RTL 综合为门级网表（见 9.1 章） |
| OpenROAD | 物理设计 | 布局规划、布局、CTS、布线、寄生提取、STA |
| OpenLane | 流程编排 | 把上述工具串成自动化 RTL2GDS 流水线 |
| Magic | 版图编辑/DRC | 老牌开源版图编辑器，SkyWater DRC 依托它 |
| netgen | LVS | 版图与原理图一致性检查 |
| KLayout | 版图查看 | 高质 GDSII/OASIS 查看与编辑 |

配套的基础设施同样关键：**PDK（Process Design Kit）** 提供工艺规则、标准单元库、DRC/LVS deck；**KLayout/OpenDB** 提供版图数据库与格式。这套生态的价值不止"免费"，更在于**可读、可改、可教学**——学生能读每一步的中间产物和报告，甚至修改工具源码。

## 2. SkyWater 130nm PDK 的意义 / The SkyWater 130 nm PDK

**PDK（Process Design Kit，工艺设计套件）** 是"设计者与晶圆厂之间的契约"：它包含设计规则、器件模型、标准单元 `.lib`/`.lef`、DRC/LVS 规则、IO 单元等。传统 PDK 受保密协议（NDA）限制，只有付费客户能拿。

**SkyWater 130 nm PDK**（`sky130`）是第一个**完全开源**的量产工艺 PDK，由 Google 资助、SkyWater 代工厂公开。它的意义是革命性的：

- 让研究者、学生、小公司能在真实工艺上跑完整设计流程，而不是在虚拟库里"演习"；
- 配套 **Open MPW（multi-project wafer，多项目晶圆）** 免费/低成本的 shuttle，使**真实流片**进入教学与小团队；
- 社区在此基础上开发了 `sky130_fd_sc_hd`（高密度）、`sky130_fd_sc_hs`（高速）等多套标准单元库。

130 nm 虽然落后于先进节点，但其规则完备、文档齐全，足以覆盖"综合→布局→布线→签核→制造"的全部概念，是学习物理设计的理想载体。

## 3. OpenLane 流程详解 / The OpenLane Flow

**OpenLane** 是 efabless 维护的开源 **RTL2GDS** 自动流水线，它按顺序调用 Yosys、OpenROAD、Magic、netgen、KLayout 等工具，把第 9.1、9.2 章的概念落实为可复现的脚本。核心阶段与产物：

| 阶段 | 工具 | 产物 |
| --- | --- | --- |
| 综合 Synthesis | Yosys | 门级网表 `.v` + SDC |
| 静态时序分析 STA（综合后） | OpenSTA | 时序报告 |
| 布局规划 Floorplan | OpenROAD | `.def`（IO/宏/电源规划） |
| 布局 Placement | OpenROAD | 单元坐标 `.def` |
| 时钟树综合 CTS | OpenROAD/TritonCTS | 时钟树报告 |
| 布线 Routing | OpenROAD/FastRoute/TritonRoute | 完整版图 |
| 寄生提取 + 签核 STA | OpenROAD/OpenSTA | 最终时序报告 |
| DRC / LVS | Magic / netgen | 通过/违例报告 |
| GDSII 生成 | Magic | `.gds` 版图 |

每次运行产出到 `runs/<tag>/` 目录下，按 `results/`（版图/网表）、`reports/`（各类报告）、`logs/`（工具日志）分门别类。OpenLane 用 **Tcl 配置** 定义设计、时钟、工艺库、面积与引脚约束，下面实例给出完整例子。

## 4. 报告解读 / Reading the Reports

物理设计最重要的两个报告是**时序报告**与**面积报告**，读懂它们才能判断"是否收敛"。

**时序报告关键行**（OpenSTA 输出节选）：

```
Startpoint: _089_ (rising edge-triggered flip-flop)
Endpoint:   _112_ (rising edge-triggered flip-flop)
Path Group: clk
Path Type:  max

  Clock clk (rise edge)           0.000   0.000
  Clock network delay (propagated) 1.200   1.200
  _089_/CLK (dfrtp_1)             0.000   1.200 r
  _089_/Q (dfrtp_1)               0.250   1.450 f
  ...
  data arrival time                           8.900
  clock clk (rise edge)           10.000  10.000
  library setup time (-tsu)       -0.150   9.850
  data required time                          9.850
  slack (MET)                                 0.950
```

关键读法：**slack** 是"所需时间 − 到达时间"的差值，**正值表示满足（MET）**，负值表示违例（VIOLATED）。`Clock network delay` 是时钟树带来的偏斜延迟，`library setup time` 是触发器建立时间。

**面积报告**（综合后 `stat`/面积汇总）给出总单元面积与利用率（utilization）：`Chip area / Core area / Die area` 及 `Utilization = cell_area / core_area`。利用率过高会加剧拥塞、难以布线；过低则浪费硅面积。

## 5. KLayout 查看 GDS / Inspecting GDS in KLayout

**GDSII（Graphic Data System II）** 是版图的标准交换格式，用**图层（layer）+ 多边形（polygon）** 描述几何图形。OpenLane 最终产物即 `.gds` 文件，可用 **KLayout** 打开查看：

```bash
# 在 OpenLane 运行目录外，直接查看最终版图
klayout designs/counter/runs/RUN_TAG/results/final/gds/counter.gds
```

在 KLayout 里可以看到：标准单元行、电源/地金属、布线层（金属 1~5）、通孔、焊盘。放大单个区域能看到与非门的多晶硅栅、扩散区、接触孔。**学会"把报告里的数字和版图里的图形对上"**——例如拥塞区在版图上就是密密麻麻的金属线——是进阶工程师的核心能力。KLayout 还支持叠加显示 GDS 与 DEF，帮助对照"逻辑位置"与"物理图形"。

## 6. TinyTapeout 与开源流片路径 / TinyTapeout & Real Tape-out

有了开源流程与 PDK，最后一块拼图是"真的把它造出来"。**TinyTapeout** 把流片门槛降到极低：

- 你把设计（通常很小，如一个逻辑小项目）提交到 TinyTapeout 网站，它被放进一个多项目晶圆（MPW/shuttle）的某个"瓦片（tile）"里；
- 所有参与者的设计共享一次晶圆的**掩膜成本（NRE）**，每个设计者只承担一小块面积，因此**单个设计成本极低（几十美元级别）**；
- 芯片由 SkyWater（或后来的 GF 等代工厂）真实制造、封装，寄回给你插在载板上运行。

这让学生第一次能"设计→制造→拿在手上点亮"，闭环了本书从 RTL 到芯片的全部知识。更正式的路径是 efabless 的 **Open MPW** 项目，面向研究与小公司提供免费 shuttle。

## 7. 开源流程与商业工具的差距 / Open vs. Commercial Tools

开源流已能跑通完整 RTL2GDS 并产出可用芯片，但必须清醒认识与商业工具的差距：

| 维度 | 开源流（OpenLane） | 商业工具（DC/ICC2/Innovus） |
| --- | --- | --- |
| 工艺节点 | 以 130 nm 为主，部分 45 nm | 到 2 nm 及以下，全面支持 |
| 功能覆盖 | 基础流程齐全 | 极完善：多电源域、低功耗、DFT、多模式多工艺角（MMMC） |
| 结果质量 QoR | 中小设计可用，大设计差距明显 | 面积/时序/功耗更优 |
| 支持与签核 | 社区支持，靠项目规范 | 厂商支持、IP 与 signoff 生态 |
| 成本 | 免费 | 单 license 每年数十万至百万美元 |

**适用场景**：教学、科研、原型、中小规模设计、探索性架构，开源流性价比极高；量产大芯片、先进节点、需要完整 signoff 与 IP 生态时，商业工具仍是刚需。开源流的最大价值在于**把"黑箱"打开**，让我们真正理解每一步在做什么——这正是本章把它放在物理设计之后的用意。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| RTL2GDS | RTL-to-GDSII | 从 RTL 到版图的全自动流程 |
| PDK | Process Design Kit | 工艺规则、单元库与检查套件 |
| 标准单元 | Standard cell | 预设计的等高度逻辑单元库 |
| GDSII | GDSII | 版图的标准交换格式 |
| 多项目晶圆 | Multi-Project Wafer (MPW) | 多设计共享一次流片的模式 |
| 掩膜 | Mask / reticle | 光刻用的图形母版 |
| 静态时序分析 | Static Timing Analysis (STA) | 不靠仿真验证所有时序路径 |
| 版图与原理图一致性 | Layout Versus Schematic (LVS) | 证明版图与网表电路一致 |
| 设计规则检查 | Design Rule Check (DRC) | 检查版图是否满足制造规则 |
| 流片 | Tape-out | 把设计交付制造 |

## 实例 / Examples

### 例 1：一个简单设计的 OpenLane 配置与运行

设计目录结构（OpenLane 约定）：

```
designs/counter/
├── config.tcl          # 设计配置
└── src/
    └── counter.v       # RTL 源文件（复用 9.1 章的计数器）
```

`config.tcl` 配置：

```tcl
# designs/counter/config.tcl
set ::env(DESIGN_NAME) counter
set ::env(VERILOG_FILES) [glob $::env(DESIGN_DIR)/src/*.v]

set ::env(CLOCK_PORT) "clk"
set ::env(CLOCK_PERIOD) "10.0"          ;# 100 MHz

set ::env(FP_SIZING) absolute
set ::env(DIE_AREA) "0 0 80 80"         ;# 芯片面积 80x80 µm
set ::env(PL_TARGET_DENSITY) 0.60       ;# 布局目标密度 60%

set ::env(SYNTH_STRATEGY) "AREA 0"      ;# 综合策略：面积优先
set ::env(RUN_KLAYOUT) 1                ;# 结束后自动打开 KLayout 看版图
```

运行方式（在 OpenLane 根目录，使用容器或本地安装）：

```bash
make mount                                   # 进入 Docker 容器（可选）
./flow.tcl -design designs/counter -tag first_run   # 运行完整 RTL2GDS 流程
```

运行完成后查看产物：

```bash
ls designs/counter/runs/first_run/results/final/gds/    # counter.gds
ls designs/counter/runs/first_run/reports/signoff/      # STA/DRC/LVS 报告
```

### 例 2：时序报告片段解读

沿用 9.1 章计数器（100 MHz，周期 10 ns）。若签核报告给出：

```
Startpoint: _04_ (dfrtp_1)  ->  Endpoint: _05_ (dfrtp_1)
  data arrival time     4.120 ns
  data required time    9.850 ns
  slack (MET)           5.730 ns
```

解读：这条从触发器 `_04_` 到 `_05_` 的路径，数据在 4.120 ns 到达，而采样要求在 9.850 ns 前到达，余量 slack = 5.730 ns，**远满足**——因为 4 位计数器路径极短。若换成 32 位乘法器等长路径，slack 可能变负（违例），就要回到 9.2 章的收敛迭代。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：*OpenLane / OpenROAD 项目文档*（The OpenROAD Project）
- 作者 / Authors：OpenROAD 项目团队（UCSD VLSI CAD Laboratory 与 efabless 等）
- 发表 / Venue & Year：GitHub 持续更新（**工具文档精读**，替代论文）

### 背景 / Background
"没有开源 PDK 与开源流程，芯片设计教育就永远停留在仿真。"基于这一判断，UCSD 团队从 2018 年起构建 OpenROAD——一个"24 小时无人值守、免许可"的物理设计平台，随后与 efabless 的 OpenLane 结合，配合 SkyWater 开源 PDK，催生了大规模开源流片运动。精读其文档，等于精读一份"活着的物理设计教材"。

### 核心方法 / Key Ideas
文档的核心思想是**模块化与可复现**：OpenROAD 把物理设计拆成一组独立工具（floorplan、global placement、detailed placement、CTS、global/detailed routing、parasitic extraction、STA），用统一的 OpenDB 数据库与 Tcl 接口串联；OpenLane 在其上再抽象出**配置驱动的流程编排**，把工艺库、设计约束、面积规划都放进 `config.tcl`，让同一流程可对任意设计一键重放，并严格保留 `runs/<tag>` 的每一步产物与日志。

### 结论 / Conclusions
开源流证明了：物理设计的核心算法与工具可以脱离商业授权被完全开放地实现，并在 130 nm 量产工艺上跑出可制造、可测试的芯片。它虽在先进节点与 QoR 上与商业工具仍有差距，但对教学、科研与中小设计而言，已构成一个自洽、可复现、可持续改进的完整生态。

### 对学习的启示 / Takeaways
一是"读流程先读产物"：每阶段输入/输出文件（网表、DEF、报告）比命令本身更本质；二是**可复现性**是工程的第一美德——配置与 tag 让任何人都能复现你的芯片；三是开源意味着"可拆开看"，遇到报告看不懂时，可以直接读对应阶段的源码或日志，这是商业黑箱给不了的。

## 练习 / Exercises

1. （基础）按顺序列出 OpenLane 从综合到 GDSII 的至少 6 个阶段，并写出每个阶段的输入与输出文件类型。
2. （基础）解释 SkyWater 130nm PDK 开源的意义；它包含哪些"契约"内容（至少 4 类）？
3. （进阶）一条路径 slack = −0.12 ns 意味着什么？结合 `data arrival time` 与 `data required time` 两个量说明，并给出至少两种修复方向。
4. （思考）TinyTapeout 为何能让流片成本降到几十美元？从"多项目晶圆共享 NRE"与"面积分担"两个角度分析其经济原理。

## 参考资料 / References

1. OpenLane 文档与源码 — efabless, https://github.com/The-OpenROAD-Project/OpenLane （开源工具）
2. OpenROAD 文档 — https://openroad.readthedocs.io/ （开源物理设计）
3. SkyWater PDK — Google & SkyWater, https://github.com/google/skywater-pdk
4. Yosys — https://github.com/YosysHQ/yosys ; KLayout — https://www.klayout.de/
5. TinyTapeout — https://tinytapeout.com/ （低成本真实流片）
