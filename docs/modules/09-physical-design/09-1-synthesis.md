---
module: "09"
module_title: "物理设计与芯片制造"
module_title_en: "Physical Design & Fabrication"
chapter: "9.1"
title: "逻辑综合"
title_en: "Logic Synthesis"
tags: [综合, SDC, 时序约束, 标准单元, Yosys]
level: 进阶
weight: 10
---

# 9.1 逻辑综合 / Logic Synthesis

> 一句话中文导语：逻辑综合把"写出来的行为"翻译成"能制造的电路"。
> One-sentence English lead: Logic synthesis translates behavioral RTL into a manufacturable gate-level netlist.

## Abstract

Logic synthesis is the first automated step that turns a hardware description into physical hardware: it maps an RTL design onto a library of real standard cells. This chapter explains the classic three-phase flow — elaboration, logic optimization, and technology mapping — and introduces the Liberty `.lib` format that encodes cell delay, area, and power. We then study timing constraints in SDC (create_clock, input/output delay, false paths) and how they steer optimization toward area-timing trade-offs. Finally, a hands-on Yosys session synthesizes a small counter and teaches you how to read the resulting gate-level netlist and statistics report.

## 1. 综合是什么 / What Is Logic Synthesis

**逻辑综合（logic synthesis）** 是把寄存器传输级（Register Transfer Level, RTL）描述自动转换为**门级网表（gate-level netlist）** 的过程。RTL 描述的是"每个时钟沿做什么"（行为），而门级网表描述的是"用哪些门、怎么连"（结构）。综合器是这个翻译的自动执行者。

这一转换要解决两个问题：

1. **化简与优化**：RTL 里的 `+`、`*`、`if/else`、状态机等抽象结构，必须展开成具体的布尔逻辑，并尽可能减少面积、提高速度、降低功耗。
2. **映射到物理单元**：最终电路必须由某个**标准单元库（standard cell library）** 中的真实单元搭成——世界上不存在"抽象与门"，只有"这个库里的 NAND2_X1 单元"。综合器只允许使用库中存在的单元，这一步叫**工艺映射（technology mapping）**。

可以把综合想象成"编译器"：源语言是 Verilog/VHDL，目标语言是门级网表，而"目标指令集"就是标准单元库。与软件编译器类似，综合结果的质量（面积、速度、功耗）与源描述风格和约束都强相关。

综合之前的设计已通过功能仿真验证；综合之后，同一逻辑还要被**等价性检查（equivalence checking）** 证明与 RTL 功能一致，这是第 6 模块"验证与测试"的衔接点。

## 2. 综合流程：elaborate → optimize → technology mapping / The Synthesis Flow

现代综合工具内部通常分三大阶段，与 Yosys 的默认 `synth` 流程高度对应。

**第一步：elaborate（精化/展开）**。综合器读取 RTL 文件，解析语法，建立模块层级，把参数化模块（`parameter`）、`generate` 语句、数组实例等展开成确定的电路结构。这一阶段还会做**层级检查**，确定顶层模块，检查端口连接是否一致、有无未驱动或未使用的信号。

**第二步：optimize（逻辑优化）**。在"与技术无关（technology-independent）"的中间表示上化简逻辑：

- 常量折叠（constant folding）：`x & 1'b0` 直接变成 `0`；
- 布尔化简：运用德摩根定律、吸收律等（见第 2.1 章）减少门数；
- 共享公共子表达式、消除冗余逻辑；
- 提取共享的算术单元（如多个 `+` 复用同一加法器）。

这一步的目标是得到一个"逻辑上更优"的网表，还不绑定任何具体库。

**第三步：technology mapping（工艺映射）**。把优化后的布尔网络映射到标准单元库。工具会构造一个**覆盖（cover）**：把逻辑网络切成若干子函数，每个子函数恰好能用库中的一个单元实现，并使总代价（面积或延迟）最小。这一步还包含：

- **寄存器映射（dff mapping）**：把 `always @(posedge clk)` 里的寄存器映射为库中的触发器（D flip-flop）单元；
- **驱动与扇出修复（buffer/sizing）**：按负载插入缓冲器（buffer）、选择合适的驱动强度单元。

顺序上，通常先做与工艺无关的优化，再在映射后做一轮与工艺相关的优化（`opt` 会反复执行）。

## 3. 标准单元库与 Liberty .lib / Standard Cells & Liberty

**标准单元（standard cell）** 是预设计、特征化（characterized）好的一批逻辑单元，所有单元等高、电源/地引脚位置对齐，以便在版图里排成整齐的"行"。一个典型库包含数百到上千种单元：各种驱动强度的 `INV/NAND/NOR/AND/OR/XOR/AOI/OAI`、多路选择器、触发器、锁存器、时钟门控单元等。单元名如 `NAND2_X1` 表示"2 输入与非门、驱动强度 X1"。

**Liberty（.lib）** 是业界标准（原 Synopsys 提出，现为 IEEE/IEC 开放格式）的库描述文件，它用查表（lookup table, LUT）方式给出每个单元的：

- **延迟（delay）**：作为输入转换时间（input slew）与输出负载电容（load capacitance）的函数，用二维表存储；
- **面积（area）**：以平方微米或抽象面积单位给出；
- **功耗（power）**：内部功耗（internal power）与开关功耗，也以查表给出，随输入翻转率与负载变化；
- **引脚电容、最大扇出、建立/保持时间**（对触发器）等约束。

下面是 `.lib` 中一个单元的示意片段（节选，非完整语法）：

```
cell (NAND2_X1) {
  area : 1.0;
  pin (A1) { direction : input; capacitance : 0.0015; }
  pin (ZN) {
    direction : output;
    function : "!(A1 & A2)";
    timing() {
      related_pin : "A1";
      cell_rise(delay_template_7x7) {
        index_1 ("0.02, 0.05, 0.1, 0.2, 0.4, 0.8, 1.6");   // input slew
        index_2 ("0.005, 0.01, 0.02, 0.04, 0.08, 0.16, 0.32"); // load cap
        values ( "0.10, 0.12, 0.16, 0.22, 0.31, 0.46, 0.72", \
                 "0.11, 0.13, 0.17, 0.23, 0.32, 0.47, 0.73", \
                 ... );  // 7x7 延迟表，单位 ns
      }
    }
  }
}
```

关键理解：单元延迟**不是常数**，而是"输入变化越快、负载越小，延迟越小"的查表值。综合与后续时序分析都会反复查这些表，所以 `.lib` 的精度直接决定时序预测的准确度。

## 4. 时序约束 SDC / Timing Constraints in SDC

综合与物理设计需要知道"目标时钟多快、外部时序环境怎样"，这些由 **SDC（Synopsys Design Constraints）** 文件描述。SDC 是 Tcl 语法的工业标准约束格式。

**create_clock** 定义时钟：周期、占空比、名称。这是所有时序约束的锚点。

**set_input_delay / set_output_delay** 描述芯片与外界的时序关系：输入信号相对于时钟沿在外部"已经飞行了多久才到芯片引脚"，输出信号"离开芯片引脚后还要在外部飞多久"。综合据此把预算分给内部逻辑，让芯片在系统层面也能正常握手。`-max`（建立时间检查用）与 `-min`（保持时间检查用）通常分开约束。

**set_false_path** 声明某些路径不需要做时序检查——例如跨异步复位、静态配置信号，或两个不同步时钟域之间已知安全的数据路径。误标 false path 会掩盖真实时序问题，必须谨慎。

一个最小约束示例：

```tcl
# constraints/counter.sdc
create_clock -name clk -period 10.0 [get_ports clk]   ;# 100 MHz

set_input_delay  -clock clk -max 2.0 [get_ports rst_n]
set_input_delay  -clock clk -min 0.5 [get_ports rst_n]

set_output_delay -clock clk -max 1.5 [get_ports q]
set_output_delay -clock clk -min 0.2 [get_ports q]

# 复位信号是异步的，不做时序检查
set_false_path -from [get_ports rst_n]
```

**建立时间（setup time）与保持时间（hold time）** 是两条基本约束：数据必须在时钟沿前 `tsu` 稳定、在时钟沿后 `th` 保持。综合阶段主要优化**建立时间**（对应 `-max` 路径），因为保持违例通常留到布线后用插缓冲器等方式修复。

## 5. 综合优化目标与逻辑重构 / Optimization Goals & Restructuring

综合不是"唯面积"或"唯速度"的单一目标，而是在**面积（area）**、**时序（timing）**、**功耗（power）** 之间权衡（trade-off）。

- **面积优先**：尽量少用单元、少用晶体管。代价是某些单元驱动能力弱，路径可能变慢。
- **时序优先**：把关键路径上的单元换成更强（更大）的驱动、插入缓冲器把长线打断、把逻辑重排减少级数。代价是面积与功耗上升。
- **功耗优化**：时钟门控（clock gating）关掉空闲寄存器，选择低功耗单元，减少不必要的翻转。

**逻辑重构（logic restructuring）** 是综合器改变逻辑结构以换速度或面积的核心手段。典型技术：

- **平衡（balancing）**：把 `A+B+C+D` 的串行加法链重排成树形 `(A+B)+(C+D)`，把关键路径从 3 级降到 2 级（代价是多用并行结构）；
- **重定时（retiming）**：把寄存器沿组合逻辑前后移动，重新分配各级逻辑深度，在不改变功能的前提下均衡各路径延迟；
- **公因子提取（factoring）**：把 `AB+AC` 重写为 `A(B+C)`，减少门与连线；
- **资源共享（resource sharing）**：互斥执行的多个运算共用同一硬件。

这些变换与第 2.1 章布尔化简、以及论文精读里 MIS 的代数/布尔方法一脉相承。

## 6. 门级网表是什么样子 / What a Gate-Level Netlist Looks Like

综合产物是一个**门级网表（gate-level netlist）**：每个模块实例都是一个标准单元，连线是单元引脚之间的 net。它通常以 Verilog 形式输出（所以也叫"结构化 Verilog"），但**已经没有任何行为级语法**——只剩 `wire` 与单元实例化。

```verilog
// counter_syn.v —— 综合后网表（示意，节选）
module counter(clk, rst_n, q);
  input clk, rst_n;
  output [3:0] q;
  wire _00_, _01_, _02_, _03_, n1, n2, n3, ...;

  sky130_fd_sc_hd__dfrtp_1 _04_ (.CLK(clk), .D(_00_), .RESET_B(rst_n), .Q(q[0]));
  sky130_fd_sc_hd__dfrtp_1 _05_ (.CLK(clk), .D(_01_), .RESET_B(rst_n), .Q(q[1]));
  sky130_fd_sc_hd__dfrtp_1 _06_ (.CLK(clk), .D(_02_), .RESET_B(rst_n), .Q(q[2]));
  sky130_fd_sc_hd__dfrtp_1 _07_ (.CLK(clk), .D(_03_), .RESET_B(rst_n), .Q(q[3]));
  sky130_fd_sc_hd__xor2_1 _08_ (.A(q[0]), .B(1'b1), .X(_00_));
  sky130_fd_sc_hd__xor2_1 _09_ (.A(q[1]), .B(n1),    .X(_01_));
  ...
endmodule
```

（此处以 SkyWater 130nm 单元 `sky130_fd_sc_hd__*` 命名风格举例。）注意几个特征：寄存器被映射为带异步复位的触发器（`dfrtp`）；`cnt + 1` 被综合为异或门级进位链；信号名由工具自动生成（`_00_` 等）。这份网表随后交给第 9.2 章的物理设计流程，成为布局布线的输入。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 逻辑综合 | Logic synthesis | 把 RTL 转成门级网表 |
| 门级网表 | Gate-level netlist | 由标准单元实例与连线组成的电路 |
| 标准单元 | Standard cell | 预设计的等高度逻辑单元库 |
| 工艺映射 | Technology mapping | 把逻辑映射到具体库单元 |
| Liberty 格式 | Liberty (.lib) | 用查表描述单元延迟/面积/功耗 |
| SDC | Synopsys Design Constraints | 工业标准时序约束格式 |
| 时序约束 | Timing constraint | 描述时钟与外部时序环境 |
| 假路径 | False path | 无需做时序检查的路径 |
| 逻辑重构 | Logic restructuring | 改变逻辑结构以权衡面积/速度 |
| 等价性检查 | Equivalence checking | 证明两个网表功能等价 |

## 实例 / Examples

### 例 1：用 Yosys 综合一个 4 位计数器

设计文件 `counter.v`：

```verilog
// examples/09-physical-design/synthesis/counter.v
module counter(
    input  wire       clk,
    input  wire       rst_n,     // 低有效异步复位
    output wire [3:0] q
);
    reg [3:0] cnt;
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) cnt <= 4'd0;
        else        cnt <= cnt + 4'd1;
    end
    assign q = cnt;
endmodule
```

综合脚本 `synth_counter.ys`（Yosys 脚本文件）：

```tcl
# examples/09-physical-design/synthesis/synth_counter.ys
read_verilog counter.v            # 读入 RTL
hierarchy -check -top counter     # 检查层级、确定顶层
proc                             # 展开 always/assign 为基本逻辑
opt                              # 与技术无关的逻辑优化
synth -top counter               # 综合到内部通用门库（含 dff 映射）
write_verilog counter_syn.v       # 输出门级网表
stat                             # 打印资源统计
```

运行方式（脚本模式，等价于附录工具速查里的 `-p` 一行式）：

```bash
yosys -s synth_counter.ys
```

`stat` 报告解读（节选示意）：

```
=== counter ===

   Number of wires:                 14
   Number of wire bits:             25
   Number of public wires:           6
   Number of memory bits:            0
   Number of processes:              0
   Number of cells:                 12
     $_DFF_P_                       4      <- 4 个触发器（对应 4 位计数）
     $_NOT_                         1
     $_XOR_                         4      <- 加 1 的异或进位链
     $_AND_                         2
```

关键读法：`Number of cells` 是综合出的单元总数；`$_DFF_P_` 是寄存器（本设计应有 4 个）；逻辑门数量取决于"加一"的实现方式。若要映射到真实工艺库（如 SkyWater 130nm），需在 `synth` 之后追加 `dfflibmap -liberty <file>.lib` 与 `abc -liberty <file>.lib`，并加 `-D` 指定工艺名。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：*MIS: A Multiple-Level Logic Optimization System*
- 作者 / Authors：R. K. Brayton, R. Rudell, A. Sangiovanni-Vincentelli, A. R. Wang
- 发表 / Venue & Year：*IEEE Transactions on Computer-Aided Design (TCAD)*, 1987

### 背景 / Background
1980 年代中期，逻辑综合刚从学术研究走向工业工具。此前主流的"两级逻辑最小化"（如 Espresso，PLA 时代）无法有效处理多级电路；而实际芯片以多级逻辑网络（NAND/NOR 级联）实现。MIS 是加州大学伯克利分校开发的多级逻辑优化系统，奠定了此后三十年商用综合工具（Design Compiler 等）的理论基础，Brayton 因此被称为"逻辑综合之父"。

### 核心方法 / Key Ideas
MIS 的核心是把布尔函数表示成**布尔网络（Boolean network）** 的有向无环图，每个节点是一个单输出函数。优化分两条主线：**代数方法（algebraic methods）** 把函数当作多项式，用公因子提取、公因子消去、除法（division）等操作提取共享子表达式，速度快、可扩展；**布尔方法（Boolean methods）** 利用 don't-care 集合（可控/可观无关项）进一步化简，更彻底但代价高。系统在脚本（script）控制下交替执行化简（simplify）、重综合（resubstitute）、提取（extract）等变换，逐步收敛到更优网络。

### 结论 / Conclusions
多级优化比两级优化更贴近真实电路，能显著减少面积与级数；"代数 + 布尔"的分层方法在质量与计算量之间取得平衡。MIS 的成功证明：把综合拆成与工艺无关的优化和最后的工艺映射，是一条行之有效的工程路线——这一思想延续至今。

### 对学习的启示 / Takeaways
一是理解"优化即重写"：综合不是神奇地把 RTL 变好，而是用一套可形式化的变换（提取、除、化简）反复重写布尔网络；二是 don't-care 是"免费的优化空间"，综合器敢用它，正是因为它知道哪些输入组合不可能出现；三是读懂任何综合工具报告前，先理解它在布尔网络表示上的操作语义。

## 练习 / Exercises

1. （基础）写出 `F = A·B + A·C` 在"公因子提取"前后的两种门级结构，分别统计两输入门个数，说明哪种更省面积。
2. （基础）对第 4 节的 SDC 示例，解释为什么 `rst_n` 要被设为 false path，而 `q` 需要 `set_output_delay`。
3. （进阶）用 Yosys 综合你自己的一个 8 位计数器，比较在脚本中加不加 `opt` 时 `stat` 报告的单元数差异，并解释差异来源。
4. （思考）如果关键路径太慢，列出至少三种综合阶段可以采取的措施，并说明各自对面积/功耗的副作用。

## 参考资料 / References

1. *MIS: A Multiple-Level Logic Optimization System* — R. K. Brayton, R. Rudell, A. Sangiovanni-Vincentelli, A. R. Wang, *IEEE TCAD*, 1987.
2. *Synthesis and Optimization of Digital Circuits* — Giovanni De Micheli, McGraw-Hill, 1994.（教材）
3. Yosys 官方文档 — https://yosyshq.readthedocs.io/ （开源综合工具）
4. *Liberty User Guide*（Open Source Liberty, IEEE/IEC 62265） — Synopsys/Accellera 规范。
5. *CMOS VLSI Design: A Circuits and Systems Perspective* — N. H. E. Weste & D. M. Harris, Pearson.（教材）
