---
module: "05"
module_title: "HDL 与数字系统工程"
module_title_en: "HDL & Digital Systems Engineering"
chapter: "5.3"
title: "SystemVerilog 要点"
title_en: "SystemVerilog Essentials"
tags: [SystemVerilog, interface, SVA, 断言]
level: 基础
weight: 30
---

# 5.3 SystemVerilog 要点 / SystemVerilog Essentials

> 一句话中文导语：用 SystemVerilog 把"设计"与"验证"合二为一，靠 logic、interface、SVA 断言与覆盖率把 RTL 写得更严谨、验得更充分。
> One-sentence English lead: SystemVerilog unifies design and verification in one language, using logic, interfaces, SVA assertions, and coverage to write tighter RTL and verify it more thoroughly.

## Abstract

This chapter introduces SystemVerilog (SV) as a superset of Verilog that serves both design and verification. It covers the logic type, the strengthened always_comb/always_ff/always_latch constructs, and aggregate types such as enum, struct, union, packed and unpacked arrays, queues, and dynamic arrays. We then study interfaces with modports, packages and imports, and the fundamentals of SVA — immediate versus concurrent assertions, sequences and properties. A complete synchronous FIFO with an interface, two concurrent assertions, a testbench, and a covergroup ties the design and verification sides together.

## 1. SystemVerilog：设计 + 验证的双语言 / A Dual Design & Verification Language

**SystemVerilog** 是 Verilog 的**超集**（superset），由 IEEE 1800 标准管辖（现行版 IEEE 1800-2017）。Verilog 主要用于**描述设计**（RTL），SystemVerilog 同时为**验证**（verification）提供面向对象、约束随机、断言、覆盖率等特性，工业界验证方法学 **UVM**（Universal Verification Methodology）就建立其上。

它的价值是"一份代码、两种能力"：用设计特性（`logic`、`always_ff`、`enum`、`interface`）写更严谨的 RTL，再用验证特性（SVA 断言、covergroup）把验证写进代码本身。完整语法以 IEEE 1800-2017 规范为准。

## 2. logic 类型：取代 reg/wire 的动机 / The logic Type

传统 Verilog 里 `wire` 用于连线、`reg` 用于过程赋值，"何时用哪个"常令初学者困惑（`reg` 也并非寄存器）。SystemVerilog 引入四值类型 **`logic`**，它是 `reg` 的推广：既能被 `assign` 连续赋值，也能在过程块里赋值，综合器根据用法自动推断连线或存储。从此**一律声明 `logic`**，只在多驱动/三态时才退回 `wire`。

```systemverilog
logic clk, rst_n;              // 1 位信号
logic [7:0] data;              // 8 位信号
logic [7:0] mem [0:255];       // 非打包数组（见第 5 节）
assign data = enable ? value : '0;      // logic 可用于连续赋值
always_ff @(posedge clk) data <= next;  // 也可用于过程赋值
```

SV 还提供二值类型（`bit`、`int`、`byte` 等），只有 `0/1`、无 `x/z`，仿真更快，**主要用于验证**；RTL 设计仍用四值 `logic`。

## 3. 强化的过程块：always_comb / always_ff / always_latch / Strengthened Procedural Blocks

Verilog 的 `always` 太灵活，写错敏感表不会报错，只会造成仿真与综合不一致。SystemVerilog 拆成三个语义明确的关键字：

| 关键字 | 用途 | 工具强制检查 |
| --- | --- | --- |
| `always_comb` | 组合逻辑 | 敏感表自动完整，禁止时序控制 |
| `always_ff` | 触发器时序逻辑 | 必须含时钟沿 |
| `always_latch` | 刻意建模锁存器 | 声明"这里就是锁存器" |

```systemverilog
always_comb begin                    // 组合：自动推断敏感表
    y = 1'b0;
    if (sel) y = a;
end
always_ff @(posedge clk or negedge rst_n) begin   // 时序：边沿触发
    if (!rst_n) q <= '0;
    else        q <= d;
end
```

好处是**把意图写进语法**：想写组合却误写成 `always_ff`（或缺沿），工具直接报错，而不是悄悄生成错误电路。

## 4. 聚合类型：enum / struct / union / Aggregate Types

SystemVerilog 用**枚举**（enum）、**结构体**（struct）、**联合体**（union）把相关位打包成有名字的类型：

```systemverilog
typedef enum logic [1:0] {IDLE, BUSY, DONE} state_t;  // 状态命名，告别魔法数字
state_t cur_state, next_state;
typedef struct packed { logic [7:0] opcode; logic [3:0] src, dst; } instr_t;
typedef union packed { logic [31:0] word;
                       struct packed { logic [15:0] lo, hi; } halves; } word_u;
```

`packed` 表示按位紧凑打包（可整体当向量用），不写则成员各自对齐。`enum` 尤其适合 FSM 状态编码——它把 5.2 节的 `localparam` 升级为类型安全的状态类型，工具还能检查非法状态转换。

## 5. 数组、队列与动态数组 / Arrays, Queues & Dynamic Arrays

SystemVerilog 区分"打包"与"非打包"数组，并补齐了验证所需的数据结构：

```systemverilog
logic [3:0][7:0] word_bytes;   // 打包数组：整体是 32 位向量
logic [7:0] mem [0:255];       // 非打包数组：256 个 8 位元素（存储体常用）
int q [$];                     // 队列：长度可变
q.push_back(42);               // 尾部压入
int darr [];                   // 动态数组：需 new[] 分配
darr = new[8];
```

经验法则：**RTL 用打包/非打包数组**（寄存器堆、存储器）；**验证用队列、动态数组与关联数组**（如 `int score[string];`），它们让激励生成与结果记录更灵活。

## 6. interface：信号分组与 modport / Interfaces & Modports

Verilog 连接模块要写几十根独立端口，极易漏接。SystemVerilog 的 **interface** 把一组信号打包成"总线"，一次声明、处处复用；`modport` 还能限制使用方只能访问某方向的信号：

```systemverilog
interface fifo_if #(parameter int DATA_W = 8) (input logic clk, input logic rst_n);
    logic             wr_en, rd_en;
    logic [DATA_W-1:0] wr_data;
    logic [DATA_W-1:0] rd_data;
    logic             full, empty;
    modport producer (output wr_en, wr_data, input full);
    modport consumer (output rd_en, input rd_data, empty);
endinterface
```

模块端口从"十几根线"缩成"一个接口"，`modport` 把接口协议的错误（如生产者误读）在编译期拦下，这是大型 SoC 总线（如 AXI）的标准做法。

## 7. package 与 import / Packages & Imports

**package** 是 SystemVerilog 的命名空间，集中存放类型、参数与函数供多模块共享，避免重复定义与命名冲突：

```systemverilog
package fifo_pkg;
    typedef enum logic [1:0] {LV_EMPTY, LV_LOW, LV_HIGH, LV_FULL} fill_level_t;
endpackage
```

使用时用 `import fifo_pkg::*;` 通配导入，或 `fifo_pkg::fill_level_t` 显式限定。package 是**可复用设计库**的基石：把常用类型与函数放进 package，全项目统一 `import`。

## 8. SVA 断言入门 / SVA Assertions

**断言**（assertion, SVA）描述"必须成立的时序性质"，让 bug 在仿真当场暴露。分两类：

**立即断言**（immediate）：在过程块内、执行到该句时求值一次：

```systemverilog
always_comb begin
    a_width_ok: assert (DATA_W >= 1) else $error("DATA_W must be >= 1");
end
```

**并发断言**（concurrent）：脱离过程块，每个时钟沿持续检查，由 `sequence`（时序序列）与 `property`（性质）组成：

```systemverilog
sequence s_req_ack;                 // 序列：req 上升沿后 1~3 拍内 ack 为高
    $rose(req) ##[1:3] ack;
endsequence
property p_req_ack;                 // 性质：绑定时钟；复位期间关闭检查
    @(posedge clk) disable iff (!rst_n) s_req_ack;
endproperty
a_req_ack: assert property (p_req_ack);   // "请求后 3 拍内应答"
```

`$rose(req)` 表示 req 上升沿，`##[1:3] ack` 表示之后 1~3 拍内 ack 为高；蕴含算子 `|->`（同一拍）与 `|=>`（下一拍）写"若 A 则 B"规则。并发断言是**形式验证**（formal verification）与断言基验证（ABV）的语言基础。

## 9. 功能覆盖率 / Functional Coverage

仿真只能验证"你想到的激励"，**覆盖率**（coverage）回答"我到底验了多少"。其中**功能覆盖率**用 `covergroup` 显式声明哪些取值组合算验到：

```systemverilog
covergroup cg_handshake @(posedge clk);
    cp_req : coverpoint req;
    cp_ack : coverpoint ack;
    cp_lat : coverpoint latency {
        bins ok   = {[1:3]};     // 期望的应答延迟
        bins slow = {[4:$]};     // 超时
    }
endgroup
cg_handshake cg = new();        // 例化后仿真器自动采样
```

`coverpoint` 声明采样点，`bins` 把取值分成"仓"，仿真结束报告每仓命中次数。断言与覆盖率是验证的"双引擎"：**断言查对错，覆盖率查有没有验全**。注意 `iverilog` 对覆盖率支持有限，完整报告通常需要 VCS、Questa 等商业仿真器。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 硬件描述语言 | Hardware Description Language (HDL) | 描述数字电路的编程语言 |
| 综合 | Synthesis | 把 RTL 转成门级网表 |
| 测试平台 | Testbench | 验证设计的激励与检查代码 |
| 断言 | Assertion (SVA) | 描述必须成立的时序性质 |
| 覆盖率 | Coverage | 衡量验证充分性的指标 |
| 约束随机 | Constrained-random | 带约束的随机激励生成方法 |
| UVM | Universal Verification Methodology | 基于 SystemVerilog 的验证方法学 |
| 形式验证 | Formal verification | 数学证明性质，而非仿真 |

## 实例 / Examples

用 SystemVerilog 重写一个同步 FIFO，覆盖 `logic`、`always_ff`、`enum`、`package`、`interface`、两条并发断言与完整 testbench。其中 `fifo_pkg`（enum 类型）与 `fifo_if`（interface + modport）已分别在第 7、6 节给出，这里直接使用它们，与下面两个文件按依赖顺序一起编译。

```systemverilog
// examples/05-hdl-fpga/systemverilog/sync_fifo.sv
import fifo_pkg::*;
module sync_fifo #(
    parameter int DATA_W = 8,
    parameter int DEPTH  = 16,
    parameter int ADDR_W = $clog2(DEPTH)
) (
    input  logic clk, rst_n, wr_en, rd_en,
    input  logic [DATA_W-1:0] wr_data,
    output logic [DATA_W-1:0] rd_data,
    output logic full, empty,
    output fill_level_t level           // enum 作端口类型
);
    logic [DATA_W-1:0] mem [0:DEPTH-1]; // 非打包数组作存储体
    logic [ADDR_W-1:0] wr_ptr, rd_ptr;
    logic [ADDR_W:0]   count;           // 元素个数，需 ADDR_W+1 位
    function automatic fill_level_t fill_level(logic [ADDR_W:0] c);
        if (c == '0)            return LV_EMPTY;
        else if (c == DEPTH)    return LV_FULL;
        else if (c < DEPTH/2)   return LV_LOW;
        else                    return LV_HIGH;
    endfunction
    always_comb level = fill_level(count);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            wr_ptr <= '0; rd_ptr <= '0; count <= '0;
        end else begin
            case ({wr_en && !full, rd_en && !empty})
                2'b10: begin                       // 只写
                    mem[wr_ptr] <= wr_data;
                    wr_ptr <= wr_ptr + 1'b1; count <= count + 1'b1;
                end
                2'b01: begin                       // 只读
                    rd_ptr <= rd_ptr + 1'b1; count <= count - 1'b1;
                end
                2'b11: begin                       // 同时读写
                    mem[wr_ptr] <= wr_data;
                    wr_ptr <= wr_ptr + 1'b1; rd_ptr <= rd_ptr + 1'b1;
                end
                default: ;
            endcase
        end
    end
    assign rd_data = mem[rd_ptr];
    assign full    = (count == DEPTH);
    assign empty   = (count == 0);
    // 两条并发断言（SVA）：满不写、空不读
    a_no_overflow:  assert property (@(posedge clk) disable iff (!rst_n)
        (full && wr_en && !rd_en) |=> (count == $past(count)));
    a_no_underflow: assert property (@(posedge clk) disable iff (!rst_n)
        (empty && rd_en && !wr_en) |=> (count == $past(count)));
endmodule
```

```systemverilog
// examples/05-hdl-fpga/systemverilog/tb.sv
import fifo_pkg::*;
module tb;
    localparam int DATA_W = 8;
    localparam int DEPTH  = 16;
    logic clk = 0;
    logic rst_n;
    always #5 clk = ~clk;
    fifo_if #(.DATA_W(DATA_W)) bus (.clk(clk), .rst_n(rst_n));
    fill_level_t level;
    sync_fifo #(.DATA_W(DATA_W), .DEPTH(DEPTH)) dut (
        .clk(clk), .rst_n(rst_n),
        .wr_en(bus.wr_en), .wr_data(bus.wr_data),
        .rd_en(bus.rd_en), .rd_data(bus.rd_data),
        .full(bus.full), .empty(bus.empty),
        .level(level)
    );
    task automatic reset_fifo();
        rst_n = 0; bus.wr_en = 0; bus.wr_data = '0; bus.rd_en = 0;
        repeat (3) @(posedge clk);
        rst_n = 1;
    endtask
    task automatic write(input logic [DATA_W-1:0] data);
        bus.wr_data = data; bus.wr_en = 1;
        @(posedge clk); bus.wr_en = 0;
    endtask
    task automatic read(output logic [DATA_W-1:0] data);
        @(negedge clk);        // 非 FWFT FIFO：读数据在 rd_en 前已有效
        data = bus.rd_data; bus.rd_en = 1;
        @(posedge clk);        // 该沿消费当前元素
        bus.rd_en = 0;
    endtask
    logic [DATA_W-1:0] rdata;
    int errors = 0;
    initial begin
        reset_fifo();
        for (int i = 0; i < DEPTH; i++) write(i);   // 写满 0..15
        #1;
        if (bus.full !== 1'b1) begin $error("full not asserted"); errors++; end
        if (level !== LV_FULL) begin $error("level != LV_FULL");  errors++; end
        bus.wr_data = 8'hFF; bus.wr_en = 1;         // 满时再写：应被门控
        @(posedge clk); bus.wr_en = 0;
        for (int i = 0; i < DEPTH; i++) begin       // 读空并顺序校验
            read(rdata);
            if (rdata !== i[7:0]) begin
                $error("data mismatch: exp %0d, got %0d", i, rdata);
                errors++;
            end
        end
        #1;
        if (bus.empty !== 1'b1) begin $error("empty not asserted"); errors++; end
        bus.rd_en = 1;                              // 空时再读：应被门控
        @(posedge clk); bus.rd_en = 0;
        if (errors == 0) $display("PASS: sync FIFO test passed");
        else             $display("FAIL: %0d errors", errors);
        $finish;
    end
endmodule
```

运行方式（`iverilog` 需 `-g2012` 选项启用 SystemVerilog，文件按依赖顺序）：

```text
iverilog -g2012 -o sim.vvp fifo_pkg.sv fifo_if.sv sync_fifo.sv tb.sv && vvp sim.vvp
```

预期输出 `PASS: sync FIFO test passed`。两条并发断言在"满时再写""空时再读"时被实际检查；SVA 与覆盖率的完整能力建议用 VCS/Questa 体验。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：IEEE Std 1800-2017, SystemVerilog — Unified Hardware Design, Specification, and Verification Language（规范精读）；辅以 Bergeron, J. *Writing Testbenches Using SystemVerilog* 第 1 章（教材）
- 作者 / Authors：IEEE Standards Association（规范）；Janick Bergeron（教材）
- 发表 / Venue & Year：IEEE, 2018（1800-2017 发布）；Springer（教材）

### 背景 / Background
Verilog 长期"设计强、验证弱"，验证团队不得不另学 C++/Vera/e 等语言。2005 年 SystemVerilog 并入 IEEE 1800，2017 版成为现行标准，把设计、断言、约束随机、覆盖率、面向对象统一进一种语言。Bergeron 的教材第 1 章则奠定 testbench 的抽象层次观。

### 核心方法 / Key Ideas
规范的核心方法是一套**分层语言架构**：设计层用 `logic`/`always_ff`/`interface` 强化 RTL；验证层用并发断言（`property`/`sequence`）描述性质、用 `covergroup` 度量覆盖、用类与随机化生成激励。Bergeron 第 1 章的方法则是"分层 testbench"：把激励、驱动、监测、检查分层，用事务（transaction）而非逐 bit 信号思考验证。

### 结论 / Conclusions
SystemVerilog 的结论是：**设计与验证同源**——性质（断言）与充分性（覆盖率）成为代码的一部分而非事后补丁；1800-2017 把它标准化，Bergeron 教材则给出可操作的分层验证工程范式。

### 对学习的启示 / Takeaways
第一，把 `always_comb`/`always_ff` 当作"把意图写进语法"，直接规避 Verilog 的敏感表坑。第二，尽早把 SVA 断言写进模块——它在仿真、形式验证中都能复用，是"可证正确"的入口。第三，覆盖率让你从"我觉得验过了"走向"数据证明验到了"，这是进入芯片验证岗位的必备视角。

## 练习 / Exercises

1. （基础）把 5.2 节的三段式 FSM 用 SystemVerilog 改写：状态用 `enum`，三段分别用 `always_ff`（状态寄存器）与 `always_comb`（次态、输出）。体会相较 `localparam` + `always @(*)` 的改进。
2. （进阶）给本章同步 FIFO 增加一条 SVA 断言："当 `wr_en` 与 `rd_en` 同时为高且 FIFO 未满未空时，`count` 在下一拍保持不变"。用 `iverilog -g2012` 编译并运行，确认断言通过。
3. （进阶）为本 FIFO 的 `count` 写一个 `covergroup`，声明 `bins` 覆盖"空、半满、满"三种状态，说明覆盖率与断言在验证中各自回答什么问题。
4. （思考）`logic` 是四值类型，`int`/`bit` 是二值类型。为什么 RTL 设计坚持用四值 `logic` 而验证激励常用二值类型？结合 5.1 节的 `x`/`z` 语义谈谈"建模精度"与"仿真速度"的权衡。

## 参考资料 / References

1. IEEE Std 1800-2017, *SystemVerilog Standard*; Accellera UVM 1.2 Reference. （规范，论文精读对象）
2. Bergeron, J. *Writing Testbenches Using SystemVerilog*. Springer. （教材，第 1 章分层验证）
3. Cummings, C. E. "Nonblocking Assignments in Verilog Synthesis, Coding Styles That Kill!" *SNUG*, 2000. （阻塞/非阻塞语义，见 5.2）
4. Sutherland, S., Davidmann, S., & Flake, P. *SystemVerilog for Design, 2nd ed.* Springer. （SV 设计特性入门教材）
5. Icarus Verilog 项目文档：https://github.com/steveicarus/iverilog （`-g2012` 选项与 SV 支持情况）
