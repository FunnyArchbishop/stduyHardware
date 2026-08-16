---
module: "05"
module_title: "HDL 与数字系统工程"
module_title_en: "HDL & Digital Systems Engineering"
chapter: "5.4"
title: "仿真与调试"
title_en: "Simulation & Debugging"
tags: [仿真, testbench, iverilog, Verilator, GTKWave]
level: 基础
weight: 40
---

# 5.4 仿真与调试 / Simulation & Debugging

> 一句话中文导语：仿真（simulation）是在"芯片流片之前"发现设计错误最经济的手段，而一个结构良好的测试平台（testbench）是高效仿真的起点。
> One-sentence English lead: Simulation is the cheapest way to catch design bugs before silicon, and a well-structured testbench is where efficient verification begins.

## Abstract

This chapter teaches you to verify Verilog designs before they ever reach hardware. It builds a testbench from its three parts — clock and reset generation, stimulus, and checking — then introduces tasks, functions, and file I/O for reusable, observable tests. We walk through two complementary toolchains: Icarus Verilog for quick behavioral simulation and Verilator for fast, lint-checked simulation, plus VCD/FST waveform export and GTKWave inspection. Finally we distill a debugging methodology and the pitfalls you will actually hit. The same counter design runs through both flows for easy comparison.

## 1. Testbench 结构：时钟、复位、激励与检查 / Testbench Structure

测试平台（testbench，简称 tb）是**一段"不会综合成硬件"的 Verilog 代码**，负责把被测设计（Device Under Test, DUT）包起来，喂输入、看输出。它的职责拆成三块：

- **时钟（clock）**：用 `always #半周期 clk = ~clk;` 让时钟永动。
- **复位与激励（reset & stimulus）**：用 `initial` 块按时间轴铺开"剧本"。
- **检查（checking）**：判断输出是否符合预期；进阶做法是**自检查测试平台（self-checking testbench）**，用参考模型（reference model）自动比对。

最小骨架长这样：

```verilog
initial clk = 0;
always #5 clk = ~clk;                 // 1) 时钟：周期 10ns

initial begin
    rst_n = 0; en = 0;                // 2) 激励：剧本
    #20 rst_n = 1;                    //   释放复位
    #10 en = 1;                       //   开始计数
    #20 $finish;                      //   显式结束仿真
end

initial $monitor("t=%0t count=%0d", $time, count);   // 3) 检查（先打印）
```

关键点：**时钟用 `always` 产生，激励用 `initial` 产生**；`initial` 块在时间 0 起只执行一次，是写"剧本"的地方。`$monitor` 在任一参数变化时自动打印，适合观察；`$finish` 显式结束，避免仿真器空转。

## 2. initial 块、task/function 与文件 I/O / Tasks, Functions & File I/O

当一段激励（如"复位 N 个周期"）要反复用时，封装成**任务（task）**或**函数（function）**。区别在于：`task` 可含时序控制（`#` 延迟、`@` 事件）、可有多个输出；`function` 必须在零仿真时间内返回、只有一个返回值。所以**含延迟的激励写成 task，纯组合计算写成 function**：

```verilog
// 任务：复位 N 个时钟周期（含时序控制，须用 task）
task automatic apply_reset(input integer cycles);
    begin
        rst_n = 0;
        repeat (cycles) @(posedge clk);   // 等待 cycles 个上升沿
        rst_n = 1;
    end
endtask

// 函数：判断 8 位值是否全 1（纯组合、零延时，须用 function）
function full_8(input [7:0] v);
    full_8 = (v == 8'hFF);
endfunction
```

> 注意：testbench 中的 task/function 默认静态（static）存储，并发调用会互相覆盖局部变量；加 `automatic` 让每次调用拥有独立变量，是写 tb 的好习惯。

文件 I/O 有两个典型用途：**装载**（把指令/数据灌进存储器）与**记录**（把日志写进文件）。

```verilog
reg [31:0] imem [0:255];          // 256 字指令存储器
integer    log_fd;                // 文件描述符

initial begin
    $readmemh("program.hex", imem);              // 装载：文件每行一个十六进制数
    log_fd = $fopen("run.log", "w");             // 打开日志（覆盖写）
    if (log_fd == 0) $fatal(1, "cannot open log");
    $fdisplay(log_fd, "PC=%0h IR=%0h", 32'h0040_0000, imem[0]);
    $fclose(log_fd);
end
```

`$readmemh` / `$readmemb` 按十六进制（h）/二进制（b）把文本灌入数组（常给 CPU 装程序）；`$fopen/$fdisplay/$fclose` 像 C 的 `fopen/fprintf/fclose` 一样写日志。

## 3. 波形导出：VCD 与 FST / Waveform Export

波形（waveform）把信号随时间的变化"画"出来。用系统任务 `$dumpfile` + `$dumpvars` 导出：

```verilog
initial begin
    $dumpfile("wave.vcd");      // 指定波形文件名
    $dumpvars(0, tb_counter);   // 0 = 记录本层及以下所有信号
end
```

- **VCD（Value Change Dump）**：ASCII 文本，任何工具都能读，但体积大、加载慢。
- **FST（Fast Signal Trace）**：二进制压缩、加载飞快，是大设计首选，由 GTKWave 团队提出。

支持情况：iverilog 原生写 VCD（`$dumpvars`），Verilator 用 `--trace` 写 VCD、`--trace-fst` 写 FST。想从 VCD 转 FST，可用 GTKWave 自带的 `vcd2fst wave.vcd wave.fst`。

## 4. iverilog 工作流 / The Icarus Verilog Flow

**Icarus Verilog（iverilog）**是轻量、免费、上手最快的开源 Verilog 仿真器：`iverilog` 编译生成中间码，`vvp` 运行。

```bash
# 编译：-s 指定顶层模块，-o 指定输出文件，-g2012 用较新语言标准
iverilog -g2012 -Wall -s tb_counter -o sim.vvp counter.v tb_counter.v
# 运行
vvp sim.vvp
# 只做语法检查、不真正仿真
iverilog -tnull -g2012 counter.v tb_counter.v
```

| 选项 | 作用 |
| --- | --- |
| `-s <top>` | 指定顶层模块（`<top>` 是要 elaborate 的那个模块） |
| `-o <file>` | 输出文件名（习惯用 `.vvp` 后缀） |
| `-g2012` | 采用 Verilog-2005 + 部分 SystemVerilog 特性 |
| `-Wall` | 打开较多警告，利于发现隐患 |
| `-tnull` | 只做语法/编译检查，不生成可运行文件 |

**为什么要 `-s`？** 一个工程里有 DUT 和 tb 等多个模块，`-s tb_counter` 告诉 iverilog 顶层是 testbench，仿真从它开始展开。

## 5. Verilator 工作流 / The Verilator Flow

**Verilator** 把 Verilog/SystemVerilog **翻译成 C++**，再编译成高速可执行程序。与 iverilog 的**定位差异**：

- **iverilog**：解释执行，适合快速验证与教学；行为级建模（含不可综合写法）支持宽松，四态（含 `X`/`Z`）仿真。
- **Verilator**：编译执行，快一个量级以上（一生一芯等大型项目使用）；自带强大 **lint（静态检查）**；但它是**两态（0/1）仿真**，且要求代码基本可综合。

典型命令（需要安装 verilator 与 C++ 编译器）：

```bash
# 一步构建出可执行文件：--binary 编译链接，--trace 打开波形，--exe 用我们的 C++ 主程序
verilator --binary -Wall --trace counter.v --exe sim_main.cpp
./obj_dir/Vcounter
```

底层也可拆两步：`verilator -Wall --trace -cc counter.v --exe sim_main.cpp` 生成 C++，再 `make -C obj_dir -f Vcounter.mk` 编译，最后 `./obj_dir/Vcounter` 运行；`--lint-only` 则只做静态检查不生成仿真。

## 6. GTKWave 使用要点 / GTKWave Essentials

GTKWave 是查看 VCD/FST 的图形工具，核心操作：

- **加载**：`gtkwave wave.vcd`（或拖入 `.vcd`/`.fst`）。
- **加信号**：左侧 SST（Signal Search Tree）选中信号 → 点 `Append`（或双击/拖拽）加入波形区。
- **分组（group）**：波形区右键 → `Insert` 组，把 clk/rst/数据/控制信号分组收纳。
- **光标测量**：左键放主光标、中键放参考光标，顶部 `Time`/`Interval` 读出时间差——量周期、量延迟都靠它。
- **搜索**：`Search → Signal Search Tree`（或 `Ctrl+F`）按名字过滤，比肉眼翻几百个信号快。
- **显示格式**：`Data Format` 切换二进制/十六进制/十进制/ASCII，看总线用 Hex。

## 7. 调试方法论 / A Debugging Methodology

仿真发现"不对"只是第一步，定位才是难点。可复用的排查顺序：

1. **先看时钟与复位**：时钟是否在翻转？复位极性对不对（`rst_n` 是低有效）？绝大多数"完全没反应"的 bug 出在这里。
2. **分层定位（divide & conquer）**：从顶层接口向内逐层确认，把问题夹在某个模块之间。
3. **打印 vs 波形**：打印擅长"某事件发生了没"，波形擅长"信号随时间如何变"；先打印确认事件，再开波形看时序。
4. **最小化复现**：把出错场景裁成最小测试用例，问题往往在裁剪过程中自己显形。
5. **断言驱动（assertion-driven）**：把"必须成立的性质"写成断言（assertion），例如 `always @(count) if (count > 8'hFF) $error(...)`，让仿真器在违反瞬间报错，而非事后大海捞针。

## 8. 常见坑 / Common Pitfalls

- **未接时钟**：DUT 的 `clk` 忘了在 tb 里驱动，或 `always clk=~clk` 少了初始值。波形上时钟是一条平线。
- **位宽（width）**：`count + 1` 若 `count` 不够宽，加法结果被截断；`assign sum = a + b;` 的 `sum` 位宽不足会丢进位。波形上是"计数到某值后跳回 0/乱跳"。
- **竞争条件（race condition）在波形上的表现**：同一时刻对同一寄存器混用阻塞与非阻塞赋值、或多个 `always` 块驱动同一信号，会在波形上出现 `X`、毛刺（glitch）或"多等一个周期"的假象。典型诱因是**时序逻辑里误用阻塞赋值 `=`**——仿真结果与综合后电路不一致。
- **复位未同步释放**：复位在时钟沿附近释放可能让不同触发器"醒"的时间差，波形上出现亚稳态毛刺；规范做法是同步释放复位。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 测试平台 | Testbench | 验证设计的激励与检查代码 |
| 被测设计 | Device Under Test (DUT) | 测试平台所验证的目标设计 |
| 自检查测试平台 | Self-checking testbench | 自动比对期望与实际结果 |
| 参考模型 | Reference model | 与 DUT 功能一致的黄金模型 |
| 波形转储 | VCD (Value Change Dump) | 记录信号随时间变化的文本波形格式 |
| 快速波形 | FST (Fast Signal Trace) | 压缩二进制波形格式，体积小加载快 |
| 非阻塞赋值 | Nonblocking assignment (`<=`) | 并行更新，用于时序逻辑建模 |
| 竞争条件 | Race condition | 同一时刻多次赋值次序不定导致结果不确定 |
| 断言 | Assertion (SVA) | 描述必须成立的时序性质 |

## 实例 / Examples

同一个 8 位计数器 `counter`，分别用 iverilog 与 Verilator 跑通，便于对照。

**设计 `counter.v`（两个流程共用）：**

```verilog
// examples/05-hdl-fpga/counter/counter.v
module counter #(parameter WIDTH = 8) (
    input  wire             clk,
    input  wire             rst_n,   // 低有效复位
    input  wire             en,      // 使能
    output reg  [WIDTH-1:0] count,
    output wire             full     // 计数满标志
);
    assign full = (count == {WIDTH{1'b1}});

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n)
            count <= {WIDTH{1'b0}};
        else if (en)
            count <= count + 1'b1;
    end
endmodule
```

**iverilog 流程：testbench `tb_counter.v`**

```verilog
// examples/05-hdl-fpga/counter/tb_counter.v
`timescale 1ns/1ps
module tb_counter;
    reg        clk;
    reg        rst_n;
    reg        en;
    wire [7:0] count;
    wire       full;

    counter dut (.clk(clk), .rst_n(rst_n), .en(en), .count(count), .full(full));

    initial clk = 0;
    always #5 clk = ~clk;             // 100MHz

    // 参考模型：与 DUT 相同逻辑，用于自动比对
    reg [7:0] expected;
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n)      expected <= 8'h0;
        else if (en)     expected <= expected + 1'b1;
    end

    initial begin
        $dumpfile("wave.vcd");
        $dumpvars(0, tb_counter);

        rst_n = 0; en = 0;
        #20 rst_n = 1;                // t=20 释放复位
        #10 en = 1;                   // t=30 开始计数
        #100 en = 0;                  // t=130 暂停
        #20 $finish;                  // t=150 结束
    end

    // 检查：在时钟下降沿（NBA 已稳定后）比对 DUT 与参考模型
    always @(negedge clk) begin
        if (rst_n && count !== expected)
            $display("MISMATCH t=%0t count=%0d expected=%0d", $time, count, expected);
    end
endmodule
```

运行命令与预期输出：

```bash
iverilog -g2012 -Wall -s tb_counter -o sim.vvp counter.v tb_counter.v
vvp sim.vvp
# 预期：无 "MISMATCH" 行；波形 wave.vcd 中 count 从 0 递增到 10 后保持
```

**Verilator 流程：C++ 主程序 `sim_main.cpp`**

```cpp
// examples/05-hdl-fpga/counter/sim_main.cpp  —— 需要安装 verilator 与 C++ 编译器
#include "Vcounter.h"
#include "verilated.h"
#include "verilated_vcd_c.h"
#include <cstdio>

int main(int argc, char** argv) {
    Verilated::commandArgs(argc, argv);
    Verilated::traceEverOn(true);          // 开启波形追踪

    Vcounter* top = new Vcounter;
    VerilatedVcdC* tfp = new VerilatedVcdC;
    top->trace(tfp, 99);
    tfp->open("wave.vcd");

    vluint64_t t = 0;
    const vluint64_t T_MAX = 150;

    top->rst_n = 0;
    top->en = 0;

    while (t < T_MAX && !Verilated::gotFinish()) {
        top->clk = !top->clk;              // 时钟翻转（半周期 5）

        if (t == 20) top->rst_n = 1;       // 释放复位
        if (t == 30) top->en = 1;          // 开始计数
        if (t == 130) top->en = 0;         // 暂停

        top->eval();                       // 求值
        tfp->dump(t);                      // 记录波形

        if (top->clk && top->rst_n && top->en)
            printf("t=%lu count=%d\n", (unsigned long)t, (int)top->count);

        t += 5;
    }

    top->final();
    tfp->close();
    delete top;
    delete tfp;
    return 0;
}
```

构建与运行：

```bash
verilator --binary -Wall --trace counter.v --exe sim_main.cpp
./obj_dir/Vcounter
# 预期：依次打印 count=1..10；wave.vcd 可用 gtkwave 查看
```

对照要点：iverilog 的"剧本"写在 `initial` 里、由 `$dumpvars` 导出波形；Verilator 的"剧本"写在 C++ `while` 循环里、靠 `top->eval()` + `tfp->dump()` 推进并导出波形。前者胜在快速易学，后者胜在速度与 lint 严格。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Verilog HDL: A Guide to Digital Design and Synthesis, 2nd ed.（测试与仿真相关章节，教材精读）
- 作者 / Authors：Samir Palnitkar
- 发表 / Venue & Year：Prentice Hall, 2003

### 背景 / Background
Palnitkar 这本教材是 Verilog 学习者最广为人知的入门经典之一。它成书于 Verilog 从"硬件建模语言"走向"工业标准验证语言"的过渡期，因此除了讲综合，也系统讲述如何用 Verilog **自己验证自己**——即 testbench 的写法。本精读聚焦书中与"测试与仿真"相关的章节（时序控制、系统任务、任务与函数、测试平台组织）。

### 核心方法 / Key Ideas
教材的核心方法论是**分层组织测试平台**：把激励（stimulus）与检查（checking）分离，用 `initial` 块推进时间轴，用 `$monitor/$display/$strobe` 观察，用 `$dumpvars` 导出波形，用 `task` 封装可复用的激励序列、`function` 封装纯计算。书中特别强调时序控制的三种写法——`#` 延迟、`@` 事件、`wait` 条件——并系统梳理 `$readmemh`、`$fopen/$fdisplay` 等系统任务在验证中的用途。

### 结论 / Conclusions
教材的结论是：验证与设计同样重要，而 testbench 的好坏直接决定验证效率。作者主张"先构造激励、再独立检查"的清晰结构，反对把检查和激励混在一起；并指出理解 Verilog 的**仿真语义**（阻塞/非阻塞赋值、事件调度）是写出正确 testbench 的前提——不理解调度，连自己看到的波形都解释不了。

### 对学习的启示 / Takeaways
第一，testbench 是"设计意图的可执行文档"，值得像对待 RTL 一样认真组织。第二，**阻塞与非阻塞赋值的区别不是语法细节，而是仿真语义**——本章第 8 节所有"竞争条件"坑都源于此。第三，把书中的手工检查升级成自检查（参考模型 + 自动比对），是从"能跑"走向"可信"的关键一步。作为教材而非论文，它的价值在于给出了一套可直接照做的验证流程。

## 练习 / Exercises

1. （基础）用本章的 `counter` 与 `tb_counter`，把 `en` 的使能时机改成"计数满 `full` 后自动清零重新计数"，改写 DUT 并在 iverilog 下验证波形。
2. （进阶）给计数器加 `load` 端口与 `load_val` 数据端口（同步装载），用 `$readmemh` 从文件读入一组装载值，驱动 DUT 完成"装载→计数→装载"序列，并写日志文件记录每次装载时刻的 `count`。
3. （进阶）把 Verilator 示例的波形改成 FST（`--trace-fst` 与 `verilated_fst_c.h`），用 GTKWave 打开，比较 VCD 与 FST 的文件大小差异。
4. （思考）为什么 Verilator 是"两态（0/1）仿真"而 iverilog 支持 `X`/`Z` 四态？这会给"未初始化的寄存器"带来怎样不同的仿真表现？结合"竞争条件在波形上的表现"谈谈两态仿真是否更接近真实硬件。

## 参考资料 / References

1. Palnitkar, S. *Verilog HDL: A Guide to Digital Design and Synthesis, 2nd ed.* Prentice Hall, 2003. （教材）
2. Icarus Verilog：https://iverilog.icarus.com/ ；Verilator 手册：https://verilator.org/guide/latest/ ；GTKWave 与 `vcd2fst`：http://gtkwave.sourceforge.net/ 。
3. 本库附录《工具速查》：iverilog/Verilator/GTKWave 命令速记；附录《术语表》：testbench、非阻塞赋值、断言、综合等统一定义。
