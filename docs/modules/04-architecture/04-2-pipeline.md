---
module: "04"
module_title: "计算机体系结构"
module_title_en: "Computer Architecture"
chapter: "4.2"
title: "流水线基础"
title_en: "Pipelining Fundamentals"
tags: [流水线, 冒险, 转发, 分支预测]
level: 进阶
weight: 20
---

# 4.2 流水线基础 / Pipelining Fundamentals

> 一句话中文导语：把一条指令拆成五级，让五条指令像洗衣服流水线一样重叠推进——本章教你理解吞吐率、冒险与转发这些"提速"背后的代价。
> One-sentence English lead: Split one instruction into five stages and overlap five instructions like a laundry line; this chapter teaches the throughput idea and the hazards, forwarding, and stalls that come with it.

## Abstract

This chapter introduces instruction pipelining as the first big step beyond the single-cycle processor. We build the classic five-stage pipeline (IF/ID/EX/MEM/WB) and its pipeline registers, then derive why the ideal CPI approaches 1 and how speedup saturates. The three hazard classes — structural, data, and control — are defined, with forwarding to remove most data hazards and a one-cycle stall for load-use. We trace a small program cycle by cycle in a timing diagram, then discuss how pipeline depth trades off frequency against power and complexity. A short Python model estimates cycle counts for any given instruction sequence.

## 1. 洗衣服类比与吞吐率思想 / The Laundry Analogy and Throughput

流水线（pipeline）的思想，用一个生活场景就能说透。假设洗一桶衣服要四道工序：**洗（Wash）→ 烘（Dry）→ 叠（Fold）→ 收（Put away）**，每道 30 分钟。你有四桶衣服要洗。

- **串行做法**：一桶彻底洗完再洗下一桶。第一桶 2 小时，四桶共 **8 小时**。
- **流水线做法**：第一桶进了烘干机，洗衣机立刻开始洗第二桶；烘干机一空，第二桶立刻进去……四桶全部洗完只需 **2 + 3×0.5 = 3.5 小时**。

两者的关键区别在于：

- **单桶耗时（latency）没变**：每桶衣服从开始洗到收好，始终是 2 小时；
- **整体吞吐率（throughput）翻了近 4 倍**：流水线让"每 30 分钟就产出一桶"，而不是"每 2 小时产出一桶"。

处理器流水线是同一回事：把"执行一条指令"切成若干阶段（stage），让多条指令同时处于不同阶段。单条指令的延迟不变甚至略增，但**单位时间完成的指令数（吞吐率）大幅上升**。这正是流水线的本质：**用并行换取吞吐率，而不是缩短单条指令**。

## 2. 五级流水与流水线寄存器 / The Five-Stage Pipeline and Pipeline Registers

基于模块 03 的单周期处理器，把一条指令的执行切成五个大致等长的阶段，就得到经典的五级流水（five-stage pipeline）：

| 级 | 英文 | 做什么 |
| --- | --- | --- |
| IF | Instruction Fetch | 按 PC 取指令 |
| ID | Instruction Decode | 译码 + 读寄存器堆 |
| EX | Execute | ALU 运算 / 计算访存地址 |
| MEM | Memory Access | load/store 访问数据存储器 |
| WB | Write Back | 把结果写回寄存器堆 |

每一级之间插入一组**流水线寄存器**（pipeline register），把上一级的输出"截住"，作为下一级的输入。它们按所连接的两级命名：

```text
PC → [IF/ID] → [ID/EX] → [EX/MEM] → [MEM/WB] → 寄存器堆
```

这些寄存器是流水线的"货架"：每个时钟沿（clock edge），各阶段的结果被同时锁存、同时向前传一格。于是五条指令可以像洗衣服一样首尾相接，各自占据一个阶段。理想情况下，**每个时钟周期都有一条新指令进入 IF，也有一条指令离开 WB**——这就是下一节要算的 CPI=1。

## 3. 理想 CPI = 1 与加速比分析 / Ideal CPI = 1 and Speedup

**CPI**（Cycles Per Instruction，每条指令的平均时钟周期数）是衡量处理器效率的核心指标。单周期处理器每条指令固定 1 个长周期，但那个周期要长到足以装下最慢的指令，所以时钟频率很低。五级流水把周期切成 5 段，时钟可以快约 5 倍，且理想情况下**每个周期完成 1 条指令**，即 **CPI = 1**。

用公式看加速比。设流水有 `k` 级，共执行 `n` 条指令，每级耗时 `t`：

- 非流水总时间：`T_nonpipeline = n · k · t`（每条指令串行走完 k 级）；
- 流水总时间：`T_pipeline = k·t + (n−1)·t = (k + n − 1)·t`（第 1 条要充满 k 级，之后每周期再出一条）。

```text
加速比 = T_nonpipeline / T_pipeline = (n·k) / (k + n − 1)
```

当 `n` 远大于 `k` 时，加速比趋近于 `k`。也就是说，**五级流水理论上最多快 5 倍**。真实世界达不到 5 倍，原因就是下一节的主角——冒险（hazard），它们会在流水线里插入"气泡"（bubble，即空转一拍），让 CPI 从 1 往上抬。

## 4. 三类冒险 / The Three Hazard Classes

**冒险/冲突**（hazard）指流水线中"下一条指令不能按预期进入下一拍"的情况，分三类：

1. **结构冒险**（structural hazard）：硬件资源不够用，两条指令抢同一个部件。例如指令与数据共用一块存储器，IF 和 MEM 就会在同一周期打架。解决：把指令缓存与数据缓存分开（哈佛结构），或加资源。
2. **数据冒险**（data hazard）：后面的指令依赖前面指令尚未写回的结果。又分 RAW / WAR / WAW 三种（下一章详细展开），流水线里最常见、最致命的是 **RAW**（Read After Write，读到之前必须先写）。
3. **控制冒险**（control hazard）：分支/跳转改变了 PC，导致已经取进来的"顺序下一条"指令可能作废。

三类冒险的解决思路各不相同：结构冒险靠**加资源**，数据冒险靠**转发与停顿**，控制冒险靠**预测与冲刷**。下面两节逐个击破。

## 5. 数据冒险：转发与 load-use 停顿 / Data Hazards: Forwarding and the Load-Use Stall

看两条相邻指令：

```asm
add x1, x2, x3     # x1 = x2 + x3
sub x4, x1, x5     # x4 = x1 - x5  ← 需要 x1
```

`add` 在 EX 阶段就算出了 `x1`，但按寄存器堆的规则，它要到 WB 阶段才写回。而 `sub` 的 EX 阶段恰好在 `add` 的 WB **之前**到来——按"老老实实写回"的做法，`sub` 会读到旧的 `x1`，出错。

**转发**（forwarding，也称 bypass）的思路很直接：**结果一旦算出来，就绕过寄存器堆，直接送到需要它的地方**。具体做法是在 ALU 的输入端加多路选择器，把 `EX/MEM` 或 `MEM/WB` 流水线寄存器里的最新结果"旁路"回来：

```text
            ┌──────────────── 转发路径（EX/MEM → EX 输入）──┐
            │                                              │
[ID/EX] → ALU 输入选择 → ALU → [EX/MEM] → [MEM/WB] → 寄存器堆
            ▲                                              │
            └──────────────── 转发路径（MEM/WB → EX 输入）──┘
```

有了转发，绝大多数相邻 RAW 冒险都能零停顿解决。但有**一个例外**——**load-use 冒险**：

```asm
lw  x1, 0(x2)     # 从内存取 x1
add x3, x1, x4    # 立刻要用 x1
```

`lw` 的结果要等 **MEM 阶段结束**才拿到，而 `add` 的 EX 阶段恰好在 `lw` 的 MEM 阶段进行——转发"来得及算，来不及读内存"。因此处理器必须**停顿一拍**（插入一个气泡），把 `add` 的 EX 推迟到 `lw` 结果可用的下一个周期。这就是"转发解决不了的、必须停顿"的场景，下一节的时序图会清楚地看到这一拍。

## 6. 控制冒险：冲刷、延迟槽与静态预测 / Control Hazards: Flush, Delay Slots, and Static Prediction

分支（branch）是最麻烦的：在 EX 阶段才知道"跳不跳、跳到哪"，而 IF/ID 两级已经把后面两条指令取了进来。

- **冲刷（flush）**：一旦确定跳转，就把 IF/ID 里误取进来的指令替换成气泡（nop），代价是白等几拍。这是最朴素的做法。
- **分支延迟槽（branch delay slot）**：MIPS 的做法——规定"紧跟在分支后的那条指令**总是执行**"，把冲刷的浪费变成可用的工作，由编译器挑选一条与分支无关的指令填进去。
- **静态预测（static prediction）**：不做硬件猜测，只用固定规则。最常见的是**"预测不跳转"（predict not taken）**——顺序继续取指，若真跳转再冲刷；对"循环尾部的回跳"这类大概率跳转的分支，则可用**"向后跳转预测跳、向前跳转预测不跳"**的规则优化。

这些静态手段的精度有限。要更准，需要**动态分支预测**（根据历史行为猜测），那是 4.3 章 BTB、两位饱和计数器等机制的主场，这里先记住：**控制冒险的本质是"预测 + 猜错后恢复"**。

## 7. 流水线时序图 / The Pipeline Timing Diagram

用"每条指令一排、每个周期一列"的时序图，最能看清流水线的并行。理想情况下（无冒险），五条指令如此推进：

```text
        周期:   C1   C2   C3   C4   C5   C6   C7   C8   C9
I1 lw          IF   ID   EX   MEM  WB
I2 add              IF   ID   EX   MEM  WB
I3 sub                   IF   ID   EX   MEM  WB
I4 and                        IF   ID   EX   MEM  WB
I5 or                              IF   ID   EX   MEM  WB
```

从第 5 个周期起，每个周期都有一条指令离开 WB、一条新指令进入 IF——这就是稳态吞吐率。一旦插入停顿或冲刷，对角线上就会出现"空洞"（气泡）。第 8 节实例会把一个带 load-use 停顿与转发的真实程序，用这种表格逐周期推演一遍。

## 8. 流水深度：性能、功耗与复杂度的权衡 / Depth vs. Performance, Power, and Complexity

把流水线切得更细（更多级）看似能更快，其实是一个**有上限的权衡**：

- **收益**：每级做的事更少，关键路径（critical path）更短，时钟频率可以更高。
- **代价**：① 流水线寄存器更多，锁存延迟与面积上升；② 冒险产生的气泡占比更高（停顿与冲刷更贵）；③ 分支猜错的惩罚周期数变多；④ 时钟网络与寄存器翻转的功耗显著上升。

历史上 Intel 奔腾 4 的 NetBurst 微架构把流水线拉到惊人的 31 级，试图靠极高频率取胜，结果功耗爆炸、效率反而不如对手，成为"过度深流水"的著名教训。此后主流处理器多收敛在十几级。结论：**流水深度不是越深越好，而是在频率、功耗、冒险代价之间找平衡点**——这正是"量化设计"的思维，4.6 章会给出系统方法。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 流水线 | Pipeline | 重叠执行多条指令的技术 |
| 冒险/冲突 | Hazard | 流水线中阻止下一条指令执行的情况 |
| 转发 | Forwarding / bypass | 把结果直接传给后续指令避免等待 |
| 分支预测 | Branch prediction | 猜测分支方向以避免停顿 |
| 流水线寄存器 | Pipeline register | 级间锁存器，每个时钟沿传递一级 |
| 吞吐率 | Throughput | 单位时间完成的指令数 |
| 气泡 | Bubble | 因冒险插入的空转周期 |
| 结构冒险 | Structural hazard | 两条指令争抢同一硬件资源 |
| 数据冒险 | Data hazard | 后条指令依赖前条未写回的数据 |
| 控制冒险 | Control hazard | 分支跳转使已取指令可能作废 |

## 实例 / Examples

**例一：手推一段 6 条指令的五级流水**。程序如下（注意 `I2` 紧跟 `I1` 构成 load-use，其余依赖靠转发解决）：

```asm
I1: lw   x1, 0(x2)     # x1 = mem[x2]        （load）
I2: add  x3, x1, x4    # x3 = x1 + x4        （用到 x1 → load-use）
I3: sub  x5, x6, x7    # x5 = x6 - x7
I4: and  x8, x3, x5    # x8 = x3 & x5        （转发 x3、x5）
I5: or   x9, x3, x8    # x9 = x3 | x8        （转发 x8）
I6: addi x10, x9, 1    # x10 = x9 + 1        （转发 x9）
```

逐周期推演（`—` 表示该级空闲，`气泡` 表示插入的空转）：

| 周期 | IF | ID | EX | MEM | WB | 说明 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | I1 | — | — | — | — | |
| 2 | I2 | I1 | — | — | — | |
| 3 | I3 | I2 | I1 | — | — | 在 ID 发现 I2 依赖 I1 的 x1 |
| 4 | I3 | I2 | 气泡 | I1 | — | I2 停顿一拍，插入气泡 |
| 5 | I4 | I3 | I2 | 气泡 | I1 | x1 经 MEM/WB 转发给 I2 |
| 6 | I5 | I4 | I3 | I2 | 气泡 | |
| 7 | I6 | I5 | I4 | I3 | I2 | x3(MEM/WB)、x5(EX/MEM) 转发给 I4 |
| 8 | — | I6 | I5 | I4 | I3 | x8 转发给 I5 |
| 9 | — | — | I6 | I5 | I4 | x9 转发给 I6 |
| 10 | — | — | — | I6 | I5 | |
| 11 | — | — | — | — | I6 | |

程序 6 条指令，理想无停顿需 `6 + 4 = 10` 个周期；因 load-use 停顿 1 拍，实际 **11 个周期**。

**例二：用 Python 估算周期数**。下面脚本按"开启转发、仅 load-use 停顿 1 周期"的规则，计算任意程序段的周期数：

```python
# examples/04-architecture/pipeline_cycles.py
"""
估算五级流水执行周期数（开启转发，仅 load-use 停顿 1 周期）。
公式：总周期 = 指令数 n + 4 + 停顿数 stalls
- 4 = 充满前的 (5-1) 拍 + 最后一条排空的 4 拍
- 每检测到一次 load-use（紧邻前一条是 load 且本指令用其目标寄存器），停顿 1 拍
"""

def count_stalls(program):
    """program: (指令名, rs1, rs2, rd, is_load) 列表；rs2 可为 None。"""
    stalls = 0
    for i in range(1, len(program)):
        name, rs1, rs2, rd, is_load = program[i]
        pname, prs1, prs2, prd, prev_is_load = program[i - 1]
        if prev_is_load and (rs1 == prd or rs2 == prd):
            stalls += 1
    return stalls

def pipeline_cycles(program):
    return len(program) + 4 + count_stalls(program)

def main():
    program = [
        ("lw   x1, 0(x2)",  "x2", None, "x1", True),
        ("add  x3, x1, x4", "x1", "x4", "x3", False),
        ("sub  x5, x6, x7", "x6", "x7", "x5", False),
        ("and  x8, x3, x5", "x3", "x5", "x8", False),
        ("or   x9, x3, x8", "x3", "x8", "x9", False),
        ("addi x10, x9, 1", "x9", None, "x10", False),
    ]
    stalls = count_stalls(program)
    cycles = pipeline_cycles(program)
    print(f"指令数 n = {len(program)}")
    print(f"load-use 停顿 = {stalls} 次")
    print(f"总周期 = n + 4 + stalls = {len(program)} + 4 + {stalls} = {cycles}")

if __name__ == "__main__":
    main()
```

运行方式：`python examples/04-architecture/pipeline_cycles.py`，输出 `总周期 = 11`，与手推一致。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Implementing Precise Interrupts in Pipelined Processors
- 作者 / Authors：James E. Smith, Andrew R. Pleszkun
- 发表 / Venue & Year：*IEEE Transactions on Computers*, 1988

### 背景 / Background
流水线让多条指令同时处于不同阶段，一旦某条指令触发异常/中断（如除零、缺页），处理器面临一个难题：**异常发生时，程序员看到的机器状态应该是什么？** 理想情况是"精确中断"（precise interrupt）——状态应与"按顺序一条条执行、恰好停在出错那条之前"完全一致。但乱序完成、多级流水会破坏这种一致性，让操作系统难以正确恢复或调试。

### 核心方法 / Key Ideas
论文系统梳理并比较了四种实现精确中断的方案：① **按序完成**（in-order completion）——强制指令按程序顺序提交，代价是牺牲部分并行；② **重排序缓冲**（reorder buffer, ROB）——结果先按序写入 ROB，再由 ROB 按程序顺序写回寄存器堆，出错时丢弃出错指令之后的条目；③ **历史缓冲**（history file）——寄存器堆先"抢先"更新，但旧值存进历史缓冲，出错时逆序恢复；④ **未来文件**（future file）——维护"推测态"与"架构态"两份寄存器，出错时用架构态回滚。论文给出了各方案的面积、性能与实现复杂度权衡。

### 结论 / Conclusions
作者指出精确中断是可实现的，且 ROB、历史缓冲、未来文件各有适用场景；其中按序完成最简单但性能受限。这篇论文奠定了"顺序提交 + 推测执行 + 回滚"的理论框架，其后几乎所有高性能处理器都采用了其中的 ROB 思想。

### 对学习的启示 / Takeaways
第一，"正确性优先于性能"：任何提速手段都不能破坏程序员可见的精确中断语义，这是架构设计的一条底线。第二，ROB 是理解下一章乱序执行的关键拼图——Tomasulo 算法负责"乱序执行"，ROB 负责"顺序提交"，二者配合才能既快又对。第三，读论文要看它如何把"正确性"这个模糊需求，翻译成可比较的硬件方案与代价——这正是体系结构研究的典型方法论。

## 练习 / Exercises

1. （基础）五级流水 `k = 5`，执行 `n = 1000` 条无冒险指令，求流水线总周期数与相对非流水的加速比（保留两位小数），并说明为什么加速比小于 5。
2. （进阶）把实例程序中的 `I2` 改为 `add x3, x4, x5`（不再依赖 `I1` 的 `x1`），重画时序表，说明总周期从 11 变为多少；这条新的 `add` 与后面的 `and` 之间又是什么冒险、能否转发解决？
3. （进阶）某程序段有 20% 的分支指令，分支在 EX 阶段才确定、猜错需冲刷 2 条指令。若静态预测"不跳转"的命中率为 80%，求这段程序的平均 CPI（假设数据冒险已全部转发解决）。
4. （思考）奔腾 4 把流水线做到 31 级却失败，而现代高性能核心多在十几级。结合"频率、功耗、分支惩罚、气泡占比"，讨论：是否存在一个"理论最优"的流水深度？为什么说它是随工艺与工作负载变化的工程权衡？

## 参考资料 / References

1. Smith, J. E., & Pleszkun, A. R. "Implementing Precise Interrupts in Pipelined Processors." *IEEE Trans. Computers*, 1988.
2. Hennessy, J. L., & Patterson, D. A. *Computer Organization and Design: The Hardware/Software Interface, RISC-V Edition*. Morgan Kaufmann. （教材，第 4 章）
3. Hennessy, J. L., & Patterson, D. A. *Computer Architecture: A Quantitative Approach, 6th ed.* Morgan Kaufmann. （教材，附录 C）
