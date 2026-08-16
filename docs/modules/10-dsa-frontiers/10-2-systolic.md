---
module: "10"
module_title: "领域专用架构与前沿"
module_title_en: "Domain-Specific Architectures & Frontiers"
chapter: "10.2"
title: "脉动阵列与矩阵乘法加速"
title_en: "Systolic Arrays & Matrix-Multiply Acceleration"
tags: [脉动阵列, 数据流, 矩阵乘法, INT8量化]
level: 前沿
weight: 20
---

# 10.2 脉动阵列与矩阵乘法加速 / Systolic Arrays & Matrix-Multiply Acceleration

> 一句话中文导语：本章从"矩阵乘法的数据复用"出发，讲清脉动阵列的原理、数据流分类与 TPU 的 256×256 阵列，并手把手推演一个 2×2 乘法的数据流动。
> One-sentence English lead: Starting from data reuse in matrix multiplication, this chapter explains the systolic array's principle, its dataflow taxonomy, and the TPU's 256×256 array, then traces a 2×2 multiply by hand.

## Abstract

This chapter studies the systolic array, the workhorse dataflow behind Google's TPU and nearly every deep-learning accelerator. It begins with the three forms of data reuse in matrix multiplication — input, weight, and output stationary — which motivate keeping one operand fixed inside the array. It then presents Kung and Leiserson's original systolic idea, the three classic dataflows, and Eyeriss's row-stationary taxonomy. A detailed look inside the TPU v1's 256×256 unit covers its MAC cell, FIFOs, and unified buffer, followed by PE micro-architecture, INT8 quantization bit widths, and the array's limits. A complete SystemVerilog 4×4 systolic array and a hand-traced 2×2 matrix multiply make the dataflow concrete.

## 1. 矩阵乘法的数据复用分析 / Data Reuse in Matrix Multiplication

深度学习推理的绝大部分计算量，最终都归结为一件事：**矩阵乘法（matrix multiply）**，或者它的近亲——卷积（可展开为矩阵乘）。因此，理解 DSA 的起点，是问一个问题：一次矩阵乘里，有哪些数据可以被**复用（reuse）**，从而不必反复从内存搬运？

设 `C = A × B`，其中 `A` 是 M×K 的激活（activation）矩阵，`B` 是 K×N 的权重（weight）矩阵，`C` 是 M×N 的输出。元素 `C[i][j] = Σ_k A[i][k]·B[k][j]`。三类数据的复用次数一目了然：

| 数据 | 符号 | 被复用次数 | 复用含义 |
| --- | --- | --- | --- |
| 权重 | `B[k][j]` | M 次 | 同一个权重对每一行输出（每个 batch 样本）都乘一次 |
| 激活（输入） | `A[i][k]` | N 次 | 同一个激活对每一列输出（每个输出神经元）都乘一次 |
| 部分和（输出） | `C[i][j]` | K 次 | 同一个输出累加 K 次（沿归约维 k） |

**复用次数决定架构**。既然每种数据都能被反复使用，就有三种"把谁固定住"的策略，对应三种数据流（下一节详述）：

- **权重固定（weight-stationary）**：把 `B` 留在阵列里，让 `A` 和部分和流动——TPU 的选择。
- **输出固定（output-stationary）**：把 `C` 的部分和留在阵列里，让 `A`、`B` 流过——Eyeriss 之前的很多设计。
- **输入固定（input-stationary）**：把 `A` 留在阵列里，让 `B` 和部分和流动。

复用的根本好处是**把"访存"变成"近邻传递"**：数据一旦进入阵列，就在相邻处理单元之间像接力棒一样传递，而不是反复回到全局内存。这正是脉动阵列的由来。

## 2. 脉动阵列原理 / The Systolic Array Principle

**脉动阵列（systolic array）** 由 H. T. Kung 与 Charles Leiserson 在 1979 年提出。名字来自生理学："systole" 是心脏收缩、把血液有节奏地泵向全身的动作。作者用它做比喻：**数据像心跳一样，有节奏地（rhythmically）被泵过处理单元阵列**。

脉动阵列的定义性特征有三条：

1. **规则的结构（regular structure）**：阵列由大量**相同的处理单元（PE, Processing Element）**组成，PE 之间只有**相邻连接**（左—右、上—下），没有长距离连线。这对 VLSI 极友好——布线短、易扩展、时钟可跑得快。
2. **数据有节奏地流动（rhythmic data flow）**：每个 PE 每个周期做一次固定的小运算（如乘加），然后把数据传给邻居。数据在阵列中形成"波前（wavefront）"，像水波一样前进。
3. **每个数据被多次使用（data reuse）**：数据进入阵列后，边流动边被沿途的 PE 反复利用，从而把内存带宽需求降到最低。

对比通用 CPU：CPU 每个周期取一条指令、从寄存器堆读几个操作数、算完写回，控制开销大；脉动阵列则让**计算本身就携带了数据移动**，几乎不需要指令——数据流就是程序。这就是它在固定算法上能效极高的根本原因。

一个关键的工程直觉：脉动阵列把矩阵乘的**时间维**（`for i, for j, for k` 三重循环）展开成了**空间维**（PE 阵列的二维网格）+ 时间维（流水推进）。理解这一点，就理解了 DSA 的"空间展开并行"（见 10.1 章）。

## 3. 三种数据流与 Eyeriss 的 RS 分类 / Three Dataflows & Eyeriss's RS Taxonomy

按"谁被固定、谁在流动"，经典数据流有三种，后来 Eyeriss 论文（Chen et al., 2016）给出系统分类并加入第四种：

| 数据流 | 固定（留在 PE 中） | 流动 | 典型代表 |
| --- | --- | --- | --- |
| 权重固定 WS（Weight-Stationary） | 权重 | 激活（水平）、部分和（垂直） | TPU v1、NVDLA |
| 输出固定 OS（Output-Stationary） | 部分和 | 激活、权重 | 许多早期 CNN 加速器 |
| 输入固定 IS（Input-Stationary） | 激活 | 权重、部分和 | 部分信号处理阵列 |
| 行固定 RS（Row-Stationary） | 一行（1D 卷积复用） | 其余 | **Eyeriss** 自身 |

WS 最适合"权重远小于激活、且权重可被全部批样本复用"的推理场景——这正是 TPU 的假设：权重矩阵 `B` 一旦装载，就待在 PE 里，激活 `A` 和部分和从旁流过。

Eyeriss 的贡献在于把数据流抽象成一个**能耗最小化问题**：给定存储层次（DRAM → 全局缓冲 → PE 阵列 → 寄存器堆）每层访存的能量代价不同，最优数据流是让**最频繁的数据移动发生在最便宜的存储层**。它据此提出 **RS（Row-Stationary）**：把一维卷积的"行复用"也纳入，把权重、激活、部分和三种复用统一在 PE 内部完成，从而在 AlexNet 等卷积网络上显著降低数据搬运能耗。理解 RS 不必记细节，关键是记住它的**方法论**：**数据流的选择 = 数据复用模式 × 存储层次能量代价**的优化。

## 4. TPU v1 的 256×256 阵列剖析 / Inside the TPU v1's 256×256 Array

TPU v1（Jouppi et al., ISCA 2017）的核心是**矩阵乘单元（Matrix Multiply Unit, MMU）**，一个 256×256 的脉动阵列，共 65,536 个 MAC 单元，700 MHz 下峰值 92 TOPS（65,536 × 2 × 700 MHz）。围绕它有三个关键部件：

- **MAC 单元（Multiply-Accumulate）**：每个单元每周期做一次 8 位乘加，把乘积加到从上方流下来的部分和上。权重一旦装载就**固定**在单元里（WS 数据流）。
- **权重 FIFO（Weight FIFO）**：权重矩阵不直接从主存进入阵列，而是先经过一个 FIFO 缓冲，以约 30 GB/s 从 DDR3 DRAM 预取，再按节奏送入阵列，避免阵列因访存停顿。
- **统一缓冲（Unified Buffer）**：24 MiB 的片上存储，存放激活值。它扮演"第二层存储"角色，让 256×256 阵列处理的输入尽量来自片上而非片外 DRAM。

整条数据路径是：DDR3 DRAM → 权重 FIFO（权重）/ 统一缓冲（激活）→ 256×256 脉动阵列 → 累加器缓冲（4 MiB）→ 统一缓冲（供下一层复用）→ …… 可以看到，**数据在片内闭环流动**，片外 DRAM 只在权重与首尾激活处被触碰。这正是它每瓦能做 2.3 万亿次运算的原因之一。

注意：TPU v1 只做推理（inference），权重是**已知且固定**的，所以它可以大胆地把权重"烧"进阵列、让激活"流"过去。这是"领域约束 → 架构简化"的又一次体现。

## 5. PE 设计与控制 / PE Micro-Architecture & Control

单个 PE 的逻辑极其简单（对应第 8 节的 SystemVerilog 代码）：

- 三个数据端口：`a_in`（激活，来自左）、`w_in`（权重，来自上）、`ps_in`（部分和，来自上）。
- 三个输出端口：`a_out = a_in`（传给右）、`w_out = w_reg`（传给下）、`ps_out = ps_in + a_in·w_reg`（传给下）。
- 一个内部寄存器 `w_reg`（保存权重）与一个 `load_w` 控制位（装载权重）。

控制分两个阶段：

1. **装载阶段（weight loading）**：`load_w=1`，权重从顶缘逐行泵入，每个 PE 在对应周期锁存自己的权重（第 k 行的权重在装载开始后的第 k 个周期到达第 k 行）。
2. **计算阶段（compute）**：`load_w=0`，激活从**左缘**泵入，每个周期向右推进一格；部分和从**顶缘**（初值为 0）向下累加，从**底缘**流出最终结果。

因为所有 PE 行为一致、只做相邻传递，整个阵列的时钟可以很快，且**无需全局广播**——这是脉动阵列能扩展到 256×256 而不散架的结构性原因。

## 6. INT8 量化乘加与累加位宽 / INT8 MAC and Accumulator Bit Width

DSA 的能效有很大一部分来自**降低精度（reduced precision）**，这里必须算清楚"位宽账"：

- 两个 INT8（8 位有符号整数，范围 -128~127）相乘，乘积是 16 位（范围 -16256~16384 可容纳，实际最大 127×127=16129，最小 -128×127=-16256）。
- 累加 K 个 16 位乘积，结果最多需要 `16 + ⌈log2 K⌉` 位。对 TPU 的 K=256，需要 `16 + 8 = 24` 位。
- 工程上取 **32 位累加器（accumulator）**，留出 8 位余量防溢出——这也正是 TPU 配置 4 MiB 累加缓冲的原因（65,536 个 32 位累加器 ≈ 256 KB，外加乒乓/缓冲）。

量化（quantization）的完整流程是：FP32 权重/激活 → 按比例因子（scale）与零点（zero point）映射到 INT8 → 阵列内 INT8 乘加、INT32 累加 → **反量化（dequantize）**回浮点或直接进入下一层。位宽选择是一个精度—面积—功耗的三角权衡：8 位通常对推理精度影响很小，却能把乘法器数量（相对 FP32）放大近 4 倍、功耗降一个数量级。这也是为什么"允许用 INT8"是 DSA 最重要的架构决策之一。

## 7. 脉动阵列的局限 / Limits of the Systolic Array

脉动阵列不是万能药，三个局限必须正视：

1. **形状不匹配（shape mismatch）**：阵列是 256×256 的固定方格，而真实矩阵维度千变万化。处理 300×300 的矩阵就得**分块（tiling）**，把大矩阵切成 256 的块，块间还要处理边界与累加，带来控制复杂度与部分浪费。
2. **稀疏性利用差（sparsity）**：深度网络经过剪枝（pruning）后，权重矩阵里大量元素为 0。但脉动阵列是**稠密（dense）**计算——即使权重是 0，也要占一个周期、耗一份能量地"乘进去"。稀疏加速（跳过零）需要额外的编码与调度，与规则的脉动流天然冲突。
3. **灵活性差**：一旦算法从"矩阵乘"变成"逐元素、排序、图遍历"等不规则算子，脉动阵列就难以高效映射，需要旁的通用单元兜底（TPU 里就有激活函数单元、归一化单元等）。

这三点，正是后续章节的分岔点：10.3 章的 GPU 用"灵活 SIMT"弥补了 DSA 的刚性，10.4 章的 PIM 试图把阵列搬进存储以再省一步搬运。理解脉动的"能"与"不能"，就读懂了整个加速器设计空间。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 脉动阵列 | Systolic array | 数据有节奏流过处理单元阵列的并行结构 |
| 处理单元 | Processing Element (PE) | 阵列中的最小计算单元（一次乘加） |
| 权重固定 | Weight-stationary (WS) | 权重留在 PE 中，激活与部分和流动 |
| 输出固定 | Output-stationary (OS) | 部分和留在 PE 中，激活与权重流动 |
| 输入固定 | Input-stationary (IS) | 激活留在 PE 中，权重与部分和流动 |
| 行固定 | Row-stationary (RS) | Eyeriss 提出的 1D 卷积行复用数据流 |
| 数据复用 | Data reuse | 同一数据在阵列中被多次使用 |
| 乘加单元 | Multiply-Accumulate (MAC) | 一次乘法加一次累加的组合运算 |
| 量化 | Quantization | 把 FP32 映射到 INT8 等低精度表示 |
| 累加器 | Accumulator | 保存部分和的高位宽寄存器 |

## 实例 / Examples

### 例 1：SystemVerilog 4×4 脉动阵列（PE + 阵列连接 + 控制）

```systemverilog
// examples/10-dsa-frontiers/systolic/pe.sv
// 权重固定的处理单元：激活向右流、权重向下流、部分和向下累加。
module pe #(parameter W = 8, parameter P = 32) (
    input  wire             clk,
    input  wire             rst_n,
    input  wire [W-1:0]     a_in,     // 激活（来自左）
    input  wire [W-1:0]     w_in,     // 权重（来自上）
    input  wire [P-1:0]     ps_in,    // 部分和（来自上）
    input  wire             load_w,   // 装载权重使能
    input  wire             clr,      // 清零部分和
    output wire [W-1:0]     a_out,    // 激活（向右）
    output wire [W-1:0]     w_out,    // 权重（向下）
    output wire [P-1:0]     ps_out    // 部分和（向下）
);
    reg [W-1:0] w_reg;                 // 保存的权重
    reg [W-1:0] a_reg;                 // 打拍的激活
    reg [P-1:0] ps_reg;                // 打拍的部分和

    assign a_out  = a_reg;
    assign w_out  = w_reg;
    assign ps_out = ps_reg;

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            w_reg  <= {W{1'b0}};
            a_reg  <= {W{1'b0}};
            ps_reg <= {P{1'b0}};
        end else begin
            if (load_w) w_reg <= w_in;                 // 锁存权重
            a_reg  <= a_in;                            // 激活向右传递
            // 乘加：16 位乘积（自动零扩展）+ 输入部分和，累加进 P 位
            ps_reg <= (clr ? {P{1'b0}} : ps_in) + a_in * w_reg;
        end
    end
endmodule
```

```systemverilog
// examples/10-dsa-frontiers/systolic/systolic_4x4.sv
// 4x4 阵列连接：生成循环把 16 个 PE 按相邻规则接成网格。
module systolic_4x4 #(parameter W = 8, parameter P = 32) (
    input  wire             clk,
    input  wire             rst_n,
    input  wire [W-1:0]     a_in [0:3],   // 左缘激活（4 行）
    input  wire [W-1:0]     w_in [0:3],   // 顶缘权重（4 列）
    input  wire [P-1:0]     ps_in [0:3],  // 顶缘部分和（4 列，常接 0）
    input  wire             load_w,
    input  wire             clr,
    output wire [P-1:0]     ps_out [0:3]  // 底缘累加结果（4 列）
);
    wire [W-1:0] a_line [0:3][0:4];   // a_line[r][c] = 第 r 行第 c 列 PE 的左输入
    wire [W-1:0] w_line [0:4][0:3];   // w_line[r][c] = 第 r 行第 c 列 PE 的上输入
    wire [P-1:0] ps_line [0:4][0:3];  // ps_line[r][c] = 第 r 行第 c 列 PE 的上输入

    genvar r, c;
    generate
        for (c = 0; c < 4; c = c + 1) begin : edge_top
            assign w_line[0][c]  = w_in[c];   // 顶缘权重
            assign ps_line[0][c] = ps_in[c];  // 顶缘部分和
        end
        for (r = 0; r < 4; r = r + 1) begin : edge_left
            assign a_line[r][0] = a_in[r];    // 左缘激活
        end
        for (r = 0; r < 4; r = r + 1) begin : rows
            for (c = 0; c < 4; c = c + 1) begin : cols
                pe #(.W(W), .P(P)) u_pe (
                    .clk(clk), .rst_n(rst_n),
                    .a_in(a_line[r][c]), .w_in(w_line[r][c]), .ps_in(ps_line[r][c]),
                    .load_w(load_w), .clr(clr),
                    .a_out(a_line[r][c+1]), .w_out(w_line[r+1][c]), .ps_out(ps_line[r+1][c])
                );
            end
        end
        for (c = 0; c < 4; c = c + 1) begin : out
            assign ps_out[c] = ps_line[4][c]; // 底缘输出
        end
    endgenerate
endmodule
```

```systemverilog
// examples/10-dsa-frontiers/systolic/systolic_ctrl.sv
// 简化控制：先装载 4 行权重（同时清部分和），再计算若干周期，最后置 done。
module systolic_ctrl (
    input  wire clk, input  wire rst_n, input  wire start,
    output reg  load_w, output reg  clr, output reg  done
);
    localparam IDLE = 2'd0, LOAD = 2'd1, COMPUTE = 2'd2, FINISH = 2'd3;
    reg [1:0] state;
    reg [3:0] cnt;

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            state <= IDLE; load_w <= 1'b0; clr <= 1'b0; done <= 1'b0; cnt <= 0;
        end else begin
            case (state)
                IDLE: begin
                    load_w <= 1'b0; clr <= 1'b0; done <= 1'b0; cnt <= 0;
                    if (start) state <= LOAD;
                end
                LOAD: begin
                    load_w <= 1'b1; clr <= 1'b1;        // 边装载边清部分和
                    if (cnt == 4'd3) begin cnt <= 0; state <= COMPUTE; end
                    else cnt <= cnt + 1'b1;
                end
                COMPUTE: begin
                    load_w <= 1'b0; clr <= 1'b0;        // 开始累加
                    if (cnt == 4'd7) begin cnt <= 0; state <= FINISH; end
                    else cnt <= cnt + 1'b1;
                end
                FINISH: begin done <= 1'b1; state <= IDLE; end
                default: state <= IDLE;
            endcase
        end
    end
endmodule
```

运行方式（Icarus Verilog，需 SystemVerilog 语法）：

```
iverilog -g2012 -o sim.vvp pe.sv systolic_4x4.sv systolic_ctrl.sv tb.sv && vvp sim.vvp
```

注：此为**骨架代码**，`tb.sv` 需按第 9 节示例的时间表向 `a_in/w_in/ps_in` 送数并检查 `ps_out`；真实芯片还会加入权重/激活的 skew 调度、分块与反量化。

### 例 2：2×2 矩阵乘的手工推演

计算 `Y = A·W`，其中 `A = [[a00,a01],[a10,a11]]`、`W = [[w00,w01],[w10,w11]]`。采用权重固定：`PE(r,c)` 固定 `W[r][c]`，激活按"`A[i][k]` 在第 `i+k` 周期进入第 k 行"的倾斜方式送入，部分和沿列向下累加。

| 周期 | 左缘输入（行0 / 行1） | 各 PE 此刻见到的激活 a | 底缘产出 |
| --- | --- | --- | --- |
| 0 | `a00` / `0` | PE(0,0)=`a00`，其余 0 | — |
| 1 | `a10` / `a01` | PE(0,0)=`a10`，PE(0,1)=`a00`，PE(1,0)=`a01` | `Y[0][0] = a00·w00 + a01·w10` |
| 2 | `0` / `a11` | PE(0,1)=`a10`，PE(1,0)=`a11`，PE(1,1)=`a01` | `Y[1][0] = a10·w00 + a11·w10`；`Y[0][1] = a00·w01 + a01·w11` |
| 3 | `0` / `0` | PE(1,1)=`a11` | `Y[1][1] = a10·w01 + a11·w11` |

请对照：第 1 周期 PE(0,0) 算出 `a00·w00` 并沿列向下传，第 1 周期 PE(1,0) 用 `a01` 加上它，得到 `Y[0][0]`——注意 `a00` 与 `a01` **差一个周期**进入阵列，正是这个"倾斜（skew）"让部分和能与正确的激活相遇。4 个结果在第 1~3 周期依次从底缘"斜着"流出，这就是"数据像心跳一样有节奏地流过阵列"的字面意思。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Systolic Arrays (for VLSI)
- 作者 / Authors：H. T. Kung & Charles E. Leiserson
- 发表 / Venue & Year：*Sparse Matrix Proceedings*, 1979（★ 必读，脉动阵列奠基文献）

### 背景 / Background
1970 年代末，VLSI 集成度快速提高，但设计方法还停留在"把 CPU 那套搬进来"。Kung 与 Leiserson 观察到：VLSI 真正的瓶颈不是晶体管数量，而是**通信与访存**——长线、全局广播、反复访存都会拖慢整片。他们提出的问题是：能否设计一种结构，让计算与通信**局域化**，从而让时钟跑满、带宽需求最小。

### 核心方法 / Key Ideas
作者给出"脉动阵列"这个通用范式：大量相同 PE 按规则网格互连，每个 PE 只与邻居通信、每周期做一次固定运算并把数据传给邻居；数据从阵列边缘泵入，像心跳一样有节奏地流过，在流动中完成多路复用。论文给出了矩阵乘法、卷积、多项式求值、图算法（传递闭包）等多种问题的脉动映射，证明了这一范式的普适性。

### 结论 / Conclusions
脉动阵列把"计算"与"数据流动"统一起来，使访存与通信都被限定在相邻 PE 之间，从而能在大规模 VLSI 上同时获得高吞吐与低带宽需求。它是"用空间换时间、用局域换带宽"的典范，奠定了此后近四十年所有矩阵乘法加速器（包括 TPU）的结构基础。

### 对学习的启示 / Takeaways
第一，**性能瓶颈常常不在计算而在数据移动**——脉动阵列的成功源于它对"数据复用"的极致利用，这比任何乘法器优化都重要。第二，"规则的局域结构"是 VLSI 友好的关键，理解它你才能理解为何 TPU 敢做 256×256。第三，读完这篇 1979 年的老论文，你会发现今天动辄 92 TOPS 的芯片，原理早在近半个世纪前就写好了——**经典的价值在于它给出了不变的底层约束**。

### 补充精读（简述）/ Companion Paper in Brief

Chen, Y.-H. et al. "Eyeriss: An Energy-Efficient Reconfigurable Accelerator for Deep Convolutional Neural Networks." *IEEE JSSC*, 2016. 这篇论文把数据流抽象为"**数据复用模式 × 存储层次能量代价**"的优化问题，系统分类了 WS/OS/IS 数据流并提出 **RS（Row-Stationary）**。它的方法论价值大于具体设计：当你面对一个新算子，先问"哪种数据被复用最多、最该留在最便宜的存储里"，再选数据流——这是所有 DSA 设计的通用起点。

## 练习 / Exercises

1. （基础）写出 `C = A×B`（A 为 M×K、B 为 K×N）中权重、激活、部分和各自的复用次数，并说明"复用次数最大"的那类数据为什么通常被"固定"在阵列里。
2. （进阶）在例 2 的 2×2 推演中，把输入改为**输出固定**数据流（部分和留在 PE 中），重新画出每个周期进入阵列的 `A` 与 `W` 值，并说明两种数据流在"谁被复用"上的本质差别。
3. （进阶）把 `pe.sv` 中的累加位宽 `P` 从 32 改为 16，对一个 K=256 的矩阵乘会出现什么现象？请用"16 + ⌈log2 K⌉ 位"的公式解释，并给出避免溢出的两种做法。
4. （思考）脉动阵列处理稀疏矩阵（大量零权重）会浪费算力。请设计一种"跳过零"的编码/调度思路，并分析它为什么破坏了"规则节奏"这一脉动阵列的根本优点。

## 参考资料 / References

1. Kung, H. T., & Leiserson, C. E. "Systolic Arrays (for VLSI)." *Sparse Matrix Proceedings*, 1979.
2. Chen, Y.-H. et al. "Eyeriss: An Energy-Efficient Reconfigurable Accelerator for Deep Convolutional Neural Networks." *IEEE JSSC*, 2016.
3. Jouppi, N. P. et al. "In-Datacenter Performance Analysis of a Tensor Processing Unit." *ISCA*, 2017.
4. Hennessy, J. L., & Patterson, D. A. *Computer Architecture: A Quantitative Approach, 6th ed.* Morgan Kaufmann.（教材，第 7 章 DSA 专题）
