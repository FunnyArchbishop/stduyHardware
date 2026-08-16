---
module: "05"
module_title: "HDL 与数字系统工程"
module_title_en: "HDL & Digital Systems Engineering"
chapter: "5.5"
title: "FPGA 架构与开发流程"
title_en: "FPGA Architecture & Development Flow"
tags: [FPGA, LUT, 时序约束, Vivado, 开源FPGA]
level: 基础
weight: 50
---

# 5.5 FPGA 架构与开发流程 / FPGA Architecture & Development Flow

> 一句话中文导语：FPGA（现场可编程门阵列）让你把 RTL"烧"进一颗可反复重写的芯片里，是理解"代码如何变成电路"最快的捷径。
> One-sentence English lead: The FPGA turns your RTL into a reconfigurable chip, the fastest way to see how code becomes hardware.

## Abstract

This chapter explains what an FPGA is and why it matters — reconfigurability, prototyping, and low-volume production. It dissects the fabric: look-up tables and configurable logic blocks, flip-flops, block RAM, DSP slices, programmable interconnect, I/O, and clock networks with PLLs. We then follow the full development flow from RTL through synthesis, placement, routing, and bitstream, and show how SDC/XDC timing constraints and timing reports drive timing closure. Vendor flows (Vivado/Quartus) and on-chip debug (ILA/SignalTap) are introduced alongside the open-source yosys + nextpnr + IceStorm path, and FPGA is compared with ASIC so you know when to choose each.

## 1. FPGA 是什么与为什么 / What an FPGA Is and Why

**FPGA（Field-Programmable Gate Array，现场可编程门阵列）**是一种**出厂后仍可反复改写逻辑功能**的芯片。它不像 CPU 那样逐条执行指令，而是把你要的逻辑电路**真正"搭"出来**——用内部的可配置单元实现组合逻辑与触发器，再用可编程连线把它们接成你 RTL 描述的那张网。

FPGA 的核心价值在于三个词：

- **可重配置（reconfigurable）**：同一颗芯片，改个比特流（bitstream）就换一种电路，甚至支持运行中局部重构。
- **原型验证（prototyping）**：在流片前，把 ASIC 的 RTL 放进 FPGA 里跑真实软件、连真实外设，提前暴露系统级问题。
- **小批量（low volume）**：当量不够大、不值得付 ASIC 的一次性工程成本（NRE）时，直接用 FPGA 出货；通信、测试仪器、工业控制大量如此。

FPGA 的代价也很明显：与同工艺 ASIC 相比，**面积大、频率低、功耗高、单价贵**，但**零掩膜成本、开发周期短、风险低**。这一取舍将在第 7 节展开。

## 2. 架构剖析 / Anatomy of an FPGA

把 FPGA 想象成一张"由可编程积木 + 可编程道路"组成的图。核心积木如下：

- **查找表（Look-Up Table, LUT）**：实现组合逻辑的基本单元。一个 K 输入 LUT 内部是 2^K 比特的 SRAM，存一张**真值表**；给 K 个输入，就"查表"得到 1 位输出。因为任意 K 变量布尔函数都能写成真值表，所以**一个 LUT 能实现任意 K 变量逻辑函数**。现代 FPGA 多为 6 输入 LUT（可裂成两个 5 输入 LUT 共享输入）。
- **可配置逻辑块（Configurable Logic Block, CLB）**：若干 LUT + 触发器（flip-flop）+ 进位链 + 多路选择器打包成的逻辑块。Xilinx 叫 CLB（含多个 slice），Intel 叫逻辑阵列块（LAB）与自适应逻辑模块（ALM）。**LUT 算组合逻辑，触发器存状态**，二者合起来就是时序逻辑的原材料。
- **触发器（flip-flop）**：每个 LUT 通常配一个寄存器，构成边沿触发的存储单元，是流水线与计数器的基石。
- **块内存（Block RAM, BRAM）**：片上的专用 SRAM 块（如 Xilinx 7 系列 36 Kb，可拆成两个 18 Kb），双端口，适合做缓存、FIFO、大数组。与之相对，用 LUT 搭出的"分布式 RAM"（distributed RAM）适合小容量。
- **DSP 单元（DSP slice/block）**：硬核的乘法器 + 累加器（如 25×18 乘法器加加法器），做乘加、滤波、卷积远快于用 LUT 搭。
- **可编程互连（programmable interconnect）**：由开关矩阵与连线资源构成，决定"谁接谁"。它是面积与延迟的大头，也是布线（routing）优化的对象。
- **I/O 单元（I/O block, IOB）**：连接引脚与内部逻辑，支持多种电平标准（LVCMOS、LVDS 等），自带触发器以对齐 I/O 时序。
- **时钟网络与 PLL**：专用全局时钟缓冲（如 BUFG）把时钟低偏斜地送到全片；锁相环（PLL）/混合模式时钟管理器（MMCM）用于倍频、分频、移相与去抖动。

一句话记住分工：**LUT 与触发器做逻辑，BRAM 存数据，DSP 算乘加，互连负责连线，时钟网络保证同步，I/O 负责进出**。

## 3. 开发流程与每步产物 / The Development Flow

从 RTL 到芯片上运行的电路，FPGA 工具链做五步：

| 步骤 | 英文 | 做什么 | 产物 |
| --- | --- | --- | --- |
| 综合 | Synthesis | RTL → 门级/技术映射网表 | 网表（netlist，`.edf/.dcp`） |
| 映射 | Mapping | 网表 → 具体 LUT/触发器/BRAM | 器件映射网表 |
| 布局 | Placement | 决定每个单元放哪个位置 | 布局后的设计 |
| 布线 | Routing | 决定单元间的物理连线 | 布线后的设计 |
| 生成比特流 | Bitstream | 把配置编码成下载文件 | 比特流（`.bit`/`.sof`） |

Vivado 把"映射/布局/布线"统称为实现（Implementation），细分为 `opt_design`、`place_design`、`route_design`；最后 `write_bitstream` 产出 `.bit`，下载（Program）到器件。Quartus 对应流程为 Analysis & Synthesis → Fitter（含布局布线）→ Assembler 生成 `.sof`。

**每步都在"翻译"同一件事**：RTL 是意图，网表是逻辑结构，布局布线后的设计是物理结构，比特流是可直接上电的配置。理解这一点，就理解了为什么"写对 RTL"和"设计能跑"之间还有一长段工具工作。

## 4. 时序约束与 timing closure / Timing Constraints

FPGA 不像软件"快一点慢一点都能跑"：**触发器只有在建立时间（setup）与保持时间（hold）都满足时才能正确采样**。工具默认不知道你的时钟多快，必须由你**约束（constraint）**告诉它目标，否则它可能随意布线、跑不到期望频率。

时序约束用 **SDC（Synopsys Design Constraints）** 描述，Xilinx 的 **XDC** 即基于 SDC。最核心的一条是时钟约束：

```tcl
# 告诉工具：clk 引脚上的时钟周期 10ns（100MHz），名字叫 sys_clk
create_clock -period 10.000 -name sys_clk [get_ports clk]
```

还有常见的衍生约束：

```tcl
create_generated_clock -name clk_div2 -source [get_ports clk] -divide_by 2 [get_pins div2_reg/Q]
set_input_delay  -clock sys_clk -max 2.0 [get_ports rst_n]   # 外部输入到达时间
set_output_delay -clock sys_clk -max 2.0 [get_ports led]     # 输出需在何时就绪
set_false_path -from [get_ports rst_n]                       # 复位路径不做时序检查
```

**如何读时序报告**：综合/实现后看 Timing Summary，关注两个指标：

- **WNS（Worst Negative Slack）**：最差负裕量。slack = 允许时间 − 实际用掉时间；**WNS < 0 表示存在违例（violation）**，正值越大余量越足。
- **TNS（Total Negative Slack）**：所有违例路径负裕量之和，衡量"整体差多少"。

**timing closure（时序收敛）**的思想是**迭代**：先跑一遍看 WNS，再通过加流水线、重定时、调整约束、更好布局、区域约束等手段逐步把 WNS 修成正。它不是一次成型的，而是"改一点、跑一遍、看报告"的循环。

## 5. Vivado / Quartus 流程简介 / Vendor Flows at a Glance

两大商用 FPGA IDE：**AMD(Xilinx) 的 Vivado** 与 **Intel(Altera) 的 Quartus Prime**。GUI 步骤高度相似：

1. 新建工程，选器件型号（如 `xc7a35ticsg324-1L` 或 Cyclone V）。
2. 添加 RTL 源文件与约束文件（`.xdc` / `.sdc`）。
3. 点 Run Synthesis（综合），查看资源与告警。
4. 点 Run Implementation（实现 = 布局布线），看时序报告是否收敛。
5. 点 Generate Bitstream（生成比特流）。
6. 连接开发板，Open Hardware Manager 下载。

GUI 点点点的本质，都可以用 **Tcl 脚本**一条条复现。Vivado 非工程（non-project）模式示例：

```tcl
# build.tcl —— Vivado 非工程模式流程（在 Vivado Tcl Shell 中 source 本文件）
read_verilog counter.v led_shift.v
read_xdc    led.xdc
synth_design -top led_shift -part xc7a35ticsg324-1L
opt_design
place_design
route_design
write_bitstream -force led_shift.bit
report_timing_summary -file timing.rpt
```

Quartus 对应 Tcl 流程：

```tcl
# quartus.tcl —— Quartus Tcl 控制台脚本
project_new led_shift -overwrite
set_global_assignment -name FAMILY "Cyclone V"
set_global_assignment -name DEVICE 5CGXFC7D6F27C7
set_global_assignment -name VERILOG_FILE counter.v
set_global_assignment -name VERILOG_FILE led_shift.v
set_global_assignment -name SDC_FILE counter.sdc
execute_flow -compile
```

## 6. 片上调试 / On-Chip Debug

仿真是"上板之前"的验证，而上板之后若电路行为不对，需要**在真实硬件里抓波形**——这就是片上逻辑分析仪：

- **Xilinx：ILA（Integrated Logic Analyzer）**，用 Vivado 的 IP 例化或 Mark Debug 自动插入。
- **Intel：SignalTap II**，把采样逻辑嵌入设计，通过 JTAG 把捕获数据传回 PC 显示。

它们的用法都是"**设触发条件 → 抓取一段信号 → 回看波形**"。与仿真波形不同，片上调试看到的是**真实时钟下的真实信号**，能暴露仿真里看不到的时序、抖动、上电初始化问题。代价是要占用片上 BRAM/逻辑资源，且需 JTAG 连接。

## 7. FPGA vs ASIC 对比 / FPGA vs ASIC

| 维度 | FPGA | ASIC |
| --- | --- | --- |
| 一次性工程成本（NRE） | 极低（无掩膜） | 极高（掩膜、MPW、全套后端） |
| 单颗成本 | 高 | 低（量大时） |
| 性能/功耗 | 较低/较高（可编程开销） | 最优（定制电路） |
| 开发周期 | 数天~数周 | 数月~数年 |
| 可重配置 | 是 | 否 |
| 验证完备性要求 | 低（错了重烧） | 高（错了重流片，代价巨大） |

**何时用哪个**：小批量、原型验证、需频繁迭代或现场升级时用 FPGA；大批量（百万级）、极致性能/功耗、成本敏感时用 ASIC。实践中常"**FPGA 先验证，ASIC 后量产**"——FPGA 把设计风险提前消化，ASIC 把规模优势兑现。

## 8. 开源 FPGA 流程 / The Open-Source Flow

不依赖厂商 IDE 也可以玩 FPGA，Lattice iCE40 系列拥有全开源工具链：**yosys**（综合）→ **nextpnr**（布局布线）→ **Project IceStorm**（比特流）。一条命令式流程如下（需安装 yosys、nextpnr-ice40、icestorm 工具包）：

```bash
# 开源 iCE40 流程：RTL → 比特流（top.v 为顶层，pins.pcf 为引脚约束）
yosys -p "synth_ice40 -top top -json top.json" top.v
nextpnr-ice40 --hx8k --json top.json --pcf pins.pcf --asc top.asc
icepack top.asc top.bin
# 下载到板子（以 IceZUM/iceprog 为例）
iceprog top.bin
```

引脚约束文件 `pins.pcf` 示例：

```text
# pins.pcf —— 把端口名映射到芯片引脚（iCE40 HX8K）
set_io clk   21
set_io rst_n 32
set_io led_0 99
```

社区还提供了 `apio` 等封装工具，把上面多步收成一条 `apio build` / `apio upload`。开源流程的意义不止省钱：它把综合、布局布线、比特流的**每一步都透明化**，是理解 FPGA 原理的绝佳教材。工具速查见附录。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 查找表 | Look-Up Table (LUT) | 用 SRAM 真值表实现任意组合逻辑函数 |
| 可配置逻辑块 | Configurable Logic Block (CLB) | 若干 LUT + 触发器组成的逻辑单元 |
| 触发器 | Flip-flop | 边沿触发的一位存储单元 |
| 块内存 | Block RAM (BRAM) | 片上专用双端口 SRAM 存储块 |
| 数字信号处理单元 | DSP slice / block | 硬核乘法器 + 累加器 |
| 综合 | Synthesis | 把 RTL 转成门级网表 |
| 布局布线 | Place & Route (P&R) | 决定单元位置与连线 |
| 静态时序分析 | Static Timing Analysis (STA) | 不靠仿真验证所有时序路径 |
| 时序收敛 | Timing closure | 迭代优化使所有时序路径满足约束 |
| 比特流 | Bitstream | 配置 FPGA 的下载数据文件 |

## 实例 / Examples

一个 4 位流水灯（循环右移）工程，配约束文件与流程清单。

**设计 `led_shift.v`：**

```verilog
// examples/05-hdl-fpga/led_shift/led_shift.v
module led_shift #(parameter WIDTH = 4) (
    input  wire             clk,
    input  wire             rst_n,   // 低有效复位
    output reg  [WIDTH-1:0] led
);
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n)
            led <= {1'b1, {(WIDTH-1){1'b0}}};  // 复位后仅最高位亮
        else
            led <= {led[0], led[WIDTH-1:1]};   // 循环右移：灯光流动
    end
endmodule
```

**Vivado 约束 `led.xdc`（基于 SDC）：**

```tcl
# led.xdc —— Vivado 约束文件（引脚以某开发板为例，实际以板卡手册为准）
create_clock -period 10.000 -name sys_clk [get_ports clk]

set_property PACKAGE_PIN W5   [get_ports clk]
set_property PACKAGE_PIN V17  [get_ports rst_n]
set_property PACKAGE_PIN U16  [get_ports {led[0]}]
set_property PACKAGE_PIN E19  [get_ports {led[1]}]
set_property PACKAGE_PIN U19  [get_ports {led[2]}]
set_property PACKAGE_PIN V19  [get_ports {led[3]}]
set_property IOSTANDARD LVCMOS33 [get_ports {clk rst_n led[*]}]
```

**Quartus/通用 SDC `counter.sdc`：**

```tcl
# counter.sdc —— Quartus Prime 时序约束（Synopsys Design Constraints 语法）
create_clock -name clk -period 10.000 [get_ports {clk}]
derive_pll_clocks
derive_clock_uncertainty
```

**开发流程步骤清单：**

1. 写 RTL（`led_shift.v`），`iverilog` 仿真先验功能。
2. 建工程选器件，加 RTL 与约束文件。
3. 综合（Synthesis）——看资源占用与告警。
4. 实现（Implementation，布局布线）——看 Timing Summary 的 WNS 是否 ≥ 0。
5. 生成比特流（`.bit`/`.sof`）。
6. 下载到开发板，观察 LED 流水；异常则上 ILA/SignalTap 抓波形。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Three Ages of FPGAs: A Retrospective on the First Thirty Years of FPGA Technology
- 作者 / Authors：Stephen M. Trimberger（Xilinx）
- 发表 / Venue & Year：*IEEE Journal of Solid-State Circuits (JSSC)*, 2015

### 背景 / Background
到 2015 年，FPGA 恰好走过三十年。作为 Xilinx 资深架构师（本书作者长期主导 FPGA 架构），Trimberger 以亲历者视角回顾了从 1985 年 Ross Freeman 发明第一款商用 FPGA（XC2064）以来，这种"可编程芯片"如何从边缘走向数据中心与系统核心，并回答了一个问题：为什么 FPGA 三十年没被 ASIC 取代，反而越来越大、越来越"杂"。

### 核心方法 / Key Ideas
论文把 FPGA 三十年划分为三个时代：**发明时代（Age of Invention）**——1980 年代确立"LUT + 可编程互连"的基本范式，回答"可编程逻辑怎么搭"；**扩展时代（Age of Expansion）**——1990 年代到 2000 年代，架构随工艺成熟，晶体管预算被用来堆更多逻辑、更快互连，并开始内嵌 BRAM 与乘法器；**积累时代（Age of Accumulation）**——2000 年代到 2015 年，FPGA 不断"积累"异构硬核：存储器、DSP、SerDes 收发器、硬核处理器甚至整块网络/加密 IP，变得像"片上系统（SoC）平台"。贯穿始终的是**可编程性 vs 效率**的权衡：硬核块效率高但失去灵活性，LUT 灵活但面积大速度慢。

### 结论 / Conclusions
作者的核心结论是：FPGA 的成功不在某一次架构突破，而在**持续积累**——既积累逻辑容量，也积累异构硬核；它通过"把常用功能硬化、把不常用功能可编程"的组合，在通用处理器与定制 ASIC 之间占据了不可替代的生态位。可编程性的价值不仅在于改变功能，更在于**降低设计风险、缩短上市时间**。

### 对学习的启示 / Takeaways
第一，理解 FPGA 必须同时理解"LUT 的灵活性"与"硬核块的效率"，二者是同一枚硬币的两面——这也解释了本章第 2 节为何要区分 BRAM/DSP 与 LUT。第二，FPGA 与 ASIC 不是替代关系，而是**风险与规模的分工**，对应本章第 7 节的对比。第三，"先 FPGA 原型、后 ASIC 量产"之所以成立，正因可编程性把验证提前、把风险前置——这与第 5.4 章"用仿真在流片前抓 bug"的动机一脉相承。

## 练习 / Exercises

1. （基础）说出 FPGA 中 LUT、触发器、BRAM、DSP、互连各自的分工；若一个设计大量使用 32×32 有符号乘法，应优先用什么资源，为什么？
2. （进阶）把第 5.4 章的 `counter` 加上 `create_clock -period 10.000` 约束后综合，读时序报告的 WNS/TNS：若 WNS 为负，尝试通过加一级流水线改善并重新报告，说明 slack 发生了什么变化。
3. （进阶）用 yosys 把 `led_shift.v` 综合成 iCE40 网表（`yosys -p "synth_ice40 -top led_shift -json led_shift.json" led_shift.v`），观察报告里 LUT 与触发器用量，对照你的预期。
4. （思考）为什么 FPGA 的时钟网络要"全局、低偏斜（skew）"地送到全片？如果时钟偏斜过大，会给时序约束与 timing closure 带来什么困难？结合第 5.4 章"竞争条件"谈谈时钟质量对同步设计的意义。

## 参考资料 / References

1. Trimberger, S. M. "Three Ages of FPGAs: A Retrospective on the First Thirty Years of FPGA Technology." *IEEE JSSC*, 2015.
2. Vivado Design Suite User Guide: Using Constraints（UG903）与 Tcl 命令参考（UG835）。
3. Quartus Prime 文档：Timing Analyzer 与 SDC 支持。
4. 开源 FPGA 工具链：Yosys（https://github.com/YosysHQ/yosys）、nextpnr、Project IceStorm（https://github.com/YosysHQ/icestorm）、apio。
5. 本库附录《工具速查》：Vivado/Quartus/开源 FPGA 工具一览；附录《术语表》：综合、布局布线、静态时序分析、触发器、时钟偏斜等统一定义。
