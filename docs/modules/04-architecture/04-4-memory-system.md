---
module: "04"
module_title: "计算机体系结构"
module_title_en: "Computer Architecture"
chapter: "4.4"
title: "缓存与内存系统"
title_en: "Cache & Memory Systems"
tags: [缓存, 内存一致性, 缓存一致性, 预取]
level: 进阶
weight: 40
---

# 4.4 缓存与内存系统 / Cache & Memory Systems

> 一句话中文导语：把"单核的缓存"升级为"多核共享的内存系统"，理解缓存如何变快、DRAM 如何组织，以及多个核看到的"内存"为什么需要一致性协议来约束。
> One-sentence English lead: Upgrade the single-core cache into a multi-core shared memory system — how caches get faster, how DRAM is organized, and why coherence and consistency protocols are needed to discipline the "memory" that multiple cores observe.

## Abstract

This chapter turns the isolated cache of a single core into the shared memory system of a multicore machine. It first reviews direct-mapped and set-associative organizations, then introduces performance optimizations such as multi-level caches, victim caches, way prediction, and non-blocking caches. It explains prefetching, DRAM organization (channel/rank/bank and row buffers), memory consistency models (SC, TSO/x86, weak), and cache coherence protocols (MSI/MESI/MOESI with snooping versus directory). Running Python examples simulate MESI transitions and enumerate litmus-test outcomes to make "ordering" concrete.

## 1. 缓存组织回顾 / Cache Organization Recap

在模块 03-4 我们学过缓存（cache）的基本原理：利用**时间局部性**（temporal locality）与**空间局部性**（spatial locality），把最近访问过的数据放在离 CPU 近的小容量存储里。这里只回顾三种映射方式，为本章的优化做铺垫：

- **直接映射**（direct-mapped）：每个内存块只能放在唯一一个缓存行，索引位 `index` 决定行号，`tag` 位用于命中判断。硬件最简单、访问最快，但容易发生**冲突缺失**（conflict miss）——两个频繁访问的块恰好映射到同一行，互相"踢来踢去"。
- **全相联**（fully associative）：内存块可以放在任意行，冲突缺失最少，但需要并行比较所有 `tag`，硬件代价随行数线性增长，只适合小容量结构（如 TLB、victim cache）。
- **组相联**（set-associative）：折中方案，缓存分成若干"组"（set），块先由 `index` 定位到组，再在组内（N 路）任选一行。N 路组相联（N-way set-associative）是实际 CPU L1/L2 的主流选择。

三种方式的本质权衡是**冲突缺失 vs 比较成本**。本章所有"进阶优化"都可以理解为在这条权衡线上做文章：要么降低缺失率（victim cache、预取），要么降低命中延迟与能耗（路预测），要么在缺失时不卡住流水线（非阻塞缓存）。

## 2. 缓存性能进阶优化 / Advanced Cache Performance Optimizations

平均访存时间（AMAT, Average Memory Access Time）是衡量缓存效果的核心公式：

```text
AMAT = 命中时间 + 缺失率 × 缺失代价
```

所有优化都瞄准三个因子之一。**多级缓存**（multi-level cache）是最直接的"命中时间—缺失代价"分工：L1 追求极致低延迟（通常 1~4 周期、指令/数据分离），L2 稍大稍慢，L3（LLC, last-level cache）在多核间共享、追求大容量以吸收主存访问。高层缺失代价由下一层来承担，把"一次 300 周期的主存访问"拆成"L1 未命中但 L2 命中的几周期"。

**Victim cache** 是夹在 L1 与下一级之间的小型全相联缓冲，专门存放刚从 L1 被替换出去的块。冲突缺失发生时，被踢出的块往往很快又被访问，victim cache 以极低的硬件代价（几到几十行）把它"接住"，从而显著降低冲突缺失。它与"多加一路"的区别在于：只缓存"受害者"而非全部路，命中路径与主缓存并行。

**路预测**（way prediction）解决的是组相联缓存"比较 N 个 tag 太慢/太耗能"的问题：用上一次命中的路号（或一个简单哈希）预测本次该读哪一路，先只读出那一路的数据与 tag，若预测正确，就得到接近直接映射的延迟，同时省掉其余 N−1 路的能耗；预测错误则退回正常的并行比较，只多付一个周期。这是"预测 + 校验 + 回退"思想（与模块 04-3 的分支预测同源）在缓存上的应用。

**非阻塞缓存**（non-blocking / lockup-free cache）针对缺失时的吞吐：传统缓存一旦 miss 就"锁定"，后续命中请求也得排队等待；非阻塞缓存允许在一次或多次缺失未完成时继续服务后续命中，用 **MSHR**（Miss Status Holding Register）记录每个未完成缺失的信息，把多个缺失重叠起来，获得**内存级并行**（memory-level parallelism, MLP）。这对乱序执行处理器（见模块 04-3）至关重要——否则一次访存停顿就抹平了整条流水线的重排收益。

## 3. 预取 / Prefetching

**预取**（prefetching）本质是"用空间换时间"：在处理器真正需要之前就把数据搬进缓存，把漫长的缺失代价隐藏掉。按发起者分为两类：

**硬件预取**对软件透明，由缓存/内存控制器中的预取器（prefetcher）观察访存地址流来预测：
- **流预取器**（stream prefetcher）：检测到一串连续的缓存行访问（如顺序扫描数组）后，提前取入接下来的若干行。
- **步长预取器**（stride prefetcher）：学习"每次访问间隔固定步长"的模式（如遍历结构体数组 `A[i].field` 时步长为结构体大小），预测 `addr + k·stride` 的未来地址，能处理非连续但有规律的模式。

**软件预取**由程序显式插入预取指令，例如 x86 的 `prefetcht0/prefetcht1`、ARM 的 `PRFM`、RISC-V 的 `prefetch.r/w`。它们的关键性质是**非绑定**（non-binding）：即使地址非法也不会触发缺页异常，硬件可以静默忽略。软件预取的典型场景是链表/树遍历这类"地址已知但下一个就在指针里"的数据结构——硬件流/步长预取难以预测指针追逐，而程序员知道下一站是谁。

预取的代价是**缓存污染**（cache pollution）与带宽浪费：预取的越多、越不准，越可能把有用的行挤出去，还白耗 DRAM 带宽。因此预取要讲究"及时"（不太早，避免被再替换掉）与"克制"（不太激进，避免污染）。这也解释了为什么现代预取器还要配合置信度（confidence）与距离（distance）控制。

## 4. DRAM 组织 / DRAM Organization

主存（main memory）由 **DRAM**（Dynamic Random Access Memory）构成，它靠电容存电荷、需要周期**刷新**（refresh），访问延迟远高于 SRAM 缓存。理解 DRAM 的组织层次是理解"缺失代价从哪来"的关键：

- **通道**（channel）：内存控制器独立驱动的一路接口。通道越多，可并行的访存带宽越大（多通道相当于"多车道"）。
- **秩**（rank）：一组共享同一命令/地址/数据总线的 DRAM 芯片，同一时刻共同响应一次访问。一条 DIMM 常含 1~2 个 rank。
- **存储体**（bank）：rank 内部可独立并行操作的阵列。不同 bank 的操作可以重叠，bank 越多，控制器调度并行访存的空间越大。
- **行缓冲**（row buffer）：DRAM 每次"激活"（activate）会把一整行（如 8 KB）读进该 bank 的灵敏放大器，之后对这一行的访问是快速的**行命中**（row hit）；若切换到同一 bank 的另一行，必须先**预充电**（precharge）关闭当前行再激活新行，形成**行冲突**（row conflict），代价高昂。这正是一个天然的"行级局部性"。

**内存控制器**（memory controller）的基本职责是：把来自 CPU/缓存的访存请求排入队列，通过**重排序调度**（把访问同一已激活行的请求凑在一起，最大化 row hit 与 bank 并行）、**地址映射**（把物理地址散到 channel/rank/bank/row/col，避免热点 bank）、**刷新管理**与功耗状态控制，最终把高层"读/写一个地址"翻译成一串 DRAM 命令（activate/read/write/precharge）。现代控制器调度质量的差距可以直接体现在带宽利用率上。

## 5. 内存一致性模型 / Memory Consistency Models

当多个核各自有缓存、各自乱序执行时，"内存"不再是一个单一、瞬时更新的东西。**内存一致性模型**（memory consistency model）就是对"访存次序的编程可见约定"（见术语表）——它回答：程序写了什么、读了什么，哪些结果**允许**被观察到。

**顺序一致性**（Sequential Consistency, SC）是 Lamport 1979 年给出的最强、最直观的定义：执行结果必须等价于"所有核的操作按某种全局顺序逐个执行，且每个核自身的操作在该顺序中保持程序顺序"。它的两条支柱：**程序顺序**（program order）在每个核内成立，且所有访存看起来都是**原子的**（atomic，瞬时全局可见）。SC 像"单台理想机器"，最易推理，但代价是几乎不允许任何缓冲与乱序。

**TSO（Total Store Order）** 是 x86-64 采用的模型，其名字来自它唯一的放松：**写后读可以重排**。硬件用一个 **store buffer** 缓冲尚未全局可见的写：写操作先进入本核的 store buffer 即"完成"，而后续的读可以绕过它先行执行（读不同地址时直接读内存旧值）。这就造成了"看起来乱序"——在 4.4 实例的 store buffer 测试里，两个核各自都写了值、读了对方的值，却可能都读到 0。TSO 仍保证写-写有序与读-读有序，因此比 SC 弱，但比弱模型强。

**弱内存模型**（weak memory model，如 ARM、Power、RISC-V RVWMO）进一步放松：默认只保证"数据依赖"等少数顺序，程序必须用显式的**内存屏障/栅栏**（fence/barrier）或 **release/acquire** 语义来约束它真正关心的顺序。现代实践的主流是**数据竞争自由**（data-race-free, DRF）范式：只要程序正确同步（没有数据竞争），硬件就保证它表现为 SC；未同步的竞争访问则只给弱保证。这既保住了可编程性，又允许硬件大胆乱序。

> 一句话区分：**缓存一致性**（cache coherence，见下节）管的是"对**同一个地址**的写如何传播、各核看到怎样的顺序"；**内存一致性**管的是"对**多个地址**的读写之间的次序"。前者是后者的基础，后者是前者的延伸。

## 6. 缓存一致性协议 / Cache Coherence Protocols

多核系统中每个核有自己的缓存，同一内存块的副本可能同时存在多处。**缓存一致性**（cache coherence）要求：对单个地址，所有核最终看到一致的写传播与单一的顺序（写串行化）。实现它靠**一致性协议**，核心是维护每个缓存行的**状态**。

**MSI** 是最简单的三态协议：`M`（Modified，已改且为唯一副本，须写回）、`S`（Shared，可能多处有干净副本）、`I`（Invalid，无效）。**MESI** 增加 `E`（Exclusive，干净且为唯一副本）：读缺失时若总线上无他人共享，直接进 `E`，之后的写命中**无需广播失效**（因为独占），省下一次总线事务——这是对"读后即写"模式的关键优化。**MOESI** 再增加 `O`（Owned，脏但共享）：在 `O` 态的缓存"拥有"该行，负责向其他核的读缺失直接供给数据，而**不必立即写回内存**，从而减少写回流量。

典型状态转换（以 MESI 为例，见 4.4 实例的仿真）：

```text
读缺失(无他人副本)      I → E          从内存取数，独占
读缺失(有他人副本)      I → S          从内存/他人供给取数，共享
写命中(E)               E → M          无总线流量，就地改
写命中(S)               S → M          广播失效，其它副本 S→I
写缺失/RFO              I → M          读+失效其它副本
监听读(snoop read)      M/E/S → S      有脏数据则写回/供给
监听写失效(snoop inv.)  M/E/S → I      M 需先写回
```

协议按"如何把状态转换通知给所有相关缓存"分为两类：

- **监听（snooping）总线**：所有缓存共享一条总线（或广播介质），每个缓存"偷听"所有事务并更新自身状态。实现简单、延迟低，但广播的扩展性差，适合核数较少、有天然广播介质的系统（如小型 SMP）。
- **目录（directory）**：由一个集中/分布式的**目录**记录"每个块被哪些缓存持有、处于什么状态"，用**点对点消息**只通知相关缓存。扩展性好、带宽效率高，但目录存储开销与协议复杂度上升，是核数较多系统的选择。

实践中二者常常混合：片内用目录/NoC，局部再用监听。理解这两条技术路线的取舍，就理解了 4.5 节"片上互连"为什么要从总线走向 NoC。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 缓存 | Cache | 靠近 CPU 的高速小容量存储 |
| 组相联 | Set-associative | 块先由索引定组、再在组内 N 路任选的折中映射 |
| 平均访存时间 | AMAT | `命中时间 + 缺失率 × 缺失代价` |
| 非阻塞缓存 | Non-blocking (lockup-free) cache | 缺失未完成时仍可服务后续命中，用 MSHR 跟踪 |
| 预取 | Prefetching | 提前把数据搬入缓存以隐藏缺失延迟，硬件/软件两类 |
| 行缓冲 | Row buffer | DRAM 激活后暂存整行，决定 row hit / row conflict |
| 内存一致性模型 | Memory consistency model | 对访存次序的编程可见约定 |
| 顺序一致性 | Sequential Consistency (SC) | 等价于单一全局顺序、保持程序顺序的最强模型 |
| 缓存一致性 | Cache coherence | 多核间缓存数据一致的协议问题 |
| 监听/目录 | Snooping / Directory | 一致性协议的两种传播机制 |

## 实例 / Examples

**（1）MESI 状态机仿真**：模拟双核对同一缓存行的读/写，打印每次操作触发的状态转换与总线动作。

```python
# examples/04-architecture/mesi.py
"""MESI 缓存一致性状态机仿真（单地址、双核、共享总线）。
运行：python mesi.py
"""
I, S, E, M = 'I', 'S', 'E', 'M'

class System:
    def __init__(self):
        self.mem = 0                 # 内存中的最新值
        self.states = [I, I]         # 两个核对该行的状态
        self.values = [0, 0]         # 各核缓存里的副本值
        self.log = []

    def invalidate(self, keep_core):
        for c in range(2):
            if c != keep_core and self.states[c] != I:
                if self.states[c] == M:
                    self.mem = self.values[c]     # 脏数据写回
                self.states[c] = I

    def read(self, core):
        st = self.states[core]
        if st in (M, E, S):
            self.log.append(f"Core{core} 读命中 ({st})")
            return self.values[core]
        others = [c for c in range(2) if c != core and self.states[c] != I]
        if others:
            owner = others[0]
            was = self.states[owner]
            if was == M:
                self.mem = self.values[owner]     # M -> S 需写回/供给
            self.states[owner] = S
            self.states[core] = S
            self.values[core] = self.mem
            self.log.append(f"Core{core} 读缺失 -> S（Core{owner} {was}->S 供给）")
        else:
            self.states[core] = E
            self.values[core] = self.mem
            self.log.append(f"Core{core} 读缺失 -> E（独占）")
        return self.values[core]

    def write(self, core, val):
        st = self.states[core]
        if st in (M, E):
            self.states[core] = M
            self.values[core] = val
            self.log.append(f"Core{core} 写命中 ({st}) -> M（无总线流量）")
        elif st == S:
            self.invalidate(core)
            self.states[core] = M
            self.values[core] = val
            self.log.append(f"Core{core} 写命中 (S) -> M（广播失效其它副本）")
        else:  # I，写缺失 -> RFO
            self.invalidate(core)
            self.states[core] = M
            self.values[core] = val
            self.log.append(f"Core{core} 写缺失 (I) -> M（RFO：取数并使其它失效）")

if __name__ == "__main__":
    sys = System()
    sys.read(0)        # I -> E
    sys.read(1)        # Core0 E->S，Core1 I->S
    sys.write(0, 42)   # Core0 S->M，Core1 S->I
    sys.read(1)        # Core0 M->S，Core1 I->S
    sys.write(1, 7)    # Core1 S->M，Core0 S->I
    sys.read(0)        # Core1 M->S，Core0 I->S
    print("\n".join(sys.log))
```

运行方式：`python mesi.py`（输出依次展示 E→S、S→M、M→S 等典型转换与写回/失效动作。）

**（2）Litmus 测试：SC vs TSO**。store buffer（SB）测试里，`(0,0)` 在 SC 下被禁止、在 TSO 下允许；load buffer（LB）测试里，`(1,1)` 在 SC/TSO 下都被禁止、在弱模型下允许。下面的代码穷举 SC 合法交错来"验证"这些结论：

```python
# examples/04-architecture/litmus.py
"""Litmus 测试：穷举 SC 合法交错，验证 SB/LB 的允许与禁止结果。
运行：python litmus.py
"""
from itertools import permutations, product

def _simulate(perm):
    mem = {'x': 0, 'y': 0}
    regs = {'r0': 0, 'r1': 0}
    for _, _, (kind, addr, arg) in perm:
        if kind == 'store':
            mem[addr] = arg
        else:
            regs[arg] = mem[addr]
    return (regs['r0'], regs['r1'])

def sc_outcomes(threads):
    """穷举所有保持各线程程序顺序的全局交错（即 SC 执行）。"""
    labeled = [(tid, i, op) for tid, th in enumerate(threads)
               for i, op in enumerate(th)]
    outcomes = set()
    for perm in permutations(labeled):
        order = {tid: [i for t, i, _ in perm if t == tid]
                 for tid in range(len(threads))}
        if any(idxs != sorted(idxs) for idxs in order.values()):
            continue                    # 破坏程序顺序，不是 SC 执行
        outcomes.add(_simulate(perm))
    return outcomes

def tso_sb_outcomes():
    """TSO 允许写延迟到后续读之后（store buffer），故 SB 中每线程可交换两操作。"""
    base = [[('store', 'x', 1), ('load', 'y', 'r0')],
            [('store', 'y', 1), ('load', 'x', 'r1')]]
    swap = [[('load', 'y', 'r0'), ('store', 'x', 1)],
            [('load', 'x', 'r1'), ('store', 'y', 1)]]
    out = set()
    for flags in product([0, 1], repeat=2):
        th = [base[t] if flags[t] == 0 else swap[t] for t in range(2)]
        out |= sc_outcomes(th)
    return out

if __name__ == "__main__":
    SB = [[('store', 'x', 1), ('load', 'y', 'r0')],
          [('store', 'y', 1), ('load', 'x', 'r1')]]
    LB = [[('load', 'y', 'r0'), ('store', 'x', 1)],
          [('load', 'x', 'r1'), ('store', 'y', 1)]]
    sb_sc = sc_outcomes(SB)
    lb_sc = sc_outcomes(LB)
    print("Store Buffer:  SC 允许", sorted(sb_sc), "| 禁止 (0,0)" if (0,0) not in sb_sc else "错误")
    print("Store Buffer:  TSO 允许", sorted(tso_sb_outcomes()), "| 多出 (0,0)")
    print("Load Buffer:   SC 允许", sorted(lb_sc), "| 禁止 (1,1)" if (1,1) not in lb_sc else "错误")
```

运行方式：`python litmus.py`。直观解释 SB：核0 把 `x=1` 放进 store buffer 后，`r0=y` 立即执行读到内存旧值 `0`；核1 同理读到 `r1=0`。两个核都"先读到了对方尚未写出的旧值"，于是出现 `(0,0)`——这正是 TSO 允许、SC 禁止的"看起来乱序"。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：How to Make a Multiprocessor Computer That Correctly Executes Multiprocess Programs
- 作者 / Authors：Leslie Lamport
- 发表 / Venue & Year：*IEEE Transactions on Computers*, Vol. C-28, No. 9, 1979

### 背景 / Background
1979 年，多处理器还主要在实验室里，但已有机器让程序员困惑：并行程序在真实硬件上跑出的结果，与"按直觉一步步执行"不一样。当时的争论停留在工程层面——"哪个实现是对的"，却没人给出一个**独立于实现**的判据。Lamport 的贡献正是把这个问题从"实现"提升到"语义"：先定义正确性，再谈实现。

### 核心方法 / Key Ideas
Lamport 提出**顺序一致性**（sequential consistency）作为多处理器正确性的判据："任意执行的结果，等价于把所有处理器的操作按某种顺序依次执行的结果，且每个处理器自身的操作在该顺序中保持程序顺序。" 关键的是，他证明了顺序一致性**不等于**"每个处理器按程序顺序执行 + 每个存储单元是原子的"——即"程序顺序 + 存储原子性"这一看似充分的组合，反而允许产生非顺序一致的结果（这正对应后来 store buffer 造成的 SB 现象）。他还讨论了用 FIFO 队列缓冲写、以及先响应再排队等实现约束。

### 结论 / Conclusions
论文确立了：多处理器的"正确"是一个可独立定义的语义概念（顺序一致性），而非某个具体实现的巧合；同时指出保证顺序一致所需的条件比朴素直觉更强，直接预示了后续 TSO/弱内存模型的放松方向。这篇文章是所有共享内存并行编程正确性讨论的逻辑起点。

### 对学习的启示 / Takeaways
读 Lamport 最好的收获是学会**把"正确性"与"实现"分离**：先问"允许观察到什么"，再问"硬件如何做到"。这也解释了本章 5/6 节为什么要先讲一致性模型（语义）再讲一致性协议（实现）。理解了顺序一致性，后面 TSO 的"只放松写后读"、弱模型的"默认乱序 + 显式栅栏"就都只是在这条基准线上做减法。

> 延伸（概述）：**Smith 1982 "Cache Memories"**（*ACM Computing Surveys*）是对缓存组织、替换、写策略、缺失分类的系统综述，是缓存领域的奠基教材；**Adve & Gharachorloo 1996 "Shared Memory Consistency Models: A Tutorial"**（*IEEE Computer*）则是把 SC/TSO/弱模型、DRF 范式与形式化定义讲透的经典教程，建议作为本章一致性部分的进阶读物。

## 练习 / Exercises

1. （基础）写出 MESI 中一次"写缺失（RFO）"涉及的完整状态转换，并说明为什么 `E → M` 的写命中不需要总线事务，而 `S → M` 需要。
2. （基础）一个 4 路组相联缓存的某组中，程序依次访问映射到该组的 5 个不同块 A,B,C,D,E，然后再次访问 A。分别讨论：加一个 8 行的 victim cache 与"改成 8 路组相联"对这次 A 访问命中的帮助有何不同。
3. （进阶）SB 测试：`T0: x=1; r0=y`，`T1: y=1; r1=x`。列出 SC 下所有可能观察到的 `(r0,r1)` 组合，并解释为什么 `(0,0)` 在 SC 下不可能、在 TSO（store buffer）下可能。
4. （思考）为什么"缓存一致性"单独存在仍不够，还需要"内存一致性模型"？请以 SB 测试为例说明：即使缓存一致性协议完美工作，仍可能观察到 `(0,0)` 这类"违反直觉"的结果，这暴露的是哪一个层面（单地址 vs 多地址次序）的问题？

## 参考资料 / References

1. How to Make a Multiprocessor Computer That Correctly Executes Multiprocess Programs — Lamport, L., *IEEE Transactions on Computers*, 1979. （本章论文精读）
2. Cache Memories — Smith, A. J., *ACM Computing Surveys*, 1982. （缓存综述经典）
3. Shared Memory Consistency Models: A Tutorial — Adve, S. V., & Gharachorloo, K., *IEEE Computer*, 1996. （一致性模型教程）
4. Computer Architecture: A Quantitative Approach, 6th ed. — Hennessy, J. L., & Patterson, D. A., Morgan Kaufmann. （第 2、5 章：缓存与内存系统）
