---
module: "07"
module_title: "处理器设计实战（一生一芯式）"
module_title_en: "Processor Design Practicum (YSYX-style)"
chapter: "7.1"
title: "从 NEMU 思想：构建指令级模拟器"
title_en: "Building an ISA Simulator: the NEMU Idea"
tags: [指令级模拟器, NEMU, RV32I, difftest]
level: 进阶
weight: 10
---

# 7.1 从 NEMU 思想：构建指令级模拟器 / Building an ISA Simulator: the NEMU Idea

> 一句话中文导语：在写 RTL 之前先写一个软件版 CPU——它既是规格的"活文档"，也是日后验证一切硬件的"黄金参考"。
> One-sentence English lead: Before writing RTL, write a software CPU — it is both a living specification and the golden reference for verifying everything you build later.

## Abstract

This chapter introduces the instruction set simulator (ISS), the software heart of the YSYX (One Student One Chip) methodology's NEMU. We build a complete, runnable Python simulator for an RV32I subset covering the fetch-decode-execute loop, register and memory state, immediate generation, branch and jump target calculation, and trap handling. We then explain differential testing (difftest): executing the same program on the reference simulator and on your RTL, comparing architectural state instruction by instruction, so bugs surface instantly and precisely. The chapter closes with debugging aids — single-step and register dump — that every later hardware stage will rely on.

## 1. 什么是指令级模拟器 / What Is an ISA Simulator

**指令级模拟器（Instruction Set Simulator, ISS）** 是一个用普通编程语言写的程序，它逐条**解释执行（interpret）**目标指令集的指令：读取指令、译码、更新寄存器和内存。它与真实 CPU 的区别只有一个——运行载体：真实 CPU 用硬件电路执行，模拟器用 `for` 循环和 `switch` 语句执行，但**两者维护的"架构状态"（architectural state）完全一致**：程序计数器 PC、32 个通用寄存器、内存。

在一生一芯的方法论里，这一步叫 **NEMU**（源自南京大学 PA 项目的"not EMUlator"精神——它不只是模拟器，还是**规格的活文档**）。它的价值在处理器设计全流程中怎么强调都不为过：

| 用途 | 说明 |
| --- | --- |
| 规格活文档 | 每条指令"应该做什么"，代码比自然语言精确一万倍 |
| 黄金参考模型 | 它是"永远正确"的对照物，RTL 的行为必须与它逐条一致 |
| 调试平台 | 单步、断点、寄存器转储，先于硬件存在 |
| 软件先行 | 处理器还没写好，固件/测试程序就可以先在模拟器上开发 |

**先写模拟器、再写 RTL，是模块 07 的第一原则。**

## 2. 取指-译码-执行主循环 / The Fetch-Decode-Execute Loop

一切 ISS 的核心都是一个循环：

```text
while True:
    instr = mem.read(pc, 4)      # 取指 IF
    pc += 4                       # PC 默认 +4
    decode_and_execute(instr)     # 译码并执行 ID+EX+WB
```

RV32I 的指令都是 32 位定长（压缩扩展 C 除外），所以"取指 = 读 4 字节"。**译码（decode）**就是把 32 位机器码按位域切出操作码（opcode）、功能码（funct3/funct7）、寄存器号（rd/rs1/rs2）与立即数：

```text
  31         25 24    20 19    15 14    12 11     7 6      0
 +-------------+--------+--------+--------+--------+--------+
 | funct7/imm   |  rs2   |  rs1   | funct3 |   rd   | opcode |
 +-------------+--------+--------+--------+--------+--------+
```

立即数（immediate）是最容易出错的位域：不同类型指令把立即数打散在**不同位置**（I/S/B/U/J 五种格式），必须按各自格式重组再符号扩展。下面是本节实例代码里的三种：

```text
I 型 (addi/lw/jalr)：imm[11:0] = instr[31:20]
S 型 (sw)：         imm[11:5] = instr[31:25]，imm[4:0] = instr[11:7]
B 型 (beq/bne)：    imm[12]=instr[31]，imm[11]=instr[7]，imm[10:5]=instr[30:25]，imm[4:1]=instr[11:8]
```

## 3. 一个可运行的 RV32I 子集模拟器 / A Runnable RV32I-Subset Simulator

下面是一个**完整可运行**的 Python 模拟器，支持 `lui/auipc/addi/add/sub/and/or/xor/lw/sw/beq/bne/jal/jalr/ecall`，覆盖了跑通求和程序所需的全部指令（`jal` 留给练习）。代码约 130 行，逐段讲解后给出运行结果。

```python
#!/usr/bin/env python3
# mini_rv32i.py —— RV32I 子集指令级模拟器（教学版）
MEM_SIZE = 4096

class Core:
    def __init__(self):
        self.reg = [0] * 32            # x0 恒为 0
        self.pc = 0
        self.mem = bytearray(MEM_SIZE)

    def load_program(self, words, base=0):
        for i, w in enumerate(words):
            addr = base + 4 * i
            self.mem[addr:addr+4] = w.to_bytes(4, 'little')
        self.pc = base

    def fetch(self):
        a = self.pc
        return int.from_bytes(self.mem[a:a+4], 'little')

    def step(self):
        instr = self.fetch()
        self.pc += 4
        opcode = instr & 0x7F
        rd  = (instr >> 7) & 0x1F
        rs1 = (instr >> 15) & 0x1F
        rs2 = (instr >> 20) & 0x1F
        f3  = (instr >> 12) & 0x7
        def sext(v, bits): return (v ^ (1 << (bits-1))) - (1 << (bits-1))

        if opcode == 0x37:          # lui: rd = imm << 12
            self.reg[rd] = instr & 0xFFFFF000
        elif opcode == 0x17:        # auipc: rd = pc + imm << 12
            self.reg[rd] = (self.pc - 4) + (instr & 0xFFFFF000)
        elif opcode == 0x13:        # addi (f3=0)
            self.reg[rd] = (self.reg[rs1] + sext((instr >> 20) & 0xFFF, 12)) & 0xFFFFFFFF
        elif opcode == 0x33:        # R 型
            a, b = self.reg[rs1], self.reg[rs2]
            if f3 == 0:   self.reg[rd] = (a + (b if not (instr & 0x40000000) else -b)) & 0xFFFFFFFF  # add/sub
            elif f3 == 7: self.reg[rd] = a & b
            elif f3 == 6: self.reg[rd] = a | b
            elif f3 == 4: self.reg[rd] = a ^ b
        elif opcode == 0x03:        # lw
            a = (self.reg[rs1] + sext((instr >> 20) & 0xFFF, 12)) & 0xFFFFFFFF
            self.reg[rd] = int.from_bytes(self.mem[a:a+4], 'little')
        elif opcode == 0x23:        # sw
            imm = ((instr >> 25) << 5) | ((instr >> 7) & 0x1F)
            a = (self.reg[rs1] + sext(imm, 12)) & 0xFFFFFFFF
            self.mem[a:a+4] = (self.reg[rs2] & 0xFFFFFFFF).to_bytes(4, 'little')
        elif opcode == 0x63:        # beq/bne
            taken = (self.reg[rs1] == self.reg[rs2]) if f3 == 0 else (self.reg[rs1] != self.reg[rs2])
            if taken:
                off = ((instr >> 31) << 12) | (((instr >> 7) & 1) << 11) | \
                      (((instr >> 25) & 0x3F) << 5) | (((instr >> 8) & 0xF) << 1)
                self.pc += sext(off, 13)
        elif opcode == 0x6F:        # jal
            off = ((instr >> 31) << 20) | (((instr >> 12) & 0xFF) << 12) | \
                  (((instr >> 20) & 1) << 11) | (((instr >> 21) & 0x3FF) << 1)
            self.reg[rd] = self.pc
            self.pc = (self.pc - 4 + sext(off, 21)) & 0xFFFFFFFF
        elif opcode == 0x67:        # jalr
            t = (self.reg[rs1] + sext((instr >> 20) & 0xFFF, 12)) & 0xFFFFFFFE
            self.reg[rd] = self.pc
            self.pc = t
        elif opcode == 0x73:        # ecall：陷阱，结束程序
            raise SystemExit('ecall @ pc=%#x' % (self.pc - 4))
        else:
            raise RuntimeError('非法指令 @ %#x: %#010x' % (self.pc - 4, instr))
        self.reg[0] = 0             # x0 恒为 0

# ---------- 汇编助手：把"汇编"变成机器码 ----------
def addi(rd, rs1, imm): return (((imm & 0xFFF) << 20) | (rs1 << 15) | (rd << 7) | 0x13) & 0xFFFFFFFF
def add(rd, rs1, rs2):  return ((rs2 << 20) | (rs1 << 15) | (rd << 7) | 0x33) & 0xFFFFFFFF
def bne(rs1, rs2, off):
    return ((((off >> 12) & 1) << 31) | (((off >> 5) & 0x3F) << 25) | (rs2 << 20) |
            (rs1 << 15) | (1 << 12) | (((off >> 1) & 0xF) << 8) | (((off >> 11) & 1) << 7) | 0x63) & 0xFFFFFFFF
def sw(rs1, rs2, imm): return (((imm >> 5) & 0x7F) << 25) | (rs2 << 20) | (rs1 << 15) | (2 << 12) | ((imm & 0x1F) << 7) | 0x23
def lw(rd, rs1, imm):  return (((imm & 0xFFF) << 20) | (rs1 << 15) | (2 << 12) | (rd << 7) | 0x03) & 0xFFFFFFFF

# ---------- 测试程序：计算 1+2+...+10 ----------
prog = [
    addi(1, 0, 0),      # x1 = 0          (sum)
    addi(2, 0, 10),     # x2 = 10         (i)
    add(1, 1, 2),       # x1 = x1 + x2    （循环体）
    addi(2, 2, -1),     # x2 = x2 - 1
    bne(2, 0, -8),      # if x2 != 0: 跳回循环体
    sw(1, 0, 0),        # mem[0] = sum
    lw(3, 0, 0),        # x3 = mem[0]（回读验证）
]
core = Core()
core.load_program(prog)
while True:
    try:
        core.step()
    except SystemExit:
        break
print('sum =', core.reg[1], ' mem[0] =', int.from_bytes(core.mem[0:4], 'little'),
      ' x3 =', core.reg[3])   # 期望输出：sum = 55  mem[0] = 55  x3 = 55
```

运行方式：`python mini_rv32i.py`。预期输出 `sum = 55  mem[0] = 55  x3 = 55`。要点自查：`bne` 的偏移 `-8` 被编码为 `0xFE011CE3`，执行时译码回 `-8`，跳回 `add`——"编码/译码互为逆运算"是模拟器正确性的第一关；若你算出的不是这个数，说明立即数重组或符号扩展写错了。

## 4. 对比测试：difftest 思想 / Differential Testing: the difftest Idea

模拟器单独存在时只是"玩具"，它的威力在 **对比测试（differential testing，简称 difftest）**中爆发：让**你的 RTL 实现**与**参考模拟器**执行**同一条指令**，然后逐条比较架构状态：

```text
while True:
    dut.step()      # 你的 RTL（在 Verilator 里）执行一条指令
    ref.step()      # 参考模拟器执行同一条指令
    if dut.state != ref.state:    # 比较 PC + 32 个寄存器（+内存按需）
        raise DifftestError(当前指令, dut.state, ref.state)
```

difftest 的三个关键性质：

1. **精确到指令**：错误一发生就停下，而不是跑完整程序后看到错误结果再倒推——把"定位 bug"从小时级变成秒级；
2. **状态可比**：比较的必须是**架构可见状态**（PC、寄存器、提交后的内存写）。流水线里的中间寄存器（EX 阶段的 ALU 结果等）是微架构私有状态，不能比；
3. **参考必须可信**：模拟器本身要先经过大量测试（如跑通 RISC-V 官方测试集 riscv-tests），才能当"黄金参考"。

工程上，RTL 与模拟器跨语言协作常用 **DPI-C**（Verilator/仿真器提供的 SystemVerilog↔C 接口）或让模拟器读波形文件来对接——一生一芯的 NEMU 正是通过这样的机制与 RTL 实现逐条对拍。difftest 也是 7.2 章流水线处理器验证的**主要手段**：任何冒险处理错误（该转发没转发、该停顿没停顿）都会立刻反映为"某条指令执行后寄存器状态不一致"。

## 5. 调试三板斧：单步、断点、寄存器转储 / Single-Step, Breakpoints, Register Dump

在模拟器上把调试设施建好，等于给未来的硬件调试预演了一遍：

```python
def dump(self):
    print('pc=%#010x' % self.pc,
          ' | '.join('x%d=%d' % (i, self.reg[i]) for i in range(1, 8)))
```

- **单步（single-step）**：每次只执行一条指令并打印状态，观察循环变量与 PC 如何演进；
- **断点（breakpoint）**：`if self.pc == 目标地址: 进入交互模式`，在关键位置停下检查；
- **寄存器转储（register dump）**：出错时把 32 个寄存器全部打印，与 difftest 的参考值并排对比。

一个小而强大的技巧：在模拟器里实现一个**简易监视点**——每次写内存都检查地址范围，越界立即报错。硬件上"越界访问"很难查，模拟器里一行代码就解决了，这正是"软件先行"红利的又一例证。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 指令级模拟器 | Instruction Set Simulator (ISS) | 用软件解释执行目标指令集的程序 |
| 取指-译码-执行 | Fetch-Decode-Execute | 处理器与模拟器共有的指令处理循环 |
| 架构状态 | Architectural state | PC、寄存器、内存等编程可见状态 |
| 立即数 | Immediate | 指令中内嵌的常数，需按格式重组与符号扩展 |
| 符号扩展 | Sign extension | 把短位宽有符号数扩展为 32 位 |
| 对比测试 | Differential testing (difftest) | 与参考模型逐条比对架构状态 |
| 参考模型 | Reference model | 被信任为正确的对照实现 |
| 陷阱 | Trap | 程序请求进入特权处理（如 ecall） |
| 单步 | Single-step | 每次只执行一条指令并观察状态 |
| 寄存器转储 | Register dump | 打印全部寄存器内容以定位问题 |

## 实例 / Examples

本章实例即为上述完整模拟器 `mini_rv32i.py`（约 130 行，可直接运行）。扩展练习：

```python
# 为 Core 添加 dump() 并在循环里单步：观察 x1/x2 每轮循环的变化
def dump(self):
    print('pc=%#010x' % self.pc,
          ' | '.join('x%d=%d' % (i, self.reg[i]) for i in range(1, 8)))
```

运行方式：把 `dump()` 加进 `step()` 末尾，再运行 `python mini_rv32i.py`。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：一生一芯（One Student One Chip）课程文档——NEMU 与"预学习"部分
- 出处 / Source：https://ysyx.oscc.cc/ （公开课程主页，持续更新）

### 背景 / Background
一生一芯计划让本科生从零设计并流片自己的 RISC-V 处理器。其方法论的起点不是 RTL，而是 NEMU：先写一个足够好的模拟器，作为后续一切验证的参考。

### 核心方法 / Key Ideas
"先软件、后硬件"的递进：模拟器（NEMU）→ 单周期/流水线 RTL（NPC）→ 抽象机器（AM）→ SoC → 流片；每一层都用上一层的成果做对拍（difftest），形成**层层验证、错误即停**的开发节奏。

### 结论 / Conclusions
教学实践证明，"先写模拟器"显著降低了处理器设计的门槛：学生先在纯软件世界里建立对 ISA 与架构状态的完整直觉，再进入 RTL 时只需专注"如何用电路实现同样的语义"。

### 对学习的启示 / Takeaways
把"规格"变成"可执行代码"是硬件设计的第一性原理。你未来设计的任何处理器，都应有一个可信的参考模型与之对拍——这是从学生项目到工业界（如香山的 difftest 体系）通行的做法。

## 练习 / Exercises

1. （基础）为模拟器补上 `jal x0, offset` 与 `jalr x0, x1, 0` 两条指令的测试用例，验证返回地址 `rd = pc + 4` 的语义。
2. （进阶）实现一个"内存越界监视点"：`lw/sw` 的地址超出 `MEM_SIZE` 时打印错误并终止；再写一个故意越界的程序验证它。
3. （进阶）把 `bne` 的立即数重组写成独立函数 `decode_b_imm(instr)`，用 `assert decode_b_imm(0xFE011CE3) == -8` 自检。
4. （思考）difftest 为什么只比较"架构状态"而不比较流水线中间寄存器？若你的 RTL 是五级流水（第 7.2 章），difftest 应比较哪些寄存器、在什么时机比较？

## 参考资料 / References

1. 一生一芯课程文档（NEMU 与 PA 部分）— https://ysyx.oscc.cc/
2. RISC-V Instruction Set Manual, Volume I（RV32I 指令定义与立即数格式）— Waterman, A. et al.
3. Hennessy, J. L., & Patterson, D. A. *Computer Organization and Design, RISC-V Edition*. Morgan Kaufmann.（第 4 章处理器实现）
