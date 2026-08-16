---
module: "02"
module_title: "数字逻辑设计"
module_title_en: "Digital Logic Design"
chapter: "2.5"
title: "时序分析与亚稳态"
title_en: "Timing Analysis & Metastability"
tags: [时序分析, 亚稳态, 时钟域交叉, 同步器]
level: 基础
weight: 50
---

# 2.5 时序分析与亚稳态 / Timing Analysis & Metastability

> 一句话中文导语：本章回答"电路能跑多快"以及"时钟边界上为什么必须小心"。
> One-sentence English lead: This chapter answers "how fast can a circuit run" and "why clock boundaries demand care."

## Abstract

This chapter turns the storage-element behavior from Chapter 2.3 into quantitative timing analysis. We define setup time, hold time, and clock-to-Q delay, then derive the maximum clock frequency Fmax = 1/(tcq + tcomb + tsu) and discuss the causes and fixes of setup/hold violations, including pipelining and clock skew. We then confront metastability—a probabilistic failure mode—and explain the mean-time-between-failures (MTBF) concept, why a two-flip-flop synchronizer works, and an overview of clock domain crossing (CDC) techniques. A synthesizable double-flop synchronizer with testbench and a fully worked timing calculation are provided.

## 1. 时序参数 / Timing Parameters

触发器不是瞬时器件，其行为由三个关键时序参数（timing parameters）刻画：

- **建立时间（setup time, tsu）**：时钟有效沿**之前**，数据必须稳定的最短时间。
- **保持时间（hold time, th）**：时钟有效沿**之后**，数据必须继续稳定的最短时间。
- **时钟到输出延迟（clock-to-Q, tcq）**：时钟有效沿**之后**，输出 Q 开始变化的时间。

物理直觉：触发器内部要在采样窗口内"捕获"数据，数据若在 `[t_clk − tsu, t_clk + th]` 窗口内变化，采样结果不确定，甚至引发亚稳态（第 5 节）。`tcq` 则决定了寄存器输出"落后"时钟沿多少，是数据通路延迟的起点。

## 2. 最大时钟频率 / Maximum Clock Frequency

同步电路中，两个相邻触发器之间是一条**时序路径（timing path）**：源触发器输出 → 组合逻辑 → 目的触发器输入。设：

- `tcq`：源触发器 clock-to-Q；
- `tcomb`：两触发器之间组合逻辑的最大传播延迟；
- `tsu`：目的触发器建立时间；
- `tskew`：时钟到达两触发器的偏斜（见第 4 节）。

要在一个周期 T 内完成一次传递，必须满足**建立时间约束**：

```
T ≥ tcq + tcomb + tsu + tskew
```

因此**最大时钟频率**为：

```
Fmax = 1 / (tcq + tcomb + tsu + tskew)
```

当 `tskew` 可忽略时，退化为题目常用的 `Fmax = 1 / (tcq + tcomb + tsu)`。这条公式是**静态时序分析（Static Timing Analysis, STA）** 的基石：STA 不靠仿真，而是穷举所有路径、检查每条路径是否满足约束。

## 3. 建立/保持违例 / Setup & Hold Violations

- **建立违例（setup violation）**：数据到得太晚，即 `T < tcq + tcomb + tsu`。发生在组合路径太长或时钟太快时。
- **保持违例（hold violation）**：数据走得太早，即 `th > tcq + tcomb_min`（`tcomb_min` 为组合逻辑**最小**延迟）。发生在两触发器之间组合逻辑"太短"（甚至只有一根线）而时钟又偏斜时。

**修复手段**：

| 违例 | 成因 | 修复 |
| --- | --- | --- |
| 建立 | 组合路径过长 | 缩短组合路径、**流水化**（插入寄存器拆分长路径）、降频 |
| 建立 | 时钟偏斜大 | 时钟树综合（CTS）均衡偏斜 |
| 保持 | 组合路径过短 | 插入延迟缓冲（buffer）增大 `tcomb_min` |
| 保持 | 偏斜方向不利 | 调整时钟树、修复偏斜 |

**流水化（pipelining）** 是化解建立违例的核心技巧：把一段长组合逻辑 `F = g(f(x))` 拆成两段，中间插一级寄存器，使每拍只需完成原来一半的工作。代价是增加延迟（latency）与寄存器，但吞吐（throughput）与频率大幅提升——这是"以延迟换频率"的经典权衡，也是 CPU 流水线的雏形。

**skew 调度（skew scheduling）**：有意识地让某些触发器的时钟"提前/延后"，把时间裕量（slack）从富余路径"借"给紧张路径，是高性能设计的进阶优化手段。

## 4. 时钟偏斜与抖动 / Clock Skew & Jitter

- **时钟偏斜（clock skew）**：同一时钟到达不同触发器的**时间差**（空间上、固定性的差异）。成因是时钟网络布线长度/负载不均。偏斜会同时影响建立与保持约束，符号取决于偏斜方向。
- **时钟抖动（clock jitter）**：时钟边沿相对于理想位置的**随机**偏移（时间上、随机的差异）。成因是电源噪声、温度、PLL 相位噪声等。抖动会"吃掉"时序裕量，表现为有效周期缩短，需在 Fmax 预算中扣除。

直观区分：skew 是"不同位置到达时间不同"（确定性的），jitter 是"同一位置每拍到达时间抖动"（随机的）。两者都由**时钟树综合（Clock Tree Synthesis, CTS）** 与电源设计来缓解。

## 5. 亚稳态原理 / Metastability

当输入在 `[t_clk − tsu, t_clk + th]` 采样窗口内变化时，触发器输出可能进入**亚稳态（metastability）**：输出既不等于 0 也不等于 1，而是悬浮在中间电平，且**何时稳定、稳定到 0 还是 1，都不可预测**。

亚稳态是**概率性**的：违反时序并不保证出错，只是以一定概率出错。工程上用**平均故障间隔时间（Mean Time Between Failures, MTBF）** 量化：

```
MTBF = e^(tr/τ) / (T0 · f_clk · f_data)
```

其中：

- `tr`：可用的恢复时间（resolution time，近似一个时钟周期）；
- `τ`：器件的时间常数（recovery time constant，工艺相关）；
- `T0`：器件孔径窗口相关常数；
- `f_clk`、`f_data`：采样时钟频率、数据翻转频率。

关键在于 **MTBF 随 `tr` 呈指数增长**——每多给一点恢复时间，故障率就暴跌几个数量级。这为下一节"多级同步器"提供了理论依据。`τ`、`T0` 为器件手册给定的常数，不同工艺差异很大，这里只强调其函数形式。

## 6. 两级触发器同步器 / Two-Flip-Flop Synchronizer

把异步信号直接接进同步电路，触发器的采样窗口必然被异步边沿"随机命中"，从而周期性触发亚稳态。**双触发器同步器（two-flip-flop synchronizer, 2FF sync）** 是单 bit 跨时钟的标准解法：

```
异步输入 d ──▶ [FF1] ──▶ [FF2] ──▶ q（同步输出）
                meta        q
```

- **FF1** 负责采样异步输入，其输出 `meta` 可能进入亚稳态；
- **FF2** 在**下一拍**采样 `meta`，此时 `meta` 已有一个完整周期 `tr ≈ T` 的恢复时间。

由 MTBF 公式，这一级让故障率乘以 `e^(T/τ)` 量级——若 `T = 20τ`，则改善约 `e^20 ≈ 4.8×10^8` 倍。FF2 自己虽然也可能再亚稳态，但其输入 `meta` 已几乎稳定，概率被压到工程上可忽略。**要点**：

1. 两级必须**紧邻**、走最短路径，不能插组合逻辑（否则 `tr` 缩短）；
2. 同步器只能用于**单 bit** 信号；多 bit 信号逐位同步会导致各位"跨拍错位"（见第 7 节）；
3. 同步器不能"消除"亚稳态，只能把概率降到足够低——本质是概率工程。

## 7. 时钟域交叉 CDC 概览 / Clock Domain Crossing Overview

**时钟域交叉（Clock Domain Crossing, CDC）** 指信号从 A 时钟域传到 B 时钟域。不同信号类型需要不同方案：

- **单 bit 电平/慢信号**：用双触发器同步器即可。同步后有一到两拍的延迟，对慢变化的使能/复位信号无碍。
- **单 bit 快脉冲**：脉冲可能短于目标时钟周期而被"漏采"，需先展宽（pulse stretch）再同步。
- **多 bit 数据**：不能逐位同步。常用**握手（handshake）**：发送方用 `req/ack` 两位同步器配合，保证数据稳定后再传；或直接用**异步 FIFO（asynchronous FIFO）**，用 Gray 码指针 + 两级同步器传递"读写指针"，实现高吞吐的跨域数据流。
- **复位**：复位释放若跨域，需专门的复位同步器（异步断言、同步释放），否则可能在目标域造成亚稳态。

CDC 是芯片中出错率最高的环节之一，必须**显式声明每一条跨域路径**并逐条分析，不能指望工具自动兜底。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 建立时间 | Setup time (tsu) | 时钟沿前数据必须稳定的时间 |
| 保持时间 | Hold time (th) | 时钟沿后数据必须稳定的时间 |
| 时钟到输出 | Clock-to-Q (tcq) | 时钟沿到输出变化的延迟 |
| 最大时钟频率 | Fmax | 1/(tcq + tcomb + tsu) |
| 静态时序分析 | Static Timing Analysis (STA) | 不靠仿真验证所有时序路径 |
| 亚稳态 | Metastability | 触发器输出长期停留在非法电平的现象 |
| 时钟偏斜 | Clock skew | 时钟到达不同触发器的时间差 |
| 时钟抖动 | Clock jitter | 时钟边沿的随机偏移 |
| 同步器 | Synchronizer | 降低跨域信号亚稳态概率的电路 |
| 时钟域交叉 | Clock domain crossing (CDC) | 信号在不同时钟域间传递 |

## 实例 / Examples

### 例 1：双触发器同步器 + testbench

```verilog
// examples/02-digital-logic/timing/sync2d.v
module sync2d (
    input  wire clk, rst_n,   // 目标时钟域
    input  wire d,            // 异步输入
    output reg  q             // 同步后的输出
);
    reg meta;                 // 第一级，可能亚稳态

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            meta <= 1'b0;
            q    <= 1'b0;
        end else begin
            meta <= d;        // 第一级采样
            q    <= meta;     // 第二级采样
        end
    end
endmodule
```

```verilog
// examples/02-digital-logic/timing/tb_sync.v
`timescale 1ns/1ps
module tb_sync;
    reg clk, rst_n, d;
    wire q;

    sync2d u (.clk(clk), .rst_n(rst_n), .d(d), .q(q));

    initial clk = 0;
    always #5 clk = ~clk;      // 周期 10 ns

    initial begin
        $dumpfile("tb_sync.vcd");
        $dumpvars(0, tb_sync);
        rst_n = 0; d = 0;
        #12 rst_n = 1;

        // 用非时钟对齐的延时制造"异步"翻转
        d = 1'b1; #23;         // 23 ns 非 10 的倍数 → 相对时钟异步
        d = 1'b0; #37;
        d = 1'b1; #20;
        #30;

        $display("d=%b q=%b (q 应在两个时钟沿后跟随 d)", d, q);
        $finish;
    end
endmodule
```

运行方式：`iverilog -o sim.vvp -s tb_sync tb_sync.v sync2d.v && vvp sim.vvp`

说明：RTL 仿真用理想寄存器，**无法真正模拟亚稳态**（那需要晶体管级 SPICE 仿真）。本例演示的是同步器的**功能行为**——输出滞后输入两拍、且与异步沿无关；真正的亚稳态与 MTBF 分析要靠公式与器件参数。

### 例 2：时序计算例题（逐步演算）

**题**：某同步电路中两触发器之间的组合逻辑最大延迟 `tcomb = 5.0 ns`，最小延迟 `tcomb_min = 0.3 ns`；触发器 `tcq = 0.5 ns`、`tsu = 0.2 ns`、`th = 0.1 ns`；时钟偏斜 `tskew = 0.3 ns`。求最大时钟频率，并判断保持时间是否满足。

**解（建立时间）**：

```
T_min = tcq + tcomb + tsu + tskew
      = 0.5 + 5.0 + 0.2 + 0.3
      = 6.0 ns

Fmax = 1 / T_min = 1 / 6.0 ns ≈ 166.7 MHz
```

**解（保持时间）**：保持要求 `th + tskew ≤ tcq + tcomb_min`。

```
左式 = th + tskew = 0.1 + 0.3 = 0.4 ns
右式 = tcq + tcomb_min = 0.5 + 0.3 = 0.8 ns
0.4 ≤ 0.8  → 满足，保持余量 0.4 ns
```

**结论**：该电路最高可跑约 166 MHz；若需更高频率，应把 5 ns 的组合路径**流水化**（拆成两段 ≤ 2.5 ns 的路径），则 Fmax 可接近翻倍。注意：保持违例与时钟频率无关，只能靠加 buffer 或修偏斜解决。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：*Nonblocking Assignments in Verilog Synthesis, Coding Styles That Kill!*
- 作者 / Authors：Clifford E. Cummings
- 发表 / Venue & Year：SNUG（Synopsys Users Group），San Jose，2000（**工程经典文章**）

### 背景 / Background
Verilog 有两类赋值：阻塞赋值（`=`）与非阻塞赋值（`<=`）。它们在仿真中更新时机不同，若混用，仿真结果可能与综合后的硬件行为不一致——即"仿真竞争（race）"问题。Cummings 在 2000 年 SNUG 的这篇经典文章系统剖析了由此产生的、能"杀死"设计的编码风格。

### 核心方法 / Key Ideas
文章的核心是四条**黄金准则**：

1. 时序逻辑（`always @(posedge clk)`）一律用**非阻塞赋值 `<=`**；
2. 组合逻辑（`always @(*)`）一律用**阻塞赋值 `=`**；
3. 同一 `always` 块内不要混用两种赋值；
4. 触发器输出之间不要用阻塞赋值串接，否则造成"仿真顺序相关"的竞争。

文章用大量可复现的小例子（如两个串接的触发器）演示了混用赋值导致的仿真/综合不匹配，并给出"非阻塞赋值让 RHS 在边沿统一采样、统一更新"的底层原理。

### 结论 / Conclusions
正确使用非阻塞赋值，能让仿真行为与"寄存器在时钟沿并行更新"的硬件语义严格一致，从而消除仿真竞争；错误风格则导致前仿通过、后仿（门级）失败的隐蔽 bug。这些准则已成为工业界 Verilog RTL 编码的事实标准。

### 对学习的启示 / Takeaways
一是把"赋值方式"上升到"电路语义"高度：`<=` 对应触发器并行更新，`=` 对应组合逻辑串行求值；二是写 RTL 前先想清楚"这一块是组合还是时序"，再用对应赋值；三是理解这条规则正是第 2.5 章时序模型（寄存器边沿采样）在语言层面的体现——仿真竞争与亚稳态本质都是"边沿附近发生了什么"。

## 练习 / Exercises

1. （基础）已知 `tcq = 0.6 ns`、`tcomb = 4.0 ns`、`tsu = 0.2 ns`、`tskew = 0`，求 Fmax；若把组合路径流水化拆成两段（每段 2.0 ns），Fmax 变为多少？
2. （进阶）解释为何**保持违例与时钟频率无关**，并说明在"两触发器之间只有一根直连线"时，什么样的偏斜会导致保持违例。
3. （进阶）用 MTBF 公式说明：为什么双触发器同步器能大幅降低亚稳态故障率？若单级 MTBF 为 1 年，`tr/τ = 20`，估算加一级后的 MTBF。
4. （思考）设计一个跨时钟域的 8 位数据传递方案：说明为何不能把 8 根线各自接一个双触发器同步器，并画出异步 FIFO 或握手方案的框图。

## 参考资料 / References

1. Cummings, C. E. "Nonblocking Assignments in Verilog Synthesis, Coding Styles That Kill!" *SNUG*, 2000.
2. *Digital Design and Computer Architecture* — David Money Harris & Sarah L. Harris, Morgan Kaufmann. （教材）
3. Dally, W. J., & Poulton, J. W. *Digital Systems Engineering*. Cambridge University Press, 1998.（时钟与信号完整性）
4. Ginosar, R. "Metastability and Synchronizers: A Tutorial." *IEEE Design & Test of Computers*, 2011.
