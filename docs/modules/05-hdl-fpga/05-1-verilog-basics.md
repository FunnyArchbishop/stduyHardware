---
module: "05"
module_title: "HDL 与数字系统工程"
module_title_en: "HDL & Digital Systems Engineering"
chapter: "5.1"
title: "Verilog 语言基础"
title_en: "Verilog Language Basics"
tags: [Verilog, 模块, 赋值, 运算符]
level: 入门
weight: 10
---

# 5.1 Verilog 语言基础 / Verilog Language Basics

> 一句话中文导语：用"描述硬件结构"而不是"写程序"的视角，建立 Verilog 的模块、信号、赋值与例化四大基石。
> One-sentence English lead: Learn Verilog by describing hardware structure rather than writing software, and build its four pillars of modules, signals, assignments, and instantiation.

## Abstract

This chapter introduces Verilog as a hardware description language (HDL) whose job is to describe circuit structure, not to specify a sequence of software instructions. It covers the module-port model, the four-value logic system (0/1/x/z), the wire and reg data types, and the full operator set. We then contrast continuous assignments with procedural blocks, and blocking with nonblocking assignments — the single most important distinction for writing correct, synthesizable code. The chapter closes with parameterization and module instantiation, and runs a complete full-adder testbench under Icarus Verilog.

## 1. HDL 是什么：描述硬件而非"程序" / What an HDL Is

**硬件描述语言**（Hardware Description Language, HDL）是描述数字电路的语言。它与 C、Python 这类软件语言最本质的区别在于：**软件代码描述"按顺序执行的指令"，HDL 代码描述"并发存在的电路结构"**。

当你写 C 语言时，语句一条接一条执行；当你写 Verilog 时，你写下的是一堆"元件"和它们之间的连线，这些元件在通电后**同时**工作。因此，一份 Verilog 代码有两种截然不同的"读法"：

- **仿真语义**（simulation semantics）：代码由仿真器解释执行，用于验证功能。此时语句的执行顺序、时间延迟、`x/z` 值都有意义。
- **综合语义**（synthesis semantics）：代码由综合器（synthesizer）转成门级网表（netlist），只保留"能被映射成实际门电路"的部分。

这是理解 HDL 的第一把钥匙：**同一份代码，仿真器把它当"过程"，综合器把它当"结构"**。初学阶段最常见的错误，就是带着软件直觉写 HDL——比如以为 `for` 循环会"循环执行很多次"，其实综合后它只是被"展开"成一堆重复电路。记住一句话：**你在画电路图，只不过用的是文字**。

## 2. Verilog 标准沿革 / Verilog Standard History

Verilog 诞生于 1984 年前后，最早是 Gateway Design Automation 公司的仿真器配套语言，1990 年进入公共领域，此后由 IEEE 标准化，经历了三次主要修订：

| 版本 | 年份 | 主要变化 |
| --- | --- | --- |
| Verilog-1995 | IEEE 1364-1995 | 首个正式标准，奠定模块/端口/四值逻辑基础 |
| Verilog-2001 | IEEE 1364-2001 | 新增 `generate`、有符号数、`@*` 通配敏感表、多维数组等 |
| Verilog-2005 | IEEE 1364-2005 | 较小修订，澄清细节 |

2005 年之后，Verilog 与 SystemVerilog 走向统一：SystemVerilog 是 Verilog 的**超集**，由 IEEE 1800 标准管辖（见 5.3 节）。本教程以 Verilog-2001 为主体，这既是主流综合工具的支持基线，也是学习 SystemVerilog 的必经台阶。开源的 **Icarus Verilog**（命令 `iverilog`）支持 Verilog-2001 及部分 SystemVerilog 特性，足以支撑本模块的全部实例。

## 3. 模块与端口 / Modules & Ports

Verilog 的最小设计单元是**模块**（module），它对应电路图上的一个"方框"，通过**端口**（port）与外界相连。端口有三种方向：

- `input`：输入端口，只能被模块内部读取；
- `output`：输出端口，由模块内部驱动；
- `inout`：双向端口，常用于三态总线（初学阶段少用）。

端口还可以带**位宽**（width），表示一根或多根信号线，写成 `[msb:lsb]`：

```verilog
module adder (
    input  wire [3:0] a,     // 4 位输入 a[3:0]
    input  wire [3:0] b,     // 4 位输入 b[3:0]
    input  wire       cin,   // 1 位进位输入
    output wire [3:0] sum,   // 4 位和
    output wire       cout   // 1 位进位输出
);
    assign {cout, sum} = a + b + cin;   // 拼接后整体赋值
endmodule
```

要点：`{cout, sum}` 是**拼接**（concatenation）运算，把 `cout`（高位）与 `sum`（低位）合成一个 5 位信号，正好容纳 `a+b+cin` 的 5 位结果。模块是"可例化"的——一个大模块可以像搭积木一样例化若干小模块，用连线把它们接起来（见第 8 节）。

## 4. 数据类型与四值逻辑 / Data Types & Four-Value Logic

Verilog 的两大网络/变量类型：

- **wire**：连线型（net），表示物理连线，由 `assign` 或模块端口驱动，本身不存值。未驱动时为 `z`。
- **reg**：变量型（variable），在 `always`/`initial` 过程块中被赋值，用于存储结果。注意 **reg 不是"寄存器"的意思**——它只是"能在过程块里赋值"的变量，综合后可能变成组合逻辑或触发器，取决于用法。

Verilog 的每个 bit 可以取四种值，称为**四值逻辑**（four-value logic）：

| 值 | 含义 | 用途 |
| --- | --- | --- |
| `0` | 逻辑 0 | 正常 |
| `1` | 逻辑 1 | 正常 |
| `x` | 未知（unknown） | 未初始化、冲突 |
| `z` | 高阻（high-impedance） | 三态、断开的连线 |

`x` 和 `z` 是**建模值**：`z` 用于三态缓冲器（多个驱动器共享一根总线），`x` 用于表示"仿真器也不知道是多少"（例如未赋初值的寄存器）。仿真器对 `x`/`z` 有精确的传播规则，但综合器通常只把 `z` 综合成三态门、把 `x` 视为"无关项"（don't-care）或直接报错。初学阶段，最重要的是记住：**`x` 和 `z` 是仿真与建模工具，真实芯片里只有 0 和 1 两种电压**。

## 5. 运算符 / Operators

Verilog 运算符按功能分组如下（`<=` 与 `<` 系列的双重含义见第 7 节）：

| 类别 | 运算符 | 说明 |
| --- | --- | --- |
| 算术 | `+ - * / %` | 加、减、乘、除、取模（除法/取模综合成本高，慎用） |
| 关系 | `> < >= <= == !=` | 大小与相等比较，结果为 1 位 |
| 逻辑 | `&& \|\| !` | 逻辑与/或/非，操作数整体非零即真 |
| 位运算 | `& \| ^ ~` | 按位与/或/异或/取反 |
| 移位 | `<< >> <<< >>>` | 逻辑/算术移位（`>>>` 算术右移需操作数有符号） |
| 拼接/复制 | `{ }  {{ }}` | `{a,b}` 拼接；`{3{1'b0}}` 复制 3 个 0 |
| 条件 | `?:` | 三目运算符，`cond ? a : b` |
| 归约 | `& \| ^ ~& ~\| ~^` | 单目归约，把向量各位"折成"1 位 |

注意区分**逻辑与 `&&`**（把操作数当作整体真假）和**位与 `&`**（逐位相与）。例如 `4'b1010 && 4'b0101` 结果为 `1`（都非零），而 `4'b1010 & 4'b0101` 结果为 `4'b0000`。**归约运算**（reduction）如 `&a` 是把 `a` 的所有位相与得到 1 位，常用于判断向量是否全 1。

## 6. 连续赋值 assign / Continuous Assignment

**连续赋值**（continuous assignment）用 `assign` 关键字，它描述一条"永远在线"的连线关系：只要右侧表达式里的信号变化，左侧就立刻跟着变。这正是**组合逻辑**（combinational logic，输出仅由当前输入决定）的建模方式：

```verilog
assign y = (sel) ? a : b;          // 二选一多路器
assign eq = (a == b);              // 比较器
assign sum = a ^ b ^ cin;          // 异或门
```

`assign` 只能驱动 `wire`，不能驱动 `reg`。它对应的硬件是"线连着一堆门"，没有时钟概念。凡是"输入一变、输出立刻变"的组合逻辑，优先用 `assign` 或组合 `always` 块（见 7、5.2 节）表达。

## 7. 过程块 always 与阻塞/非阻塞赋值 / always Blocks & Blocking vs Nonblocking

**过程块**（procedural block）`always` 里的语句在满足**敏感列表**（sensitivity list）条件时执行。敏感列表写 `@(*)`（Verilog-2001 的 `@*`）表示"任何读到的信号变化都触发"，用于组合逻辑；写 `@(posedge clk)` 表示"时钟上升沿触发"，用于时序逻辑。

**时序逻辑**（sequential logic，输出取决于输入与历史状态）建模的典型写法：

```verilog
always @(posedge clk) begin
    q <= d;          // 非阻塞赋值：q 在时钟沿"采样"d
end
```

过程块里有两种赋值，理解它们的区别是 Verilog 的核心：

- **阻塞赋值 `=`**：像软件一样，**顺序执行**——执行完这条，下一条才看到它的结果。适合**组合逻辑**，让中间值及时传递。
- **非阻塞赋值 `<=`**：**并行更新**——右侧表达式在语句到达时立即取值，但左侧要等当前时间步**所有语句执行完**才统一更新。适合**时序逻辑**，模拟"多个触发器在同一时钟沿同时采样"。

用交换两个寄存器的例子一眼看懂差别：

```verilog
// 非阻塞：真交换。a 取旧 b，b 取旧 a
always @(posedge clk) begin
    a <= b;
    b <= a;
end

// 阻塞：无交换！a 先变成 b，随后 b = a 拿到的是"新的 a"（即旧 b）
always @(posedge clk) begin
    a = b;
    b = a;
end
```

**经验法则**：组合逻辑用 `=`，时序逻辑用 `<=`，**同一个 `always` 块里绝不要混用**。混用会带来仿真与综合不一致、竞争冒险（race condition）等致命问题，这正是 5.2 节精读论文 Cummings 2000 的主题。

## 8. 参数与模块例化 / Parameters & Instantiation

**参数**（parameter）让模块可配置，例如数据位宽：

```verilog
module adder_n #(parameter WIDTH = 8) (
    input  wire [WIDTH-1:0] a, b,
    input  wire             cin,
    output wire [WIDTH-1:0] sum,
    output wire             cout
);
    assign {cout, sum} = a + b + cin;
endmodule
```

使用它时要**例化**（instantiate），连接端口有两种方式：

```verilog
// 位置关联：按端口声明顺序一一对应，顺序错了就接错
adder_n #(8) u1 (a, b, cin, sum, cout);

// 命名关联：显式写端口名，顺序无关，更不易出错（推荐）
adder_n #(.WIDTH(8)) u2 (
    .a(a), .b(b), .cin(cin), .sum(sum), .cout(cout)
);
```

参数传递也有位置（`#(8)`）与命名（`#(.WIDTH(8))`）两种。工程上强烈推荐命名关联——端口一多，位置关联极易接错且难排查。例化与参数化是"复用"的基础：一个写好验证的模块，可以在顶层像搭积木一样被反复例化（5.2 节的 `generate` 会进一步自动化这一点）。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 硬件描述语言 | Hardware Description Language (HDL) | 描述数字电路的编程语言 |
| 综合 | Synthesis | 把 RTL 转成门级网表 |
| 组合逻辑 | Combinational logic | 输出仅由当前输入决定 |
| 时序逻辑 | Sequential logic | 输出取决于输入与历史状态 |
| 触发器 | Flip-flop | 边沿触发的一位存储单元 |
| 阻塞赋值 | Blocking assignment (`=`) | 顺序执行，用于组合逻辑建模 |
| 非阻塞赋值 | Nonblocking assignment (`<=`) | 并行更新，用于时序逻辑建模 |
| 测试平台 | Testbench | 验证设计的激励与检查代码 |

## 实例 / Examples

下面三个小模块放入同一个文件 `design.v`，配合 `tb.v` 一起仿真。全加器（full adder）、4 选 1 多路器（mux）、带使能触发器（flip-flop with enable）分别示范了 `assign`、组合 `always`、时序 `always` 三种建模风格。

```verilog
// examples/05-hdl-fpga/verilog/design.v
// 全加器：纯组合逻辑，用连续赋值
module full_adder (
    input  wire a, b, cin,
    output wire sum, cout
);
    assign sum  = a ^ b ^ cin;
    assign cout = (a & b) | (a & cin) | (b & cin);
endmodule

// 4 选 1 多路器：组合逻辑，用 always @(*) + case
module mux4_1 (
    input  wire [1:0] sel,
    input  wire [3:0] d,
    output reg        y
);
    always @(*) begin
        case (sel)
            2'b00: y = d[0];
            2'b01: y = d[1];
            2'b10: y = d[2];
            2'b11: y = d[3];
            default: y = 1'b0;   // 完整覆盖，避免锁存器（见 5.2）
        endcase
    end
endmodule

// 带使能、异步复位（低有效）的 D 触发器：时序逻辑
module dff_en (
    input  wire clk, rst_n, en, d,
    output reg  q
);
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n)
            q <= 1'b0;      // 异步复位
        else if (en)
            q <= d;         // 使能时采样
    end
endmodule
```

```verilog
// examples/05-hdl-fpga/verilog/tb.v
`timescale 1ns/1ps
module tb;
    reg       a, b, cin;
    wire      sum, cout;
    reg [1:0] sel;
    reg [3:0] d;
    wire      mux_y;
    reg       clk, rst_n, en, d_in;
    wire      q;

    full_adder u_adder (.a(a), .b(b), .cin(cin), .sum(sum), .cout(cout));
    mux4_1     u_mux   (.sel(sel), .d(d), .y(mux_y));
    dff_en     u_dff   (.clk(clk), .rst_n(rst_n), .en(en), .d(d_in), .q(q));

    initial clk = 0;
    always #5 clk = ~clk;         // 周期 10ns 的时钟

    integer ia, ib, ic, errors;
    reg [1:0] expected;
    initial begin
        $dumpfile("sim.vcd");
        $dumpvars(0, tb);
        errors = 0;

        // 1) 穷举测试全加器（8 种输入）
        for (ia = 0; ia < 2; ia = ia + 1)
            for (ib = 0; ib < 2; ib = ib + 1)
                for (ic = 0; ic < 2; ic = ic + 1) begin
                    a = ia; b = ib; cin = ic;
                    #10;
                    expected = a + b + cin;        // 2 位和 {cout,sum}
                    if ({cout, sum} !== expected) begin
                        $display("ERROR: %b+%b+%b => %b, got %b%b",
                                 a, b, cin, expected, cout, sum);
                        errors = errors + 1;
                    end
                end

        // 2) 测试 4 选 1 多路器（d = 1010，验证各通道）
        d = 4'b1010;
        sel = 2'b00; #10; if (mux_y !== 1'b0) errors = errors + 1;
        sel = 2'b01; #10; if (mux_y !== 1'b1) errors = errors + 1;
        sel = 2'b10; #10; if (mux_y !== 1'b0) errors = errors + 1;
        sel = 2'b11; #10; if (mux_y !== 1'b1) errors = errors + 1;

        // 3) 测试带使能触发器
        rst_n = 0; @(posedge clk); #1;         // 异步复位
        if (q !== 1'b0) errors = errors + 1;
        rst_n = 1; en = 1; d_in = 1;
        @(posedge clk); #1;                    // en=1 采样 1
        if (q !== 1'b1) errors = errors + 1;
        en = 0; d_in = 0;
        @(posedge clk); #1;                    // en=0 保持 1
        if (q !== 1'b1) errors = errors + 1;
        en = 1;
        @(posedge clk); #1;                    // en=1 采样 0
        if (q !== 1'b0) errors = errors + 1;

        if (errors == 0)
            $display("PASS: all tests passed");
        else
            $display("FAIL: %0d errors", errors);
        $finish;
    end
endmodule
```

运行方式：`iverilog -o sim.vvp -s tb tb.v design.v && vvp sim.vvp`

预期输出 `PASS: all tests passed`。可用 GTKWave 打开 `sim.vcd` 波形，观察非阻塞赋值在时钟沿"统一更新"的效果。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Verilog HDL: A Guide to Digital Design and Synthesis, 2nd ed.（第 1~4 章）
- 作者 / Authors：Samir Palnitkar
- 发表 / Venue & Year：Prentice Hall / SunSoft Press, 2003（教材精读）

### 背景 / Background
Verilog 语法庞杂，且"能仿真"与"能综合"之间横着一条鸿沟。Palnitkar 的这本教材是公认的 Verilog 入门经典，其前 4 章系统搭建了从"分层建模概念"到"模块与端口""门级/数据流建模"再到"行为建模"的阶梯，正是初学者从零建立 HDL 心智模型的最短路径。

### 核心方法 / Key Ideas
第 1~2 章讲设计方法论与模块：自顶向下（top-down）分层、模块端口与例化、四值逻辑。第 3 章讲门级与数据流建模：`assign` 连续赋值、运算符、延迟。第 4 章讲行为建模：`initial`/`always`、过程赋值、条件与循环、时序控制（`#` 与 `@`）。贯穿始终的是"结构 vs 行为"两种描述风格，以及"同一功能多种写法"的等价性意识。

### 结论 / Conclusions
教材的核心结论可以概括为一句：Verilog 的威力在于**在多个抽象层次上混合描述同一设计**——顶层用结构例化、数据通路用 `assign`、控制与寄存器用 `always`。掌握端口、赋值语义与四值逻辑这三大基础，是写出正确可综合代码的前提。

### 对学习的启示 / Takeaways
第一，把 `reg` 与"寄存器"解耦，把 `always` 与"顺序执行"解耦——它们都只是语法载体。第二，尽早建立"仿真语义"与"综合语义"的双视角，养成写一句就想想"这对应什么门/触发器"的习惯。第三，教材的例程适合逐一手敲并在 `iverilog` 中仿真，比单纯阅读有效得多。

## 练习 / Exercises

1. （基础）写出一个 `8` 位输入、`8` 位输出、`1` 位使能的三态门模块：使能为 `1` 时输出输入，为 `0` 时输出高阻 `8'bz`。说明为什么综合后它对应三态缓冲器。
2. （进阶）用 `parameter WIDTH` 写一个参数化的 `N` 位大小比较器（输出 `a>b`、`a==b`、`a<b` 三个信号），并分别用位置关联和命名关联例化一个 `16` 位实例。运行 5.1 实例的 `iverilog` 命令，观察测试结果。
3. （进阶）用两个 `dff_en` 级联组成一个 2 级移位寄存器，验证：非阻塞赋值下数据逐拍后移；若把两个触发器的赋值都改成阻塞 `=`，仿真结果会变成什么？为什么？
4. （思考）四值逻辑中的 `x` 为什么在真实硅片上"不存在"？综合器通常如何处理 `x`？结合"仿真用于验证、综合用于制造"的双视角谈谈你的理解。

## 参考资料 / References

1. Palnitkar, S. *Verilog HDL: A Guide to Digital Design and Synthesis, 2nd ed.* Prentice Hall. （教材，论文精读章节 1~4）
2. IEEE Std 1364-2005, *IEEE Standard for Verilog Hardware Description Language*. （语言标准）
3. Cummings, C. E. "Nonblocking Assignments in Verilog Synthesis, Coding Styles That Kill!" *SNUG*, 2000. （阻塞/非阻塞语义的必读工程文章，5.2 精读）
4. Icarus Verilog 项目文档：https://github.com/steveicarus/iverilog （开源仿真器）
