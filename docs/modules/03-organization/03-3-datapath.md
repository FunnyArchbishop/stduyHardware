---
module: "03"
module_title: "计算机组成原理"
module_title_en: "Computer Organization"
chapter: "3.3"
title: "单周期数据通路与控制器"
title_en: "Single-Cycle Datapath & Control"
tags: [数据通路, 控制器, 单周期, RISC-V]
level: 基础
weight: 30
---

# 3.3 单周期数据通路与控制器 / Single-Cycle Datapath & Control

> 一句话中文导语：本章把 ALU、寄存器堆、存储器与控制器连成一个能"每周期执行一条指令"的处理器。
> One-sentence English lead: This chapter connects the ALU, register file, memories, and a controller into a processor that executes one instruction per cycle.

## Abstract

A processor is just a datapath plus a control unit. This chapter starts from the five generic stages of instruction execution (fetch, decode, execute, memory, write-back) and instantiates them for a reduced RISC-V RV32I subset. It defines each component—PC, instruction memory, register file, ALU, data memory, and immediate generator—and gives the control-signal table for R-type, I-type, branch, and jump instructions. It compares von Neumann and Harvard architectures, derives the single-cycle performance formula, explains why the slowest path limits the clock, and shows a concrete method for adding a new instruction. A complete, runnable Verilog single-cycle processor and testbench close the chapter.

## 1. 指令执行的通用五步 / The Five Generic Steps

无论 ISA 如何，处理器执行一条指令都可抽象为五步：

1. **取指（Instruction Fetch, IF）**：按程序计数器（PC）从存储器取指令。
2. **译码（Instruction Decode, ID）**：解析指令字段、读取寄存器堆、生成立即数。
3. **执行（Execute, EX）**：ALU 完成算术/逻辑/地址计算。
4. **访存（Memory Access, MEM）**：load/store 访问数据存储器。
5. **写回（Write Back, WB）**：把结果写回寄存器堆。

"单周期（single-cycle）"处理器指**每条指令都在一个时钟周期内走完这五步**。它的优点是直观、无状态冲突；缺点是时钟周期必须迁就最慢的那条指令。

## 2. RV32I 精简子集与部件 / RV32I Subset & Components

以 RISC-V RV32I 的 4 条指令 `addi / lw / sw / beq` 为例，数据通路由以下部件组成：

- **程序计数器（PC）**：一个 32 位寄存器，指向下一条指令地址，每个周期更新为 `PC + 4` 或分支目标。
- **指令存储器（instruction memory）**：存放机器码，按 `PC` 的字节地址读出一条 32 位指令。
- **寄存器堆（register file）**：32 个 32 位寄存器，两个读端口（`rs1`、`rs2`）一个写端口（`rd`），`x0` 恒为 0。
- **立即数生成器（immediate generator）**：把 I/S/B 型指令的不同位段拼成符号扩展后的 32 位立即数。
- **ALU**：本子集只用到加（算地址/立即数）与减（beq 比较）。
- **数据存储器（data memory）**：load/store 的读写对象，地址来自 ALU 结果。
- **控制器（control unit）**：根据 `opcode` 产生一组控制信号。

这些部件的连接方式就是**数据通路**：数据从寄存器堆出发，经 ALU 与存储器，再写回寄存器堆；控制器决定每条路径上哪个多路选择器（mux）生效。

## 3. 控制信号表 / Control Signal Table

控制信号本质是数据通路上的"开关"。本子集的信号如下：

| 信号 | 含义 | addi | lw | sw | beq |
| --- | --- | --- | --- | --- | --- |
| RegWrite | 是否写寄存器堆 | 1 | 1 | 0 | 0 |
| ALUSrc | ALU 第二操作数选立即数(1)/寄存器(0) | 1 | 1 | 1 | 0 |
| MemRead | 读数据存储器 | 0 | 1 | 0 | 0 |
| MemWrite | 写数据存储器 | 0 | 0 | 1 | 0 |
| MemtoReg | 写回数据选存储器(1)/ALU(0) | 0 | 1 | — | — |
| Branch | 是否为分支指令 | 0 | 0 | 0 | 1 |
| ALUSub | ALU 做减(1)/加(0) | 0 | 0 | 0 | 1 |

完整 RV32I 还需 `Jump`、`ALUOp`（区分 add/sub/and/or/slt）、`MemtoReg` 之外的多路选择等信号，并额外解码 `funct3`/`funct7`；上表是这一思路的最小演示。

## 4. 四种指令的路径 / Paths of Four Instruction Types

- **R 型（如 `add rd,rs1,rs2`）**：`ALU 第二操作数 = rs2`，结果直通写回（`MemtoReg=0`），不访存。
- **I 型（如 `addi`、`lw`）**：`ALU 第二操作数 = 立即数`；`lw` 还会把 ALU 算出的地址送数据存储器，再经 `MemtoReg` 写回。
- **S 型（如 `sw`）**：`ALU` 算地址，`rs2` 数据写入存储器，`RegWrite=0`。
- **分支（如 `beq`）**：`ALU` 做减法并观察 `zero`，`Branch & zero` 为真时把 PC 改成分支目标 `PC + 立即数`。

可以看到，同一套部件通过不同 mux 选择即可覆盖四种指令——这正是"控制器 + 数据通路"分离思想的威力。

## 5. 冯诺依曼 vs 哈佛结构 / von Neumann vs Harvard

- **冯诺依曼（von Neumann）结构**：指令与数据共用同一存储器与总线，硬件简单、存储可灵活分配，但取指与访存会争用总线（"冯诺依曼瓶颈"）。
- **哈佛（Harvard）结构**：指令存储器与数据存储器物理分离，可同时取指与访存，适合流水线与嵌入式处理器，代价是两套存储器接口。

本章示例采用哈佛结构（`imem` 与 `dmem` 分离），这也是现代处理器缓存分层后的事实形态。

## 6. 单周期性能与局限 / Single-Cycle Performance & Limits

单周期处理器的时钟周期必须满足最慢路径：

```
T_cycle ≥ T_pc + T_imem + T_regfile + T_alu + T_dmem + T_mux + T_setup
```

即"**最慢路径决定周期**"。它的硬伤在于：即便一条简单的 `addi` 也要等完整五步的延迟，导致时钟频率被拖慢、所有指令平均性能下降。解决办法是**流水线（pipeline）**——把五步切成五级、每级只做一小段，让多条指令重叠执行（详见模块 04）。单周期是理解流水线的必经台阶。

## 7. 如何新增一条指令 / Adding a New Instruction

新增一条指令有固定方法论：

1. **定语义**：明确操作数与结果（如 `sub rd,rs1,rs2`）。
2. **查格式**：确定 R/I/S/B/U/J 型，填入 `opcode`、`funct3`、`funct7`。
3. **加控制**：在控制单元补一条 `case` 分支，设置相应信号。
4. **扩数据通路**：若需要新的 ALU 运算或新的 mux 路径，则添加之。
5. **写测试**：在 testbench 加入该指令的机器码与期望结果，仿真验证。

这套"语义 → 编码 → 控制 → 通路 → 验证"的闭环，是后续设计完整 RISC-V 处理器乃至流水线内核的方法论骨架。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 数据通路 | Datapath | 数据流动经过的功能部件及连线 |
| 控制器 | Control unit | 产生控制信号的部件 |
| 程序计数器 | Program Counter (PC) | 指向下一条指令地址 |
| 寄存器堆 | Register file | 少量高速存储单元阵列 |
| 取指 | Instruction fetch | 从存储器读取指令 |
| 译码 | Decode | 解析指令字段、读寄存器 |
| 写回 | Write back | 把结果写回寄存器堆 |
| 哈佛结构 | Harvard architecture | 指令与数据存储器分离 |
| 冯诺依曼结构 | von Neumann architecture | 指令与数据共用存储器 |
| 单周期 | Single-cycle | 每条指令一个时钟周期完成 |

## 实例 / Examples

下面是一个支持 `addi/lw/sw/beq` 的单周期 RV32I 精简处理器与 testbench：

```verilog
// examples/03-organization/datapath/single_cycle.v
`timescale 1ns/1ps

// ---- 控制单元 ----
module control (
    input  wire [6:0] opcode,
    output reg        reg_write, alu_src, mem_read, mem_write,
    output reg        branch, mem_to_reg, alu_sub
);
  localparam OP_IMM = 7'b0010011,  // addi (0x13)
             LOAD   = 7'b0000011,  // lw   (0x03)
             STORE  = 7'b0100011,  // sw   (0x23)
             BRANCH = 7'b1100011;  // beq  (0x63)
  always @* begin
    reg_write = 0; alu_src = 0; mem_read = 0; mem_write = 0;
    branch = 0; mem_to_reg = 0; alu_sub = 0;
    case (opcode)
      OP_IMM: begin reg_write = 1; alu_src = 1; end
      LOAD:   begin reg_write = 1; alu_src = 1; mem_read = 1; mem_to_reg = 1; end
      STORE:  begin alu_src = 1; mem_write = 1; end
      BRANCH: begin branch = 1; alu_sub = 1; end
      default: ;
    endcase
  end
endmodule

// ---- 精简 ALU（加/减）----
module alu (
    input  wire [31:0] a, b,
    input  wire        sub,
    output wire [31:0] result,
    output wire        zero
);
  assign result = sub ? (a - b) : (a + b);
  assign zero   = (result == 32'd0);
endmodule

// ---- 单周期处理器（RV32I 精简子集）----
module single_cycle (
    input  wire clk,
    input  wire rst
);
  reg  [31:0] pc;
  wire [31:0] pc_plus4 = pc + 32'd4;

  reg  [31:0] imem [0:255];                 // 指令存储器（哈佛结构）
  wire [31:0] instr = imem[pc[9:2]];

  wire [6:0] opcode = instr[6:0];
  wire [4:0] rd     = instr[11:7];
  wire [4:0] rs1    = instr[19:15];
  wire [4:0] rs2    = instr[24:20];

  // 立即数生成（I/S/B 型，符号扩展）
  wire [31:0] imm_i = {{20{instr[31]}}, instr[31:20]};
  wire [31:0] imm_s = {{20{instr[31]}}, instr[31:25], instr[11:7]};
  wire [31:0] imm_b = {{19{instr[31]}}, instr[31], instr[7],
                       instr[30:25], instr[11:8], 1'b0};

  wire reg_write, alu_src, mem_read, mem_write, branch, mem_to_reg, alu_sub;
  control ctrl (.opcode(opcode), .reg_write(reg_write), .alu_src(alu_src),
                .mem_read(mem_read), .mem_write(mem_write), .branch(branch),
                .mem_to_reg(mem_to_reg), .alu_sub(alu_sub));

  reg  [31:0] regfile [0:31];
  wire [31:0] read_data1 = (rs1 == 5'd0) ? 32'd0 : regfile[rs1];
  wire [31:0] read_data2 = (rs2 == 5'd0) ? 32'd0 : regfile[rs2];

  wire [31:0] alu_b  = alu_src ? imm_i : read_data2;
  wire [31:0] alu_result;
  wire        zero;
  alu alu0 (.a(read_data1), .b(alu_b), .sub(alu_sub),
            .result(alu_result), .zero(zero));

  reg  [31:0] dmem [0:255];
  wire [31:0] mem_read_data = dmem[alu_result[9:2]];

  wire [31:0] write_data = mem_to_reg ? mem_read_data : alu_result;

  wire        take_branch = branch & zero;
  wire [31:0] pc_branch   = pc + imm_b;
  wire [31:0] pc_next     = take_branch ? pc_branch : pc_plus4;

  integer i;
  always @(posedge clk) begin
    if (rst) begin
      pc <= 32'd0;
      for (i = 0; i < 32; i = i + 1) regfile[i] <= 32'd0;
    end else begin
      pc <= pc_next;
      if (reg_write && (rd != 5'd0)) regfile[rd] <= write_data;
      if (mem_write) dmem[alu_result[9:2]] <= read_data2;
    end
  end
endmodule
```

```verilog
// examples/03-organization/datapath/single_cycle_tb.v
`timescale 1ns/1ps
module single_cycle_tb;
  reg clk = 0;
  reg rst = 1;
  single_cycle dut (.clk(clk), .rst(rst));
  always #5 clk = ~clk;                       // 周期 10ns

  initial begin
    // 载入测试程序（机器码）
    dut.imem[0] = 32'h00500093; // addi x1, x0, 5
    dut.imem[1] = 32'h00A00113; // addi x2, x0, 10
    dut.imem[2] = 32'h00202223; // sw   x2, 4(x0)   -> dmem[1]=10
    dut.imem[3] = 32'h00402183; // lw   x3, 4(x0)   -> x3=10
    dut.imem[4] = 32'h00218463; // beq  x3, x2, 8   (成立，跳过下一条)
    dut.imem[5] = 32'h00100213; // addi x4, x0, 1   (被跳过)
    dut.imem[6] = 32'h00200213; // addi x4, x0, 2   (执行)

    #10 rst = 0;                 // 释放复位
    repeat (7) @(posedge clk);   // 跑 7 个周期
    #1;                          // 等非阻塞赋值落定

    $display("x1 = %0d (期望 5)",  dut.regfile[1]);
    $display("x2 = %0d (期望 10)", dut.regfile[2]);
    $display("x3 = %0d (期望 10)", dut.regfile[3]);
    $display("x4 = %0d (期望 2)",  dut.regfile[4]);
    $display("dmem[1] = %0d (期望 10)", dut.dmem[1]);

    if (dut.regfile[1] === 32'd5  && dut.regfile[2] === 32'd10 &&
        dut.regfile[3] === 32'd10 && dut.regfile[4] === 32'd2  &&
        dut.dmem[1]    === 32'd10)
      $display("TEST PASSED");
    else
      $display("TEST FAILED");
    $finish;
  end
endmodule
```

运行方式：

```bash
iverilog -o cpu_tb.vvp single_cycle.v single_cycle_tb.v && vvp cpu_tb.vvp
```

> 说明：本骨架采用哈佛结构，`imem`/`dmem` 以字节地址的高 8 位寻字（256 字容量）。testbench 通过层次化引用直接向 `dut.imem` 写入机器码，属教学仿真写法；真实流片需改用 `$readmemh` 或 ROM 初始化。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Validity of the Single Processor Approach to Achieving Large Scale Computing Capabilities
- 作者 / Authors：Gene M. Amdahl
- 发表 / Venue & Year：*AFIPS Spring Joint Computer Conference*, 1967

### 背景 / Background
1960 年代，业界争论"超大规模计算能力"应由单一超快处理器、还是由许多较慢处理器并行获得。Amdahl 在 IBM 的实践背景下，从数据流与开销角度定量分析了单处理器的上限。

### 核心方法 / Key Ideas
论文把程序分成**串行部分（占比 s）**与可并行部分（占比 `1−s`），推导出著名公式：n 个处理器的加速比 `S = 1 / (s + (1−s)/n)`，当 `n → ∞` 时 `S → 1/s`。即便串行部分只有 10%，理论上限也仅为 10 倍——这就是**阿姆达尔定律（Amdahl's law）**。

### 结论 / Conclusions
并行带来的加速受串行瓶颈严格限制；单靠堆处理器数量无法突破这一上限。因此单处理器性能的持续提升（频率、IPC）仍是当时乃至其后数十年的主战场，串行部分优化与减少开销至关重要。

### 对学习的启示 / Takeaways
本章的"单周期"正是"串行部分"的一种体现：最慢路径决定了周期下限，优化必须盯着关键路径。把单周期改为流水线，本质是**缩短每条指令的串行段、让多条指令重叠**，与 Amdahl"减少串行占比以提升吞吐"的思想一脉相承，为模块 04 埋下伏笔。

## 练习 / Exercises

1. （基础）列出 `lw rd, imm(rs1)` 在单周期通路中的完整数据流动路径（从 PC 到寄存器堆写回），并标出每一级用到的控制信号值。
2. （进阶）本章控制单元未解码 `funct3`，因此把任何 I 型指令都当 `addi`。若要同时支持 `andi`（`opcode=0x13, funct3=0b111`），需要在通路与控制上做哪些改动？
3. （进阶）若把数据通路改成冯诺依曼结构（`imem`/`dmem` 合并），`lw/sw` 与取指会怎样冲突？写出冲突发生的条件。
4. （思考）单周期处理器能否通过"提高时钟频率"任意加速？请结合最慢路径公式与 Amdahl 定律，说明瓶颈究竟在哪、以及流水线如何绕开它。

## 参考资料 / References

1. Amdahl, G. M. "Validity of the Single Processor Approach to Achieving Large Scale Computing Capabilities." *AFIPS*, 1967.
2. Hennessy, J. L., & Patterson, D. A. *Computer Organization and Design: The Hardware/Software Interface, RISC-V Edition*. Morgan Kaufmann.（教材，第 4 章）
3. Waterman, A. et al. *The RISC-V Instruction Set Manual, Volume I: User-Level ISA*.（规范）
