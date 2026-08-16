---
module: "04"
module_title: "计算机体系结构"
module_title_en: "Computer Architecture"
chapter: "4.5"
title: "多核、并行与互连"
title_en: "Multicore, Parallelism & Interconnects"
tags: [多核, SMT, NoC, Amdahl]
level: 进阶
weight: 50
---

# 4.5 多核、并行与互连 / Multicore, Parallelism & Interconnects

> 一句话中文导语：从"为什么单核撞上功耗墙"出发，理解多核、SMT、片上互连与并行编程模型，再用 Amdahl/Hill-Marty 定律量化"核越多未必越快"。
> One-sentence English lead: Starting from why the single core hit the power wall, this chapter explains multicore, SMT, on-chip interconnects, parallel programming models, and then quantifies "more cores is not always faster" via Amdahl and Hill–Marty.

## Abstract

This chapter traces the architectural shift from one fast core to many cores. It explains the power wall and the end of Dennard scaling, then introduces symmetric multiprocessors with shared memory, simultaneous multithreading (SMT) and its resource replication versus sharing, and the evolution of on-chip interconnects from shared buses through crossbars to networks-on-chip. It briefly surveys parallel programming models and then develops scalability analysis: Amdahl's law, Gustafson's law, and the Hill–Marty multicore-era model with symmetric, asymmetric, and dynamic cores. A runnable Python example plots Amdahl curves and computes a Hill–Marty numerical table.

## 1. 从单核到多核的动因 / From Single Core to Multicore

过去几十年，单核性能的持续提升靠两条腿：**摩尔定律**（Moore's law）提供越来越多的晶体管，**Dennard 缩放**（Dennard scaling）让缩小尺寸的同时能**同步提升频率而不增加功耗**（电压随尺寸等比下降，`P = C·V²·f` 里 V 的平方下降抵消了 f 上升）。这条"免费午餐"在 2000 年代中期走到尽头：电压已低到无法继续等比例下调，漏电功耗（leakage）随尺寸缩小反而上升，频率再也上不去——这就是**功耗墙**（power wall）。

雪上加霜的是，模块 04-3 讲的指令级并行（ILP）也进入收益递减：更宽的发射、更深的流水线、更大的乱序窗口，换来的每周期指令数（IPC）提升越来越少，功耗代价却越来越大。于是业界转向：**与其造一个越来越快却越来越烫的单核，不如用同样多的晶体管造多个较简单的核**，用**线程级并行**（thread-level parallelism, TLP）接棒 ILP。这就是 2005 年前后"多核时代"的起点——此后十余年，单核主频基本停在 3~5 GHz，性能增长主要来自"更多核 + 更多专用部件"。

## 2. 对称多处理器与共享内存 / SMP & Shared Memory

**对称多处理器**（Symmetric MultiProcessor, SMP）是"多个核 + 共享内存"最直接的形态：若干个相同的核（处理器）通过互连与缓存体系访问**同一物理地址空间**。对程序员来说，内存是"一份"的——核 A 写一个地址，核 B 随后读同一个地址，就能"看到"那个值（在一致性协议保证下，见 4.4）。**共享内存模型**（shared-memory model）因此成为多核并行编程的基础：通信就是普通的 `load/store`，无需显式传递数据。

代价是第 4.4 节的整套**缓存一致性**机制必须时刻在线，且访存延迟不再是均匀的：核离数据（在本地缓存、远端缓存还是主存）的远近不同。当所有核访问任意内存的延迟大致相同时称为 **UMA**（uniform memory access）；当内存分布在多核间、访问远端内存明显更慢时称为 **NUMA**（non-uniform memory access）——数据中心的多路服务器通常是 NUMA，程序员需要注意数据与核的"亲和性"（affinity）。

## 3. 同时多线程 SMT / Simultaneous Multithreading

在单核内部还有一条提高利用率的路：**同时多线程**（Simultaneous MultiThreading, SMT）。它让多个硬件线程共享同一套超标量执行资源，在**同一个周期内**从多个线程发射指令，把流水线里闲置的槽位填满——例如某线程因缓存缺失停顿，另一个线程的独立指令立刻顶上。

理解 SMT 的关键是分清**复制**与**共享**。必须为每个线程**复制**的是"架构状态"：程序计数器（PC）、寄存器堆、重命名表等——否则线程之间会互相踩踏；而**共享**的则是真正昂贵的大部件：功能单元、发射队列、乱序执行核心、缓存。共享比例越高，面积/功耗越省，但线程间争抢也越严重。Intel 的超线程（Hyper-Threading）就是 2 路 SMT：面积只增约 5%，却能在多线程负载下带来可观的吞吐提升。

与更简单的**细粒度多线程**（fine-grained multithreading）对比会更清楚：细粒度多线程**每周期轮换**一个线程执行，靠"换线程"来隐藏延迟，但任一周期仍只有**一个**线程在发射；SMT 则要求处理器本身是**超标量**的，多个线程的指令**同周期并行发射**。前者是"轮流"，后者是"同台合奏"。SMT 的收益取决于负载的线程级并行度与各线程的停顿模式——单线程程序在 SMT 上并不会更快。

## 4. 片上互连演进 / On-Chip Interconnect Evolution

核数变多后，"谁和谁怎么连"成为决定性能的头等问题。片上互连经历了三代演进：

- **共享总线**（shared bus）：所有核挂在一根总线上，仲裁后轮流使用。实现简单、天然支持第 4.4 节的**监听**一致性，但一次只能有一个主设备传输，核数一多就饱和，延迟与功耗都恶化。适合 2~8 核的小系统。
- **交叉开关**（crossbar）：N 输入 × M 输出的开关矩阵，任意输入可同时连到不同输出，**非阻塞**、吞吐高；但面积与功耗随 `N×M` 增长，只适合核数较少或作为局部结构（如核心簇内部）。
- **片上网络**（Network-on-Chip, NoC）：把"网络"搬进芯片——数据打包成**报文**（packet），再切成**微片**（flit），经**路由器**（router）沿链路逐跳转发。它用空间换可扩展性，是 16 核以上乃至数百核的标配。

NoC 有三个核心问题。**拓扑**（topology）决定连线结构：**环形**（ring）简单、延迟低但带宽受限；**二维网格**（2D mesh）是主流——每个路由器连东/西/南/北四邻居与本地核，扩展性、布线规整性都好；还有 torus、树形等。**路由**（routing）决定报文走哪条路：mesh 常用**维序路由**（dimension-ordered, XY：先沿 X 走到底再沿 Y），确定性且无死锁。**流控**（flow control）决定沿途如何缓冲与推进：主流是**虫洞**（wormhole）流控（报文按微片流水推进，只占少量缓冲），配合**基于信用**（credit-based）的背压避免溢出。**虚通道**（virtual channel, VC）则在每条物理链路上划分多条逻辑缓冲队列，让不同流互不阻塞，从而打破**队头阻塞**（head-of-line blocking）并帮助避免**死锁**——这是 NoC 保证"既不死锁又高吞吐"的关键设计。

## 5. 多核编程模型 / Multicore Programming Models

硬件给了多核，程序员需要能用的抽象。**共享内存线程**（shared-memory threads，如 POSIX 线程 / Java threads）最贴近 SMP 硬件：线程共享地址空间，通过内存通信，用**锁**（lock）或原子操作同步。它的核心陷阱是**数据竞争**（data race）——两个线程访问同一位置、至少一个是写、且之间无顺序约束。在 DRF 一致性模型下（见 4.4），有数据竞争的程序行为是**未定义**的，因此正确性要求程序员显式同步。

**锁的代价**（cost of locking）往往被低估：除了加锁/解锁指令本身的开销，更贵的是**竞争**（contention）——多个线程抢同一把锁会被串行化，等待的线程空转或挂起；以及**缓存行乒乓**（cache-line ping-pong）——锁变量所在缓存行在核间反复传递，每次传递都要走一遍一致性协议（MESI 的失效与供给）。所以高性能并行代码的原则是：**减少共享、增大局部性、用细粒度锁或无锁结构**。

另外两条路线各用一句话：**消息传递**（message passing，如 MPI）让进程各自拥有私有内存、通过显式 `send/recv` 通信，天然没有共享内存的数据竞争，但编程更繁琐；**OpenMP** 则是共享内存模型上的"编译器指令 + 运行库"方案，用 `#pragma omp parallel for` 这类标注把循环并行化，适合快速把已有 C/Fortran 程序改成并行版。

## 6. 可扩展性分析 / Scalability Analysis

"核越多越快"只在理想情况下成立，量化工具是三条定律。

**Amdahl 定律**（Amdahl's law）：设可并行部分占比为 `f`，则串行部分 `1−f` 永远无法被并行化，加速比为：

```text
S(n) = 1 / ((1 − f) + f / n)
```

当 `n → ∞`，`S` 的上限是 `1/(1−f)`。即使 `f = 0.99`，最多也只能加速 100 倍——这就是"**加速比受串行部分限制**"（术语表定义）。它描述的是**固定问题规模**下的强扩展（strong scaling）。

**Gustafson 定律**（Gustafson's law）从"问题规模随核数增长"的弱扩展（weak scaling）视角反驳：大机器本该解更大的问题，串行部分通常不随规模增长，于是：

```text
S(n) = (1 − f) + f · n
```

它给出的是"规模化加速比"（scaled speedup），更贴合"核多了就去算更大题目"的工程实践。

**Hill & Marty 多核时代修正**（Hill & Marty 2008）指出 Amdahl 忽略了一个新现实：多核时代的总资源是固定的一片"基础核等价物"（base core equivalents, BCE），且单个核的性能 `perf(r)` 随其占用的 BCE 数 `r` 的增长是**亚线性**的（经验上的 Pollack 规则近似 `perf(r) ≈ √r`）。设总资源为 `n` 个 BCE，三种核的组织方式给出三种加速比：

```text
对称     S = 1 / ( (1−f)/perf(r)   + f·r / (n·perf(r)) )
非对称   S = 1 / ( (1−f)/perf(r)   + f / (perf(r) + n − r) )
动态     S = 1 / ( (1−f)/perf(n)   + f·r / (n·perf(r)) )
```

- **对称**（symmetric）：`n/r` 个相同的 `r`-BCE 核；
- **非对称**（asymmetric）：1 个大核（`r` 个 BCE）+ `(n−r)` 个小核（各 1 BCE）；
- **动态**（dynamic）：核可动态"融合"成一个 `n`-BCE 大核跑串行段，再拆成 `n/r` 个核跑并行段（理想情形）。

关键结论是：串行部分越重、`perf(r)` 越偏离线性，**非对称**（大核管串行 + 小核管并行）就越占优，而**动态**若能实现则是理论上限。4.5 实例给出数值表验证。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 功耗墙 | Power wall | 电压无法继续等比下降、频率停止上升的物理限制 |
| Dennard 缩放 | Dennard scaling | 缩小尺寸可同步提升频率并降低功耗的规律 |
| 对称多处理器 | SMP | 多个相同核共享同一物理地址空间 |
| 同时多线程 | Simultaneous Multithreading (SMT) | 多硬件线程共享超标量核心、同周期并行发射 |
| 片上网络 | Network-on-Chip (NoC) | 以包交换网络组织片上通信 |
| 虚通道 | Virtual channel (VC) | 一条物理链路上的多条逻辑缓冲队列 |
| 数据竞争 | Data race | 无顺序约束的并发同址访问（至少一个写） |
| 阿姆达尔定律 | Amdahl's law | 并行加速受串行部分限制 |
| 线程级并行 | Thread-level parallelism (TLP) | 多线程/多核并行执行带来的并行度 |

## 实例 / Examples

下面的程序打印 Amdahl 加速比表、尝试用 matplotlib 画出曲线（未安装时自动跳过图片），并计算 Hill–Marty 三模型的数值表。

```python
# examples/04-architecture/amdahl_hill_marty.py
"""Amdahl 加速比曲线（多串行比例）+ Hill-Marty 三模型数值表。
运行：python amdahl_hill_marty.py
"""
import math

def amdahl(f, n):
    return 1.0 / ((1.0 - f) + f / n)

def hill_marty(n, f, r):
    """返回 (对称, 非对称, 动态) 三种组织的加速比，perf(r)=sqrt(r)。"""
    p  = math.sqrt(r)     # 单个 r-BCE 核的串行性能
    pn = math.sqrt(n)     # 单个 n-BCE 核的串行性能（动态融合时用）
    sym  = 1.0 / ((1.0 - f) / p  + f * r / (n * p))
    asym = 1.0 / ((1.0 - f) / p  + f / (p + n - r))
    dyn  = 1.0 / ((1.0 - f) / pn + f * r / (n * p))
    return sym, asym, dyn

def plot_amdahl():
    ns = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024]
    fs = [0.5, 0.9, 0.95, 0.99]
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        for f in fs:
            plt.plot(ns, [amdahl(f, n) for n in ns], marker="o", label=f"f={f}")
        plt.xscale("log", base=2)
        plt.xlabel("核数 n (log2)")
        plt.ylabel("加速比 S(n)")
        plt.title("Amdahl's Law: S(n) = 1 / ((1-f) + f/n)")
        plt.legend()
        plt.grid(True, which="both", ls="--", alpha=0.4)
        plt.savefig("amdahl.png", dpi=150)
        print("已保存 amdahl.png")
    except ImportError:
        print("（未安装 matplotlib，以下为数值表）")
        print(f"{'n':>6}" + "".join(f"{'f='+str(f):>10}" for f in fs))
        for n in ns:
            print(f"{n:>6}" + "".join(f"{amdahl(f, n):10.2f}" for f in fs))

if __name__ == "__main__":
    print("=== Amdahl 加速比 ===")
    plot_amdahl()
    print("\n=== Hill-Marty 模型（n=256 BCE，f=0.99，perf(r)=sqrt(r)）===")
    print(f"{'r(每核BCE)':>10} {'对称':>8} {'非对称':>8} {'动态':>8}")
    for r in [1, 4, 16, 64, 256]:
        sym, asym, dyn = hill_marty(256, 0.99, r)
        print(f"{r:>10} {sym:>8.1f} {asym:>8.1f} {dyn:>8.1f}")
```

运行方式：`python amdahl_hill_marty.py`

Hill–Marty 数值表（`n=256`、`f=0.99`、`perf(r)=√r`）：

| r（每核 BCE） | 对称 | 非对称 | 动态 |
| --- | --- | --- | --- |
| 1 | 72.1 | 72.1 | 222.6 |
| 4 | 78.5 | 112.4 | 119.6 |
| 16 | 55.7 | 152.5 | 62.1 |
| 64 | 31.1 | 161.3 | 31.7 |

读表要点：**对称**组织在 `r` 很小（核很多但很弱）时最有利，`r` 一大串行部分就被拖垮（`r=64` 只剩 31.1）；**非对称**组织随着 `r` 增大（大核负责串行）一路走高到 161.3；**动态**在 `r=1`（并行时全拆成小核）拿到 222.6 的理论上限。这正是"用少量大核吃串行、大量小核吃并行"的最佳写照。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Amdahl's Law in the Multicore Era
- 作者 / Authors：Mark D. Hill & Michael R. Marty
- 发表 / Venue & Year：*IEEE Computer*, Vol. 41, No. 7, 2008

### 背景 / Background
2008 年，多核已全面铺开，但人们仍习惯用 1967 年的 Amdahl 定律直接套多核：它假设"处理器数可无限增加"且"单核性能不变"，而真实芯片的晶体管预算（BCE）是固定的，且把更多资源堆给单核的性能回报是递减的。Hill 与 Marty 指出：在多核时代，`n` 是"你愿意把多少个核塞进芯片"，而每核能分到的资源才是真正的变量。

### 核心方法 / Key Ideas
论文把"总资源"标准化为 `n` 个基础核等价物（BCE），引入**单核性能函数** `perf(r)`（`r` 个 BCE 组成的核相对一个 BCE 核的串行加速），并分别推导**对称、非对称、动态**三种把 BCE 组织成核的方式下的总加速比公式（见本章第 6 节）。代入 `perf(r)=√r`（Pollack 规则）后求最优 `r`，得到三条关键曲线：对称在串行占比低时占优，但串行占比一高就被非对称与动态远超。

### 结论 / Conclusions
多核时代 Amdahl 定律的"上限"必须改写：在固定芯片预算下，最优解往往不是"很多相同的小核"，而是"一个大核 + 许多小核"的非对称结构，或理想中的动态可重构结构。论文量化地证明：当串行部分哪怕只有百分之几，纯对称多核也会因单核性能太弱而浪费大量芯片面积。

### 对学习的启示 / Takeaways
这篇论文训练一种**"资源是约束、组织是变量"**的思维：不要问"有多少核"，要问"这 `n` 个 BCE 怎么分配"。这直接连接了现代芯片的**大小核**（big.LITTLE、Intel P-core/E-core）设计——正是非对称思想的产品化。读它时建议回看第 6 节的公式，逐项理解"串行项被 `perf(r)` 放大、并行项被 `n/perf(r)` 摊薄"的机制。

> 延伸（概述）：**Dally & Towles 2001 "Route Packets, Not Wires: On-Chip Interconnection Networks"**（*DAC*）论证了"把片上通信当作网络（报文/路由/流控）而非连线"的必要性，是 NoC 领域的重要奠基论文，可作为第 4 节的进阶读物。

## 练习 / Exercises

1. （基础）解释 Dennard 缩放终结如何同时"卡住"了单核频率提升，并说明为什么转向多核是功耗约束下的自然选择。
2. （基础）比较细粒度多线程与 SMT：为什么 SMT 要求处理器是超标量的？在单线程负载下 SMT 能否提速？为什么？
3. （进阶）用 Hill–Marty 对称公式，取 `n=256`、`f=0.99`、`perf(r)=√r`，验证表中 `r=16` 时的对称加速比约为 55.7（写出代入过程）。
4. （思考）Amdahl 与 Gustafson 分别描述了强扩展与弱扩展。请各举一个现实场景（一个属于固定规模、一个属于规模可变），说明在这两个场景下"加速比上限"的直觉为何相反，并指出它们其实并不矛盾。

## 参考资料 / References

1. Amdahl's Law in the Multicore Era — Hill, M. D., & Marty, M. R., *IEEE Computer*, 2008. （本章论文精读）
2. Route Packets, Not Wires: On-Chip Interconnection Networks — Dally, W. J., & Towles, B., *DAC*, 2001. （NoC 奠基论文）
3. Reevaluating Amdahl's Law — Gustafson, J. L., *CACM*, 1988. （Gustafson 定律，详见 4.6）
4. Computer Architecture: A Quantitative Approach, 6th ed. — Hennessy, J. L., & Patterson, D. A., Morgan Kaufmann. （多核与 SMT 章节）
