---
module: "02"
module_title: "数字逻辑设计"
module_title_en: "Digital Logic Design"
chapter: "2.3"
title: "时序逻辑与寄存器"
title_en: "Sequential Logic & Registers"
tags: [时序逻辑, 触发器, 计数器, 寄存器]
level: 入门
weight: 30
---

# 2.3 时序逻辑与寄存器 / Sequential Logic & Registers

> 一句话中文导语：本章引入"记忆"——从锁存器到寄存器、计数器与同步设计原则。
> One-sentence English lead: This chapter introduces memory—from latches to registers, counters, and synchronous design discipline.

## Abstract

Sequential logic differs from combinational logic in that its output depends on both the current inputs and the history of past inputs, which requires storage elements. This chapter explains bistability and builds up storage from the SR latch (and its illegal state) through the transparent D latch to the edge-triggered D flip-flop with asynchronous and synchronous resets. We then compose flip-flops into registers, register files, shift registers, counters, and clock dividers, and close with the synchronous design discipline that avoids combinational loops and unintended latches. A synthesizable Verilog example with a counter and a universal shift register is provided.

## 1. 双稳态与存储原理 / Bistability & Storage

组合逻辑"算完就忘"，因为输出没有反馈。要让电路**记住**信息，需要正反馈形成**双稳态（bistable）**：两个稳定状态 `0` 和 `1`，一旦进入某个状态就能无限保持。

最简单的双稳态是**两个反相器首尾相接**：

```
   ┌─────┐      ┌─────┐
──▶│ NOT │──┬──▶│ NOT │──▶ Q
   └─────┘  │   └─────┘
        └───────┘
```

如果 `Q=0`，经反馈维持 `0`；如果 `Q=1`，维持 `1`。它没有输入，上电后落在哪个状态不可控，因此只能作"存储原语"的骨架。真正可控的存储单元是**锁存器（latch）** 与**触发器（flip-flop）**：锁存器是**电平敏感**的（在使能有效期间透明），触发器是**边沿触发**的（只在时钟边沿采样）。

## 2. SR 锁存器 / SR Latch

**SR 锁存器** 用两个交叉耦合的或非门（NOR）实现：

```
Q     = ¬(R + ¬Q_next)   —— 反馈形式
¬Q    = ¬(S + Q_next)
```

其行为由输入 S（置位 Set）、R（复位 Reset）决定：

| S | R | 状态 | 说明 |
| --- | --- | --- | --- |
| 0 | 0 | 保持 | 维持上一个状态 |
| 1 | 0 | 置位 | Q = 1 |
| 0 | 1 | 复位 | Q = 0 |
| 1 | 1 | 非法 | Q 与 ¬Q 都为 0，且随后行为不确定 |

**非法态问题**：当 S=R=1 时，两个输出同时为 0（违反"互补"约定）；一旦 S、R 同时回到 0，下一状态取决于哪个门先变，产生**竞争（race）**，结果不可预测。这就是 SR 锁存器必须避免 `S=R=1` 的原因。改进方向是用带使能的 D 锁存器，从根本上消除非法输入组合。

## 3. D 锁存器 / D Latch

**D 锁存器（D latch）** 在 SR 锁存器前加逻辑，使 S、R 永远互补（`S=D, R=¬D`），从而杜绝非法态。它有一个**使能端（enable）**：

- 使能 = 1（透明窗口）：输出跟随输入，`Q = D`；
- 使能 = 0：锁存，保持最后的值。

D 锁存器是"电平敏感"的：只要使能有效，输入的变化会**直接透传到输出**，这段期间称为**透明窗口（transparent window）**。透明性使 D 锁存器不适合直接做寄存器——若时钟高电平期间数据抖动，输出会跟着抖，无法保证"一拍采样一次"。

## 4. D 触发器 / D Flip-Flop

**D 触发器（D flip-flop, DFF）** 只在**时钟边沿**采样输入，其余时间输出保持不变，是同步设计的核心存储元件。

### 4.1 主从结构与边沿触发 / Master-Slave & Edge Triggering

**主从触发器（master-slave）** 用两个 D 锁存器串联、由互补时钟驱动：时钟为低时"主"锁存器透明、接收 D；时钟上升沿来临时"主"锁存、把值交给"从"锁存器输出。这样输出只在上升沿改变一次，等效于**边沿触发（edge-triggered）**。现代工艺常用传输门直接实现真正的边沿采样，但"只在边沿更新"的行为模型相同。

### 4.2 异步复位与同步复位 / Asynchronous vs Synchronous Reset

复位把触发器置于已知初始状态，是上电与出错恢复的关键。

- **异步复位（asynchronous reset）**：复位信号不依赖时钟，一旦有效立即复位；常用于上电或全局复位，但复位释放时若与时钟沿靠得太近，可能产生亚稳态（见第 2.5 章）。
- **同步复位（synchronous reset）**：复位只在时钟边沿被采样，时序更干净、易于 STA 分析，但无法在无时钟时复位。

Verilog 中两者的写法差异：

```verilog
// 异步复位（低有效）：复位信号出现在敏感列表
always @(posedge clk or negedge rst_n)
    if (!rst_n) q <= 1'b0;
    else        q <= d;

// 同步复位：只有时钟在敏感列表
always @(posedge clk)
    if (!rst_n) q <= 1'b0;
    else        q <= d;
```

## 5. 寄存器与寄存器堆 / Registers & Register File

- **寄存器（register）**：n 个 DFF 共享同一时钟与复位，一次存储 n 位，是最基本的存储单元。
- **寄存器堆（register file）**：一组寄存器 + 读/写地址译码与多路选择。CPU 中的通用寄存器堆（如 32 个 32 位寄存器）通过**读端口（MUX）** 与**写端口（译码 + 写使能）** 实现"每周期读两个、写一个"。寄存器堆是数据通路（datapath）的枢纽。

寄存器必须由**同一时钟**驱动，写使能（write enable）决定时钟沿是否更新值，这是"寄存器 + 使能"的标准写法。

## 6. 移位寄存器 / Shift Register

**移位寄存器（shift register）** 把一组 DFF 首尾相连，每个时钟沿把数据整体移动一位。按数据进出方式分为：

| 类型 | 输入 | 输出 | 用途 |
| --- | --- | --- | --- |
| SISO | 串行 | 串行 | 延迟线 |
| SIPO | 串行 | 并行 | 串转并 |
| PISO | 并行 | 串行 | 并转串 |
| 通用 universal | 多种模式 | 多种模式 | 上述全部 + 保持/左移/右移 |

**通用移位寄存器（universal shift register）** 用 2 位模式信号 `mode` 选择操作：保持（00）、左移（01）、右移（10）、并行装载（11），是 UART、SPI 等串行接口的基础构件。

## 7. 计数器 / Counter

**计数器（counter）** 是最常见的时序电路，本质上是一个"寄存器 + 加法器"的反馈环：每拍把当前值加 1 写回。

- **二进制加/减计数器（binary up/down counter）**：加计数 `q <= q + 1`，减计数 `q <= q - 1`；n 位计数器的模为 `2^n`。
- **环形计数器（ring counter）**：一个 `1` 在 n 个 DFF 中转圈，n 位只有 n 个状态，用作多相时钟或循环使能。
- **Johnson 计数器（Johnson counter，扭环）**：把移位寄存器末位**取反**后接回首位，n 位产生 `2n` 个状态，是"格雷码式"计数，常用于分频与序列产生。

计数器常带**使能（enable）** 与**预置（load）**，以便从任意值开始或暂停计数。

## 8. 时钟分频器 / Clock Divider

**时钟分频器（clock divider）** 用计数器把高频时钟变成低频时钟。最常见的做法是取计数器最高位：

- 用一个模 2 计数器（即一个 DFF 取反接回），输出频率减半（÷2）；
- 用模 N 计数器可得到 ÷N 分频。

工程提醒：分频得到的"门控时钟"若直接驱动后续触发器，会带来时钟偏斜与毛刺风险。现代设计更推荐用**时钟使能（clock enable）** 代替分频：让计数器只在使能脉冲时计数，保持全局单一时钟网络。这正是"同步设计原则"的一部分。

## 9. 同步设计原则 / Synchronous Design Discipline

要让电路可预测、可综合、可做时序分析，应遵循**同步设计原则**：

1. **单一全局时钟**：所有触发器由同一时钟（或同源时钟树）驱动，避免门控时钟与多时钟带来的偏斜问题。
2. **避免组合环（combinational loop）**：组合逻辑输出不能直接或间接反馈回自身输入，否则产生振荡或不确定值。
3. **避免无意锁存器（unintended latch）**：在 `always @(*)` 中若某些分支没有给输出赋值，综合工具会推断出锁存器。补救：给每个输出在分支前赋**默认值**。
4. **时序逻辑用非阻塞赋值 `<=`，组合逻辑用阻塞赋值 `=`**（详见第 2.5 章 Cummings 精读）。
5. **复位所有状态**：保证上电后电路处于已知状态，避免"未初始化"引发仿真 X 传播。

```verilog
// 反例：会产生无意锁存器（y 在 a==0 时未被赋值）
always @(*)
    if (a) y = b;   // 缺少 else -> 推断 latch

// 正例：赋默认值
always @(*)
begin
    y = 1'b0;       // 默认值
    if (a) y = b;
end
```

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 时序逻辑 | Sequential logic | 输出取决于输入与历史状态 |
| 锁存器 | Latch | 电平敏感的一位存储单元 |
| 触发器 | Flip-flop | 边沿触发的一位存储单元 |
| 双稳态 | Bistable | 具有两个稳定状态的电路 |
| 寄存器 | Register | 多位触发器阵列，存储一个数据 |
| 寄存器堆 | Register file | 少量高速存储单元阵列 |
| 移位寄存器 | Shift register | 逐位移动数据的寄存器链 |
| 计数器 | Counter | 每拍加/减一的时序电路 |
| 时钟分频器 | Clock divider | 由计数器产生低频时钟 |
| 无意锁存器 | Unintended latch | 组合逻辑分支不完整综合出的锁存器 |

## 实例 / Examples

下面给出一个 8 位加法计数器与一个 8 位通用移位寄存器，及其完整 testbench。

### counter.v —— 带使能的加法计数器

```verilog
// examples/02-digital-logic/sequential/counter.v
module up_counter #(parameter WIDTH = 8) (
    input  wire             clk, rst_n,
    input  wire             en,
    output reg  [WIDTH-1:0] q
);
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n)
            q <= {WIDTH{1'b0}};
        else if (en)
            q <= q + 1'b1;
    end
endmodule
```

### shift_reg.v —— 通用移位寄存器

```verilog
// examples/02-digital-logic/sequential/shift_reg.v
module shift_reg #(parameter WIDTH = 8) (
    input  wire             clk, rst_n,
    input  wire [1:0]       mode,      // 00 保持 01 左移 10 右移 11 装载
    input  wire [WIDTH-1:0] d,         // 并行装载数据
    input  wire             si_left,   // 左移时进入 LSB 的串行位
    input  wire             si_right,  // 右移时进入 MSB 的串行位
    output reg  [WIDTH-1:0] q
);
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n)
            q <= {WIDTH{1'b0}};
        else begin
            case (mode)
                2'b00: q <= q;                                  // 保持
                2'b01: q <= {q[WIDTH-2:0], si_left};            // 左移
                2'b10: q <= {si_right, q[WIDTH-1:1]};           // 右移
                2'b11: q <= d;                                  // 并行装载
                default: q <= q;
            endcase
        end
    end
endmodule
```

### tb_seq.v —— 完整 testbench

```verilog
// examples/02-digital-logic/sequential/tb_seq.v
`timescale 1ns/1ps
module tb_seq;
    reg        clk, rst_n, en;
    wire [7:0] cnt;
    reg  [1:0] mode;
    reg  [7:0] d;
    reg        si_left, si_right;
    wire [7:0] sr;

    up_counter #(.WIDTH(8)) u_cnt (.clk(clk), .rst_n(rst_n), .en(en), .q(cnt));
    shift_reg  #(.WIDTH(8)) u_sr  (.clk(clk), .rst_n(rst_n), .mode(mode), .d(d),
                                   .si_left(si_left), .si_right(si_right), .q(sr));

    initial clk = 0;
    always #5 clk = ~clk;              // 时钟周期 10 ns（100 MHz）

    initial begin
        $dumpfile("tb_seq.vcd");       // 导出波形，供 GTKWave 观察
        $dumpvars(0, tb_seq);

        rst_n = 0; en = 0; mode = 2'b11; d = 8'h00; si_left = 0; si_right = 0;
        #12 rst_n = 1;                 // 释放复位

        // --- 计数器测试：使能 10 个周期，cnt 应为 10 ---
        en = 1'b1;
        #100;                          // 10 个时钟周期
        if (cnt !== 8'd10) $display("FAIL counter: cnt=%0d", cnt);
        else               $display("PASS counter: cnt=%0d", cnt);

        // --- 移位寄存器测试：先装载 8'b1010_0101，再左移 4 次（LSB 进 1）---
        mode = 2'b11; d = 8'b1010_0101;
        #10;                           // 装载
        mode = 2'b01; si_left = 1'b1;  // 左移，串行入 1
        #40;                           // 4 个时钟周期 → 4 次左移
        // 期望：1010_0101 左移 4 次、每次 LSB 进 1 → 0101_1111 = 8'h5F
        if (sr !== 8'h5F) $display("FAIL shift: sr=%h", sr);
        else              $display("PASS shift: sr=%h", sr);

        $finish;
    end
endmodule
```

运行方式：

```bash
iverilog -o sim.vvp -s tb_seq tb_seq.v counter.v shift_reg.v && vvp sim.vvp
gtkwave tb_seq.vcd &   # 观察波形
```

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：*YASAC: Yet Another Simple Academic Computer and Teaching Methodology*
- 作者 / Authors：Kazunari Iwata 等
- 发表 / Venue & Year：IEEE，2024（数字设计教学法论文）

### 背景 / Background
数字设计教学长期面临一个矛盾：讲完门、触发器、计数器等"孤岛"知识后，学生仍不知道这些东西如何组成一台可运行的计算机。YASAC 提出一种"以一台极简学术计算机为主线"的教学法，让每个硬件模块（寄存器、计数器、存储器、控制）都服务于"造出这台机器"的目标。

### 核心方法 / Key Ideas
YASAC 的核心是**贯穿式项目**：一台仅含最小编码/数据通路的简单计算机作为贯穿全课程的教学载体。学生从寄存器与计数器等最小时序单元出发，逐层搭出 ALU、寄存器堆、程序计数器与控制状态机，每一步都在"为最终可运行的机器服务"，从而把分散的时序逻辑知识串联成有意义的整体。

### 结论 / Conclusions
以项目驱动的教学法显著提升了学生对"时序逻辑为什么这样设计"的理解——寄存器不再是一堆 DFF，而是"机器状态"；计数器不只是计数，而是"程序计数器"；控制信号不再是孤立的门，而是"指令的节拍"。简单机器足以承载这些关键概念，又不被真实 CPU 的复杂度淹没。

### 对学习的启示 / Takeaways
学时序逻辑时，不妨始终带着"这些单元最终要组成一台机器"的问题意识：寄存器 → 状态，计数器 → PC，移位寄存器 → 串行 I/O 与乘除法，时钟分频/使能 → 机器的节拍。这种"自上而下找意义、自下而上造模块"的螺旋，正是本工具全库的学习方法论。

## 练习 / Exercises

1. （基础）画出 SR 锁存器的真值表（含非法态），解释为何 `S=R=1` 释放后行为不确定。
2. （基础）说明 D 锁存器与 D 触发器的区别；为何同步设计几乎只用触发器而不用锁存器？
3. （进阶）写出 3 位 Johnson 计数器的状态转移序列（共 6 个状态），并画出其状态图。
4. （思考）用 Verilog 写一个模 60 计数器（分/秒计时器的核心），要求带使能与同步清零；说明它与"÷60 分频器"在同步设计下的实现差异。

## 参考资料 / References

1. Iwata, K. et al. "YASAC: Yet Another Simple Academic Computer and Teaching Methodology." *IEEE*, 2024.
2. *Digital Design and Computer Architecture* — David Money Harris & Sarah L. Harris, Morgan Kaufmann. （教材）
3. *Switching and Finite Automata Theory*, 3rd ed. — Zvi Kohavi & Niraj K. Jha, Cambridge University Press, 2010.
