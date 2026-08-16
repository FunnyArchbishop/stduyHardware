---
module: "07"
module_title: "处理器设计实战（一生一芯式）"
module_title_en: "Processor Design Practicum (YSYX-style)"
chapter: "7.2"
title: "五级流水 RISC-V 处理器"
title_en: "A Five-Stage Pipelined RISC-V Processor"
tags: [流水线, RISC-V, NPC, 冒险处理]
level: 进阶
weight: 20
---

# 7.2 五级流水 RISC-V 处理器 / A Five-Stage Pipelined RISC-V Processor

> 一句话中文导语：把第 7.1 章的模拟器"翻译"成电路——用五级流水线实现同样的架构状态，并用 difftest 逐条对拍。
> One-sentence English lead: Translate the simulator of Chapter 7.1 into hardware — implement the same architectural state as a five-stage pipeline and verify it instruction by instruction with difftest.

## Abstract

This chapter turns the ISA simulator into hardware. We design a five-stage pipeline (IF/ID/EX/MEM/WB) for an RV32I subset, mirroring the YSYX project known as NPC. We specify the pipeline registers, the decode unit with immediate generation, the ALU, and a compact control unit. We then implement the two essential hazard mechanisms: forwarding (with the load-use stall as its unavoidable exception) and branch flushing, resolved in the EX stage with an assume-not-taken policy. A complete, synthesizable Verilog skeleton is provided together with its simulation setup under Verilator, and we explain how to connect difftest from Chapter 7.1 to find bugs within one instruction of their occurrence.

## 1. 从单周期到五级流水 / From Single-Cycle to Five-Stage

第 3.3 章的单周期处理器"一条指令一个周期"，时钟周期被最长路径（load）锁定，性能浪费严重。第 4.2 章学过：把指令执行拆成 **IF（取指）/ID（译码）/EX（执行）/MEM（访存）/WB（写回）** 五段，中间用**流水线寄存器**隔开，理想情况下每周期完成一条指令。

一生一芯把这条"写自己的流水线处理器"的路线称为 **NPC**。设计顺序建议如下：

| 步骤 | 内容 | 对应工具/产物 |
| --- | --- | --- |
| 1 | 定接口：PC、指令/数据存储器接口、外部信号 | 模块声明 |
| 2 | 画数据通路：五段各自做什么、数据怎么流 | 通路图 |
| 3 | 定控制信号表 | 真值表（本章表 1） |
| 4 | 写冒险处理：转发 / 停顿 / 冲刷 | 冒险单元 |
| 5 | Verilator 仿真 + difftest 对拍 | 测试环境 |

本文实现 RV32I 子集：`lui/auipc/addi/add/sub/and/or/xor/lw/sw/beq/jal`（`jalr` 留作练习）。分支在 **EX 段解决**，策略"**预测不跳**"：跳转成立则冲刷 IF/ID 两条。

## 2. 控制信号与数据通路 / Control Signals & Datapath

控制单元输出五组信号：

| 信号 | 含义 | 由哪些指令置 1 |
| --- | --- | --- |
| `reg_write` | 写回寄存器堆 | lui/auipc/addi/add/sub/and/or/xor/lw/jal |
| `alu_src` | ALU 第二操作数取立即数 | lui/auipc/addi/lw/sw/jal |
| `mem_re` / `mem_we` | 数据存储器读/写 | lw / sw |
| `branch` | 分支指令 | beq |
| `jump` | 无条件跳转 | jal |
| `alu_op` | ALU 运算选择 | 按指令译码 |

数据通路的每个流水线寄存器（IF/ID、ID/EX、EX/MEM、MEM/WB）都携带"数据 + 控制"两部分，控制信号与数据**同步流动**，到哪一级用哪一级。

## 3. 冒险处理：转发、停顿与冲刷 / Hazards: Forwarding, Stall & Flush

**数据冒险（转发）**：EX 段的两个 ALU 源，优先取"更新鲜"的结果——来自 EX/MEM（EX 段刚算完）或 MEM/WB（上一段写回）。按优先级：

```text
ForwardA = (EX/MEM 写回 && EX/MEM.rd != x0 && EX/MEM.rd == ID/EX.rs1) ? EX/MEM.ALU结果
         : (MEM/WB 写回 && MEM/WB.rd != x0 && MEM/WB.rd == ID/EX.rs1) ? MEM/WB.结果
         : ID/EX.rs1值
```

**load-use 停顿**：若 EX 段正在执行 `lw` 且目标寄存器正是 ID 段要读的源，转发"来不及"（数据要到 MEM 段末才拿到），必须**停顿一拍**：冻结 PC 与 IF/ID，向 ID/EX 插入气泡。

**控制冒险（冲刷）**：`beq` 在 EX 段算出跳转方向。若成立（`branch && rs1v == rs2v`），把 IF/ID、ID/EX 两条清成气泡，PC 指向 `PC + 立即数`；否则继续 `PC + 4`。

## 4. 完整可综合骨架 / A Complete Synthesizable Skeleton

下面是教学版五级流水核心（约 170 行，可直接在 iverilog/Verilator 下仿真；存储器模型用组合读的同步写，见注释）：

```verilog
// rv32i_5stage.v —— 五级流水 RV32I 子集（教学版）
// 支持: lui, auipc, addi, add, sub, and, or, xor, lw, sw, beq, jal
module rv32i_core #(parameter PC_INIT = 32'h0000_0000) (
  input  wire        clk,
  input  wire        rst,
  output wire [31:0] imem_addr,          // 指令存储器地址（字节寻址）
  input  wire [31:0] imem_rdata,         // 指令存储器读出（组合读）
  output wire [31:0] dmem_addr,
  output wire [3:0]  dmem_wmask,
  output wire [31:0] dmem_wdata,
  input  wire [31:0] dmem_rdata
);
  // ---------- 控制信号编码 ----------
  localparam ALU_ADD=4'd0, ALU_SUB=4'd1, ALU_AND=4'd2, ALU_OR=4'd3,
             ALU_XOR=4'd4, ALU_SLT=4'd5, ALU_PASS_B=4'd6, ALU_PASS_A=4'd7;

  // ---------- IF 段 ----------
  reg  [31:0] pc;
  wire [31:0] pc_plus4 = pc + 32'd4;
  wire [31:0] pc_branch = id_ex_pc + id_ex_imm;   // 分支目标
  wire [31:0] pc_next   = id_ex_branch_taken ? pc_branch : pc_plus4;
  assign imem_addr = pc;
  wire [31:0] if_instr = imem_rdata;

  // ---------- 流水线寄存器 ----------
  reg [31:0] if_id_instr, if_id_pc;
  reg [31:0] id_ex_pc, id_ex_rs1v, id_ex_rs2v, id_ex_imm;
  reg [4:0]  id_ex_rd, id_ex_rs1, id_ex_rs2;
  reg [3:0]  id_ex_alu_op;
  reg        id_ex_reg_wr, id_ex_alu_src, id_ex_mem_re, id_ex_mem_we,
             id_ex_branch, id_ex_jump;
  reg [31:0] ex_mem_alu, ex_mem_wdata;
  reg [4:0]  ex_mem_rd;
  reg        ex_mem_reg_wr, ex_mem_mem_re, ex_mem_mem_we;
  reg [31:0] mem_wb_val;
  reg [4:0]  mem_wb_rd;
  reg        mem_wb_reg_wr;

  // ---------- ID 段：译码 ----------
  wire [6:0] opcode = if_id_instr[6:0];
  wire [4:0] rd  = if_id_instr[11:7];
  wire [4:0] rs1 = if_id_instr[19:15];
  wire [4:0] rs2 = if_id_instr[24:20];
  wire [2:0] f3  = if_id_instr[14:12];
  wire [6:0] f7  = if_id_instr[31:25];
  wire [11:0] i_imm = if_id_instr[31:20];
  wire [31:0] sext_i = {{20{i_imm[11]}}, i_imm};
  wire [31:0] sext_s = {{20{f7[6]}}, f7, if_id_instr[11:7]};
  wire [31:0] b_imm  = {{20{if_id_instr[31]}}, if_id_instr[7],
                        if_id_instr[30:25], if_id_instr[11:8], 1'b0};
  wire [31:0] j_imm  = {{12{if_id_instr[31]}}, if_id_instr[19:12],
                        if_id_instr[20], if_id_instr[30:21], 1'b0};
  wire [31:0] u_imm  = {if_id_instr[31:12], 12'b0};

  reg        id_reg_wr, id_alu_src, id_mem_re, id_mem_we, id_branch, id_jump;
  reg [3:0]  id_alu_op;
  reg [31:0] id_imm_sel;
  always @(*) begin
    id_reg_wr=0; id_alu_src=0; id_mem_re=0; id_mem_we=0; id_branch=0; id_jump=0;
    id_alu_op=ALU_ADD; id_imm_sel=sext_i;
    case (opcode)
      7'b0110111: begin id_reg_wr=1; id_alu_src=1; id_imm_sel=u_imm; id_alu_op=ALU_PASS_B; end // lui
      7'b0010111: begin id_reg_wr=1; id_alu_src=1; id_imm_sel=u_imm; id_alu_op=ALU_PASS_A; end // auipc
      7'b0010011: begin id_reg_wr=1; id_alu_src=1; id_imm_sel=sext_i; id_alu_op=ALU_ADD; end // addi
      7'b0110011: begin
        id_reg_wr=1;
        case (f3)
          3'b000: id_alu_op = f7[5] ? ALU_SUB : ALU_ADD;   // sub / add
          3'b111: id_alu_op = ALU_AND;
          3'b110: id_alu_op = ALU_OR;
          3'b100: id_alu_op = ALU_XOR;
          default: id_alu_op = ALU_ADD;
        endcase
      end
      7'b0000011: begin id_reg_wr=1; id_alu_src=1; id_mem_re=1; id_imm_sel=sext_i; end // lw
      7'b0100011: begin id_alu_src=1; id_mem_we=1; id_imm_sel=sext_s; end              // sw
      7'b1100011: begin id_branch=1; id_alu_op=ALU_SUB; end                             // beq
      7'b1101111: begin id_reg_wr=1; id_jump=1; id_imm_sel=j_imm; id_alu_op=ALU_PASS_B; end // jal
      default: ;
    endcase
  end

  // ---------- 冒险检测：load-use 停顿 + 分支冲刷 ----------
  wire load_use = ex_mem_mem_re && ex_mem_rd != 5'd0 &&
                  (ex_mem_rd == rs1 || ex_mem_rd == rs2);
  wire stall = load_use;
  wire id_ex_branch_taken;   // 在 EX 段计算（见下）
  wire flush = id_ex_branch_taken;

  // ---------- 寄存器堆（同步写、异步读） ----------
  reg [31:0] rf [0:31];
  integer i;
  wire [31:0] rd1 = rf[rs1];
  wire [31:0] rd2 = rf[rs2];
  wire [31:0] wb_val = mem_wb_val;
  always @(posedge clk) begin
    if (mem_wb_reg_wr && mem_wb_rd != 5'd0) rf[mem_wb_rd] <= wb_val;
  end

  // ---------- 转发单元 ----------
  wire ex_fwd_a = ex_mem_reg_wr && ex_mem_rd != 5'd0 && ex_mem_rd == id_ex_rs1;
  wire wb_fwd_a = mem_wb_reg_wr && mem_wb_rd != 5'd0 && mem_wb_rd == id_ex_rs1;
  wire ex_fwd_b = ex_mem_reg_wr && ex_mem_rd != 5'd0 && ex_mem_rd == id_ex_rs2;
  wire wb_fwd_b = mem_wb_reg_wr && mem_wb_rd != 5'd0 && mem_wb_rd == id_ex_rs2;
  wire [31:0] alu_a = ex_fwd_a ? ex_mem_alu : (wb_fwd_a ? mem_wb_val : id_ex_rs1v);
  wire [31:0] alu_b = ex_fwd_b ? ex_mem_alu : (wb_fwd_b ? mem_wb_val : id_ex_rs2v);
  wire [31:0] alu_b_in = id_ex_alu_src ? id_ex_imm : alu_b;

  // ---------- EX 段：ALU + 分支判定 ----------
  reg [31:0] alu_out;
  always @(*) begin
    case (id_ex_alu_op)
      ALU_ADD:    alu_out = alu_a + alu_b_in;
      ALU_SUB:    alu_out = alu_a - alu_b_in;
      ALU_AND:    alu_out = alu_a & alu_b_in;
      ALU_OR:     alu_out = alu_a | alu_b_in;
      ALU_XOR:    alu_out = alu_a ^ alu_b_in;
      ALU_PASS_B: alu_out = alu_b_in;
      ALU_PASS_A: alu_out = alu_a + id_ex_pc;   // auipc 专用
      default:    alu_out = alu_a + alu_b_in;
    endcase
  end
  assign id_ex_branch_taken = id_ex_branch && (alu_a == alu_b);

  // ---------- MEM 段 ----------
  assign dmem_addr  = ex_mem_alu;
  assign dmem_wmask = ex_mem_mem_we ? 4'b1111 : 4'b0000;
  assign dmem_wdata = ex_mem_wdata;

  // ---------- 逐级推进 ----------
  always @(posedge clk) begin
    if (rst) begin
      pc <= PC_INIT;
      if_id_instr <= 32'h0000_0013;   // 气泡 = addi x0,x0,0
      id_ex_reg_wr <= 0; id_ex_branch <= 0; id_ex_jump <= 0;
      id_ex_mem_re <= 0; id_ex_mem_we <= 0;
      ex_mem_reg_wr <= 0; ex_mem_mem_re <= 0; ex_mem_mem_we <= 0;
      mem_wb_reg_wr <= 0;
    end else begin
      // ---- 各级更新（stall/flush 优先）----
      pc <= flush ? pc_branch : (stall ? pc : pc_plus4);

      if (flush || stall) begin
        if_id_instr <= 32'h0000_0013;                 // 插入气泡
      end else begin
        if_id_instr <= if_instr;
        if_id_pc    <= pc;
      end

      if (flush) begin
        id_ex_reg_wr <= 0; id_ex_branch <= 0; id_ex_jump <= 0;
        id_ex_mem_re <= 0; id_ex_mem_we <= 0;          // 气泡冲刷
      end else if (!stall) begin
        id_ex_pc    <= if_id_pc;
        id_ex_rs1v  <= rd1;
        id_ex_rs2v  <= rd2;
        id_ex_imm   <= id_imm_sel;
        id_ex_rd    <= rd;
        id_ex_rs1   <= rs1;                       // 转发比较用
        id_ex_rs2   <= rs2;
        id_ex_alu_op <= id_alu_op;
        id_ex_reg_wr <= id_reg_wr; id_ex_alu_src <= id_alu_src;
        id_ex_mem_re <= id_mem_re; id_ex_mem_we <= id_mem_we;
        id_ex_branch <= id_branch; id_ex_jump  <= id_jump;
      end

      ex_mem_alu    <= id_ex_jump ? id_ex_pc + 32'd4 : alu_out;  // jal 返回地址
      ex_mem_wdata  <= alu_b;
      ex_mem_rd     <= id_ex_rd;
      ex_mem_reg_wr <= id_ex_reg_wr; ex_mem_mem_re <= id_ex_mem_re;
      ex_mem_mem_we <= id_ex_mem_we;

      mem_wb_val    <= ex_mem_mem_re ? dmem_rdata : ex_mem_alu;
      mem_wb_rd     <= ex_mem_rd;
      mem_wb_reg_wr <= ex_mem_reg_wr;
    end
  end
endmodule
```

运行方式：用 Verilator 仿真（见 5.4 章工作流）：

```bash
verilator --binary -Wall --trace rv32i_5stage.v tb_core.cpp
./obj_dir/Vrv32i_core
```

设计要点自查清单：

1. **气泡指令** `0x00000013` 即 `addi x0,x0,0`——写 x0 无效，是天然的 NOP；
2. **stall 时冻结 PC 与 IF/ID**，但 EX/MEM/WB 必须照常推进（否则停摆）；
3. **jal 的返回地址**在 EX 段就绪（`PC+4`），与 ALU 结果二选一写回；
4. 转发优先级 EX/MEM > MEM/WB，因为 EX/MEM 的结果更新。

## 5. 与 difftest 对拍 / Hooking Up difftest

把第 7.1 章的模拟器变成"黄金参考"，逐条对拍（伪代码）：

```text
每个周期结束时，若 DUT（你的 RTL）提交了一条指令：
    ref.step()                      # 参考模拟器执行同一条指令
    assert(dut.pc == ref.pc)        # 架构状态逐项比对
    assert(dut.reg[1..31] == ref.reg[1..31])
```

流水线的"提交"时刻是 **WB 段写寄存器堆**（配合"在 MEM 段才提交的写内存"）。比对时**跳过气泡周期**。任何一个转发/停顿/冲刷 bug，都会在 bug 生效的那条指令上立刻暴露——这正是第 7.1 章强调的"错误即停"。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 流水线寄存器 | Pipeline register | 各级之间的数据+控制信号暂存器 |
| 转发 | Forwarding / bypass | 把新结果直接旁路给 ALU 输入 |
| load-use 冒险 | Load-use hazard | lw 数据晚到、必须停顿一拍的情形 |
| 气泡 | Bubble | 插入流水线的空操作 |
| 冲刷 | Flush | 丢弃已取入的错误路径指令 |
| 分支目标 | Branch target | PC + 符号扩展后的分支立即数 |
| 控制信号 | Control signal | 决定数据通路行为的信号组 |
| 提交 | Commit | 结果成为架构可见状态的时刻 |
| 对拍 | Differential checking | 与参考模型逐条比对状态 |
| 预测不跳 | Assume-not-taken | 默认顺序取指、跳转成立再冲刷 |

## 实例 / Examples

实例代码即第 4 节的完整骨架 `rv32i_5stage.v`。配套最小 C++ 测试主程序（Verilator）：

```cpp
// tb_core.cpp —— 与 rv32i_5stage.v 配套的 Verilator 主程序（教学版）
#include "Vrv32i_core.h"
#include "verilated.h"
int main(int argc, char** argv) {
  Verilated::commandArgs(argc, argv);
  Vrv32i_core* dut = new Vrv32i_core;
  for (int c = 0; c < 200; c++) {
    dut->clk = 0; dut->eval();
    dut->clk = 1; dut->eval();   // 一个时钟周期
    if (Verilated::gotFinish()) break;
  }
  dut->final();
  return 0;
}
```

运行方式：`verilator --binary -Wall -Wno-fatal rv32i_5stage.v tb_core.cpp && ./obj_dir/Vrv32i_core`

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：RISC-V Instruction Set Manual（第 2 章 RV32I）与一生一芯 NPC 讲义
- 出处 / Source：riscv.org；https://ysyx.oscc.cc/

### 背景 / Background
处理器实现的第一步是把 ISA 规范逐字变成数据通路与控制逻辑。RISC-V 定长 32 位、五种立即数格式的规整设计，使"译码电路"比 x86 简洁一个数量级——这正是教学处理器都选择 RISC-V 的原因。

### 核心方法 / Key Ideas
NPC 路线强调"最小可用核 + 逐级增强"：先跑通无冒险版本，再加转发、停顿、冲刷，每一步都与参考模拟器对拍，保证任何时刻系统都处于"可运行"状态。

### 结论 / Conclusions
一个支持十余条指令的五级流水核，配合 difftest，是本科生可在一个学期内完成并真正理解的工作量——它浓缩了模块 03/04 的全部核心概念。

### 对学习的启示 / Takeaways
"先能跑、再优化、每步对拍"是硬件工程的通用节奏。不要试图一次写出"完美流水线"——分段验证是唯一可行路径。

## 练习 / Exercises

1. （基础）画出本章流水线在 `addi x1,x2,3` 后紧跟 `add x3,x1,x4` 时的转发路径（标明 mux 选择）。
2. （进阶）补上 `jalr x1, 0(x2)`：需要改哪些段？返回地址如何算？写出新增控制信号与通路修改。
3. （进阶）当前分支预测"不跳"。若改为"后向分支预测跳转"（BTB 思想），`beq` 循环程序的平均 CPI 从多少降到多少？用第 4.6 章方法量化。
4. （思考）为什么 `lw` 后跟使用其目标的指令必须停顿，而 `add` 后跟使用其目标的指令不必？从"数据何时就绪"的角度解释。

## 参考资料 / References

1. Waterman, A. et al. *The RISC-V Instruction Set Manual, Volume I*. （第 2 章 RV32I）
2. 一生一芯 NPC 讲义 — https://ysyx.oscc.cc/
3. Hennessy, J. L., & Patterson, D. A. *Computer Organization and Design, RISC-V Edition*. Morgan Kaufmann.（第 4 章流水线与冒险）
4. Smith, J. E., & Pleszkun, A. R. "Implementing Precise Interrupts in Pipelined Processors." *IEEE Trans. Computers*, 1988.（精确异常，进阶阅读）
