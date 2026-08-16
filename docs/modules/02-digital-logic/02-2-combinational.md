---
module: "02"
module_title: "数字逻辑设计"
module_title_en: "Digital Logic Design"
chapter: "2.2"
title: "组合逻辑设计"
title_en: "Combinational Logic Design"
tags: [组合逻辑, 加法器, 多路选择器]
level: 入门
weight: 20
---

# 2.2 组合逻辑设计 / Combinational Logic Design

> 一句话中文导语：本章把布尔代数变成真正能"算"的电路——加法器、选择器与译码器。
> One-sentence English lead: This chapter turns Boolean algebra into circuits that compute—adders, multiplexers, and decoders.

## Abstract

Combinational logic produces outputs that depend only on the current inputs. This chapter introduces the standard building blocks used to construct such circuits: multiplexers (including their role as a universal logic element), decoders, encoders, priority encoders, and comparators. We then build the adder hierarchy in detail—half adder, full adder, ripple-carry adder with O(n) delay, and carry-lookahead adder whose generate/propagate signals give O(log n) delay—along with subtraction and signed-overflow detection. Barrel shifters and hierarchical design principles close the chapter, with a synthesizable Verilog example comparing ripple-carry and carry-lookahead adders.

## 1. 多路选择器 / Multiplexer (MUX)

**多路选择器（multiplexer, MUX）** 相当于一个受控开关：在 `k` 个选择信号控制下，从 `2^k` 路输入中选出一路输出。

- **2:1 MUX**：一个选择信号 `s`，输出 `Y = (¬s)·D0 + s·D1`。
- **4:1 MUX**：两个选择信号 `s1 s0`，输出 `Y = ¬s1·¬s0·D0 + ¬s1·s0·D1 + s1·¬s0·D2 + s1·s0·D3`。

MUX 之所以重要，还因为它是**通用逻辑元件**：任何 n 变量函数都能用一个 `2^n : 1` MUX 实现——把函数真值表的值接到数据端，把变量接到选择端即可。更常用的技巧是**香农展开（Shannon expansion）**，用更小的 MUX 实现：

```
F(A,B,C) = ¬A · F(0,B,C) + A · F(1,B,C)
```

即用一个 2:1 MUX（选择端为 A）配合两个对 B、C 的子函数，即可实现任意三变量函数；递归下去可用 `2^(n-1):1` 甚至更小的 MUX 实现 n 变量函数。FPGA 的查找表（LUT）本质就是小 MUX 组成的存储式真值表。

## 2. 译码器、编码器与优先编码器 / Decoders, Encoders & Priority Encoders

- **译码器（decoder）**：n 路输入、`2^n` 路输出，恰好一路输出有效（对应输入编码）。例如 2-to-4 译码器输出 `Y0=¬A·¬B, Y1=¬A·B, Y2=A·¬B, Y3=A·B`。常用于地址译码（选择寄存器/存储器单元）。
- **编码器（encoder）**：译码器的逆过程，`2^n` 路输入、n 路输出，输出"哪一路有效"的编号。**局限**：普通编码器假设恰好一路输入有效，否则输出无意义。
- **优先编码器（priority encoder）**：允许多路同时有效，按固定优先级（通常最高位优先）输出编号，并给出"是否有有效输入"的指示位。例如中断控制器用优先编码器决定"先响应哪个中断"。

三者常组合使用：CPU 把指令中的寄存器号送给译码器，选中寄存器堆中的某个寄存器（读写使能）；外设请求经优先编码器送给中断控制器。

## 3. 比较器 / Comparator

**比较器（comparator）** 判断两个 n 位数的相等与大小关系，输出三个信号：`EQ（相等）、GT（A>B）、LT（A<B）`。

- **相等比较**：`EQ = (A0 ⊙ B0) · (A1 ⊙ B1) · …`，即每一位同或（XNOR）后相与。
- **大小比较**：从最高位（MSB）开始，找到第一个不同的位，该位的大小决定整体大小：

```
GT = (An-1·¬Bn-1) + (An-1⊙Bn-1)·(An-2·¬Bn-2) + …
```

即最高位 `A=1,B=0` 则 A>B；若最高位相等，再看次高位，依此类推。在 Verilog 中直接用关系运算符 `a > b` 即可，综合工具会自动生成比较逻辑。

## 4. 加法器体系 / The Adder Hierarchy

加法器是算术电路的核心，从最简单的半加器到高速超前进位加法器构成一个体系。

### 4.1 半加器与全加器 / Half Adder & Full Adder

- **半加器（half adder, HA）**：两位相加，产生和 `S = A ⊕ B` 与进位 `Cout = A·B`。不处理低位进位。
- **全加器（full adder, FA）**：三位相加（A、B、进位入 Cin），产生和与进位出：

```
S    = A ⊕ B ⊕ Cin
Cout = A·B + A·Cin + B·Cin
```

### 4.2 行波进位加法器 RCA / Ripple-Carry Adder

把 n 个全加器串联，每级的 Cout 接到下一级的 Cin，即**行波进位加法器（ripple-carry adder, RCA）**。结构最简单、面积最小，但进位必须从最低位一级级"传播"到最高位。

**延迟分析**：每个全加器产生进位约需 2 级门延迟（设 `tcarry`），n 位加法最坏情况（如 `0111…1 + 0000…1` 进位贯穿全程）延迟为 `n × tcarry`，即 **O(n)**。RCA 适合位宽小或频率低的场合。

### 4.3 超前进位加法器 CLA / Carry-Lookahead Adder

**超前进位加法器（carry-lookahead adder, CLA）** 的思想是：不等待进位逐级传播，而是并行地"提前算出"每一位的进位。为此定义每位两个信号：

```
生成信号  Gi = Ai · Bi        // 该位自己产生进位
传播信号  Pi = Ai ⊕ Bi        // 该位能"传递"低位来的进位
```

于是 `Si = Pi ⊕ Ci`，且进位递推 `Ci+1 = Gi + Pi·Ci`。把递推逐层展开，就得到直接由 G、P 与初始进位 C0 表达的各级进位：

```
C1 = G0 + P0·C0
C2 = G1 + P1·G0 + P1·P0·C0
C3 = G2 + P2·G1 + P2·P1·G0 + P2·P1·P0·C0
C4 = G3 + P3·G2 + P3·P2·G1 + P3·P2·P1·G0 + P3·P2·P1·P0·C0
```

所有 Gi、Pi 由输入**并行**求出（1 级门延迟），所有进位由 Gi、Pi 用两级与—或求出（1 级门延迟，因而是常数级），求和再 1 级异或。所以一个 4 位 CLA 的延迟是常数 **O(1)**，与位宽无关。

但平铺 CLA 有个代价：`Ck` 的与项数量随 k 线性增长，门**扇入（fan-in）**会越来越大。实用做法是把 CLA 做成**分块层次结构**：每 4 位一个 CLA 块（内部平铺），块与块之间再用一个**超前进位生成器（carry-lookahead generator, CLG）**传递"块级生成/传播"信号。这样整体深度为 **O(log n)**。现代加法器（如 Kogge–Stone、Brent–Kung）进一步用树形结构把进位并行化到 O(log n) 深度。

## 5. 减法与溢出检测 / Subtraction & Overflow Detection

- **减法**：`A − B = A + (¬B) + 1`，即把减数按位取反再加 1（二进制补码），复用加法器即可。`¬B + 1` 称为 B 的**补码（two's complement）**。
- **有符号数溢出（overflow）**：当结果超出 n 位补码能表示的范围（`-2^(n-1) ~ 2^(n-1)-1`）时发生。检测规则：**两个同号数相加得到异号结果，即为溢出**，即

```
Overflow = (An-1 · Bn-1 · ¬Sn-1) + (¬An-1 · ¬Bn-1 · Sn-1)
```

也可用进位表达：`Overflow = Cn ⊕ Cn-1`（最高位进位与次高位进位不同则溢出）。注意溢出与进位（carry-out）是两个概念：无符号数看 carry-out，有符号数看 overflow。

## 6. 桶形移位器 / Barrel Shifter

**桶形移位器（barrel shifter）** 能在**一个周期内**完成任意位数的移位/循环移位，常用于 ALU 的移位指令。它由多级 MUX 级联实现：第 i 级由移位量 `shamt[i]` 决定是否移动 `2^i` 位。

例如 8 位桶形移位器分 3 级：`shamt[0]` 移动 0/1 位，`shamt[1]` 移动 0/2 位，`shamt[2]` 移动 0/4 位，各级串联即可实现 0~7 位的任意移位，延迟为 O(log n)。与之相对，简单的串行移位器要移几位就花几个周期，延迟 O(n)。

## 7. 层次化设计 / Hierarchical Design

真实芯片不可能在一个模块里写完。**层次化设计（hierarchical design）** 要求：把系统拆成可复用的子模块，定义清晰接口，再逐层**例化（instantiate）**。好处是：

1. **复用**：全加器被 RCA 与 CLA 共同例化；
2. **可读**：每个模块单一职责；
3. **可测**：可以单独验证每个子模块；
4. **可综合**：综合工具按层次映射，便于面积/时序优化。

Verilog 中通过 `module … endmodule` 定义、`模块名 #(参数) 实例名 (端口连接)` 例化，参数化（parameter）让同一模块适配不同位宽。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 组合逻辑 | Combinational logic | 输出仅由当前输入决定 |
| 多路选择器 | Multiplexer (MUX) | 从多路输入中选一路输出 |
| 译码器 | Decoder | 把编码转成独热有效输出 |
| 优先编码器 | Priority encoder | 按优先级输出有效输入编号 |
| 比较器 | Comparator | 判断两个数的相等与大小 |
| 全加器 | Full adder | 含低位进位的一位加法器 |
| 行波进位加法器 | Ripple-carry adder (RCA) | 进位逐级传播，延迟 O(n) |
| 超前进位加法器 | Carry-lookahead adder (CLA) | 并行预计算进位，延迟 O(log n) |
| 生成/传播信号 | Generate / Propagate (G/P) | CLA 中描述进位行为的信号 |
| 溢出 | Overflow | 有符号数结果超出表示范围 |

## 实例 / Examples

下面的实例用参数化 RCA 与 4 位 CLA 对比，并用两个级联的 4 位 CLA 拼出 8 位加法器（演示层次化设计）。

### rca.v —— 参数化行波进位加法器

```verilog
// examples/02-digital-logic/adder/rca.v
module full_adder (
    input  wire a, b, cin,
    output wire sum, cout
);
    assign sum  = a ^ b ^ cin;
    assign cout = (a & b) | (a & cin) | (b & cin);
endmodule

module rca #(parameter WIDTH = 8) (
    input  wire [WIDTH-1:0] a, b,
    input  wire             cin,
    output wire [WIDTH-1:0] sum,
    output wire             cout
);
    wire [WIDTH:0] carry;
    assign carry[0] = cin;

    genvar i;
    generate
        for (i = 0; i < WIDTH; i = i + 1) begin : fa_chain
            full_adder fa (
                .a    (a[i]),
                .b    (b[i]),
                .cin  (carry[i]),
                .sum  (sum[i]),
                .cout (carry[i+1])
            );
        end
    endgenerate

    assign cout = carry[WIDTH];
endmodule
```

### cla.v —— 4 位超前进位加法器 + 级联的 8 位 CLA

```verilog
// examples/02-digital-logic/adder/cla.v
module cla (           // 4-bit carry-lookahead adder
    input  wire [3:0] a, b,
    input  wire       cin,
    output wire [3:0] sum,
    output wire       cout
);
    wire [3:0] g, p;      // generate / propagate
    wire [4:1] c;         // internal carries

    assign g = a & b;
    assign p = a ^ b;

    // carry-lookahead equations (flat, 2-level AND-OR)
    assign c[1] = g[0] | (p[0] & cin);
    assign c[2] = g[1] | (p[1] & g[0]) | (p[1] & p[0] & cin);
    assign c[3] = g[2] | (p[2] & g[1]) | (p[2] & p[1] & g[0])
                | (p[2] & p[1] & p[0] & cin);
    assign cout = g[3] | (p[3] & g[2]) | (p[3] & p[2] & g[1])
                | (p[3] & p[2] & p[1] & g[0])
                | (p[3] & p[2] & p[1] & p[0] & cin);

    assign sum = p ^ {c[3], c[2], c[1], cin};
endmodule

// 8-bit CLA built by cascading two 4-bit CLA blocks (hierarchical design)
module cla8 (
    input  wire [7:0] a, b,
    input  wire       cin,
    output wire [7:0] sum,
    output wire       cout
);
    wire carry_mid;
    cla lo (.a(a[3:0]), .b(b[3:0]), .cin(cin),       .sum(sum[3:0]), .cout(carry_mid));
    cla hi (.a(a[7:4]), .b(b[7:4]), .cin(carry_mid), .sum(sum[7:4]), .cout(cout));
endmodule
```

### tb_adder.v —— 完整 testbench

```verilog
// examples/02-digital-logic/adder/tb_adder.v
`timescale 1ns/1ps
module tb_adder;
    reg  [7:0] a, b;
    reg        cin;
    wire [7:0] sum_r, sum_c;
    wire       cout_r, cout_c;
    reg  [8:0] expected;
    integer    i, errors;

    rca  #(.WIDTH(8)) u_rca (.a(a), .b(b), .cin(cin), .sum(sum_r), .cout(cout_r));
    cla8              u_cla (.a(a), .b(b), .cin(cin), .sum(sum_c), .cout(cout_c));

    initial begin
        errors = 0;
        for (i = 0; i < 256; i = i + 1) begin
            a   = i[7:0];
            b   = (i * 3 + 11) & 8'hFF;   // pseudo-random-ish pattern
            cin = i[0];
            #1;
            expected = a + b + cin;        // golden reference (9 bits)
            if ({cout_r, sum_r} !== expected || {cout_c, sum_c} !== expected) begin
                errors = errors + 1;
                $display("MISMATCH a=%h b=%h cin=%b rca=%h cla=%h exp=%h",
                         a, b, cin, {cout_r, sum_r}, {cout_c, sum_c}, expected);
            end
            #9;
        end
        if (errors == 0) $display("PASS: RCA and CLA agree on all 256 cases");
        else             $display("FAIL: %0d mismatches", errors);
        $finish;
    end
endmodule
```

运行方式：`iverilog -o sim.vvp -s tb_adder tb_adder.v rca.v cla.v && vvp sim.vvp`

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：*Digital Design and Computer Architecture*（第 5 章，数字构建块与算术电路）
- 作者 / Authors：David Money Harris & Sarah L. Harris
- 发表 / Venue & Year：Morgan Kaufmann（ARM 版，2022；RISC-V 版，2022）（**教材精读**，替代论文）

### 背景 / Background
Harris & Harris 是"数字设计"与"计算机体系结构"之间的一座桥梁式教材：它既讲门级组合逻辑，也讲处理器、存储与汇编。其"数字构建块"一章把加法器、译码器、MUX、移位器作为统一主题讲授，正是本章内容的直接来源与延伸。

### 核心方法 / Key Ideas
教材强调"先功能、后延迟"的两步法：先用真值表与布尔代数得到功能正确的电路，再用**关键路径（critical path）** 概念分析延迟，引出 RCA 到 CLA 的进化——用 G/P 信号把进位从 O(n) 降到 O(log n)。同时反复用**参数化与层次化**组织模块，把"复用"落实到代码层面。

### 结论 / Conclusions
加法器是理解"面积—速度权衡"的最小但完整的范例：RCA 面积最小但延迟线性增长，CLA 以更多逻辑换取对数级延迟，分层 CLA 在实际位宽下取得平衡。这一权衡模式贯穿整个数字系统设计。

### 对学习的启示 / Takeaways
学加法器不只是背公式，而是掌握一套方法论：给出功能 → 写出布尔式 → 分析延迟 → 用并行化/层次化优化 → 用参数化 HDL 落地。这套流程可平移到乘法器、移位器乃至整个 CPU 的设计。

## 练习 / Exercises

1. （基础）写出 4:1 MUX 的布尔表达式与真值表，并用 3 个 2:1 MUX 画出其结构。
2. （基础）用 2:1 MUX（香农展开）实现异或 `F = A ⊕ B`，画出电路。
3. （进阶）推导 4 位 CLA 的 `C3` 表达式，说明它与 `C1` 相比扇入如何增长；若位宽为 32，说明为何必须分块。
4. （思考）设计一个既做加法又做减法的 n 位加法/减法器：输入 `sub` 为 1 时计算 `A − B`，并同时输出有符号溢出标志 `overflow`。写出其进位入与溢出逻辑。

## 参考资料 / References

1. *Digital Design and Computer Architecture* — David Money Harris & Sarah L. Harris, Morgan Kaufmann. （教材）
2. *Switching and Finite Automata Theory*, 3rd ed. — Zvi Kohavi & Niraj K. Jha, Cambridge University Press, 2010.
3. Carry-lookahead adder — Weinberger & Smith, "A Logic for High-Speed Addition," *National Bureau of Standards Circular*, 1958.
