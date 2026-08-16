---
module: "04"
module_title: "计算机体系结构"
module_title_en: "Computer Architecture"
chapter: "4.6"
title: "性能量化方法"
title_en: "Quantitative Performance Evaluation"
tags: [性能指标, 基准测试, Roofline, 实验方法]
level: 进阶
weight: 60
---

# 4.6 性能量化方法 / Quantitative Performance Evaluation

> 一句话中文导语：学会用"可度量、可复现"的语言描述性能——从执行时间与 CPI/IPC，到基准测试、均值方法、Amdahl/Gustafson 定律与 Roofline 模型，再到严谨的实验方法论。
> One-sentence English lead: Learn to describe performance in measurable, reproducible terms — from execution time and CPI/IPC, through benchmarks, averaging, Amdahl/Gustafson, and the Roofline model, to sound experimental methodology.

## Abstract

This chapter builds the quantitative toolkit of a computer architect. It distinguishes response time from throughput, derives the CPU time equation (IC × CPI × cycle time) and CPI/IPC, and discusses benchmarks such as SPEC CPU together with their pitfalls. It compares arithmetic, geometric, and harmonic means, derives and contrasts Amdahl's and Gustafson's laws, and explains the Roofline model in depth, including arithmetic intensity and the ridge point. Finally it covers experimental methodology: repeated runs, outliers, confidence intervals, and A/B comparison. A runnable Python example draws Roofline and scaling-law curves.

## 1. 响应时间与吞吐量 / Response Time vs Throughput

量化性能先要问"对谁、量什么"。两个最基本的指标经常被混为一谈：

- **响应时间**（response time / latency）：单个任务从开始到完成的时间，也叫执行时间（execution time）。它回答"**一个**任务要等多久"，是交互式程序、延迟敏感服务关心的指标。
- **吞吐量**（throughput）：单位时间内完成的任务数，是响应时间的倒数意义上的"速率"。它回答"**一批**任务平均多快完成"，是批处理、服务器、流水线关心的指标。

两者可以此消彼长：把一条流水线切得更深，单个指令的响应时间（延迟）可能变长，但吞吐量（指令/秒）上升；反过来，一个低延迟的专用电路可能吞吐很低。衡量时必须说清"是延迟还是吞吐"，否则"快 2 倍"没有意义。

## 2. CPU 执行时间与 CPI/IPC / CPU Time & CPI/IPC

对处理器，最本质的性能度量是**CPU 执行时间**（CPU time），它由三个因子相乘得到：

```text
CPU 时间 = IC × CPI × 时钟周期 = IC × CPI / 频率
```

- **IC**（Instruction Count）：执行的动态指令条数，由编译器与指令集架构（ISA）决定；
- **CPI**（Cycles Per Instruction）：平均每条指令消耗的周期数，由微架构（流水线、缓存、分支预测等）决定；
- **时钟周期**（clock cycle time）或频率：由工艺与设计决定。

三个因子正好对应经典的"ISA—组织—工艺"三层，也让性能优化有了抓手：想提速，要么减少指令（更好的编译器/算法），要么降低 CPI（更聪明的微架构），要么提高频率（更先进工艺）。

**IPC**（Instructions Per Cycle）是 CPI 的倒数，`IPC = 1/CPI`。乱序超标量处理器常说"IPC 做到 2、3"，即平均每周期完成 2~3 条指令。CPI 与 IPC 是"每条指令的平均代价"的两种说法，**衡量单核微观效率**；而第 1 节的响应时间/吞吐量是系统级视角。注意 CPI 是**平均值**——不同指令、缓存命中与缺失、分支预测对错的 CPI 天差地别，平均化会掩盖很多信息（这也是后面 Roofline 要"分层看"的原因之一）。

## 3. 基准测试 / Benchmarks

真实程序千差万别，"跑得快"必须落到**具体工作负载**上。**基准测试**（benchmark）就是用一组有代表性的程序，按统一规则衡量系统性能。CPU 领域最权威的是 **SPEC CPU**（Standard Performance Evaluation Corporation），例如 SPEC CPU2017 分整数套件（`intrate`/`intspeed`）与浮点套件（`fprate`/`fpspeed`），其中 `speed` 度量单任务响应、`rate` 度量多副本吞吐。

基准测试的生命线是**工作负载代表性**（workload representativeness）：它应尽量贴近真实用户要跑的代码（编译器、物理模拟、视频编码……），否则"基准得分高"只是自嗨。为此又有这些**基准陷阱**与"晒分"（benchmarketing，跑分营销）问题：

- **过度针对**（benchmark gaming）：编译器或硬件为特定基准做特判优化，真实负载却用不上；
- **指标失真**：只报峰值、报最好一次、报某个有利的均值，而隐瞒运行条件；
- **代表性漂移**：基准年代久远，与当下负载脱节；
- **只测稳态**：用"热缓存"跑分掩盖冷启动、I/O 与页表开销。

好基准的标准是：**有代表性、可重复、可移植、结果可解释**。读跑分数据时，永远先问一句"测的是什么负载、什么条件、什么均值"。

## 4. 均值方法 / Averaging Methods

一组程序跑完，怎么汇总成"一个数"？三种均值各有用武之地：

- **算术均值**（arithmetic mean）：`Σxᵢ / n`。适合对**时间**这类"可直接相加"的量求平均（总执行时间/程序数）。但它会被大值主导，且**不适合对加速比/比率**求平均（比率的算术平均会随基准机器不同而翻转）。
- **几何均值**（geometric mean）：`(Πxᵢ)^(1/n)`，即对数的算术平均取指数。它专用于**比率**（如相对某基准机的加速比）：因为 `几何均值(A/B) = 几何均值(A) / 几何均值(B)`，结果**与选谁做基准无关**。SPEC 的 `speed/rate` 比值正是用几何均值汇总。
- **调和均值**（harmonic mean）：`n / Σ(1/xᵢ)`。适合对**速率**（rate，即单位时间完成的工作）求平均——当每个程序的工作量固定、总时间可加时，正确速率就是调和均值。算术均值会对速率"虚高"。

一句话记忆：**时间用算术、比率用几何、速率用调和**。选错均值是量化评测里最常见的低级错误。

## 5. Amdahl 与 Gustafson 定律 / Amdahl's & Gustafson's Laws

两条定律都回答"并行能带来多少加速"，但前提不同（详见 4.5 第 6 节）。

**Amdahl 定律**：固定问题规模（强扩展）。设可并行部分占 `f`，串行部分 `1−f`，则：

```text
S(n) = 1 / ((1 − f) + f / n)         （n→∞ 时上限为 1/(1−f)）
```

推导：串行部分时间恒为 `(1−f)`，并行部分从 `f` 缩到 `f/n`，总时间 `(1−f) + f/n`，加速比取其倒数。

**Gustafson 定律**：问题规模随核数增长（弱扩展），串行部分不随规模增长，则：

```text
S(n) = (1 − f) + f · n               （规模化加速比，线性增长）
```

两者的差别只在"串行时间是否随规模增长"：Amdahl 把串行时间看作**固定绝对量**，于是它成了瓶颈；Gustafson 把串行时间看作**随问题放大而摊薄的比例**，于是并行部分主导。它们不矛盾，只是描述了两个不同的问题设定——前者是"同一道题用更多核"，后者是"更多核算更大的题"。

## 6. Roofline 模型 / Roofline Model

**Roofline 模型**（Roofline model）把"性能上界（算力/带宽）可视化"（术语表），回答一个核心问题：**我的程序到底受限于算力，还是受限于访存带宽？**

它的核心量是**算术强度**（arithmetic intensity, AI）：每从 DRAM 搬入一个字节数据，程序做多少次浮点运算：

```text
AI = 总浮点运算次数 / 总 DRAM 传输字节数      （单位：FLOP/Byte）
```

给定硬件有两个"顶"：**算力顶** `P_max`（峰值 FLOP/s）与**带宽顶** `B`（峰值 GB/s，即 Bytes/s）。那么程序的可达性能不可能超过：

```text
可达性能 = min( P_max ,  AI × B )
```

`AI × B` 表示"每字节能做 AI 次运算、每秒能搬 B 字节"，故每秒最多做 `AI × B` 次运算。两条线在**拐点**（ridge point）相交：

```text
拐点 AI_ridge = P_max / B
```

- **AI < 拐点**：程序在拐点左侧，受**带宽**限制（memory-bound）——访存跟不上，算力被浪费；此时优化方向是提高 AI（复用数据、分块、减少访存）。
- **AI > 拐点**：程序在拐点右侧，受**算力**限制（compute-bound）——算法已经"用够"了每次访存，再优化要动计算本身或换更强算力。

**如何读图**：把程序测得的 AI 画到横轴，从它向上画竖线，碰到 roofline 的高度就是可达性能上界；离上界的差距 = 可优化空间（通常是缓存命中差、向量化不足、负载不均衡等造成的"天花板之下的实际点"）。Roofline 的价值在于**一次诊断定位瓶颈在"带宽"还是"算力"**，并给出优化的主攻方向，而不是预测精确值。

## 7. 实验方法论 / Experimental Methodology

性能数据极易被噪声与偶然欺骗，严谨的测量遵循几条纪律：

- **多次测量**（repeated runs）：单次运行受调度、缓存冷热、频率调节（DVFS/turbo）影响巨大，必须重复多次取统计量；
- **剔除离群值**（outliers）：个别异常慢/快的运行（系统抖动、干扰进程）会拉偏均值，应识别并报告或剔除，同时说明剔除规则；
- **置信区间**（confidence interval）：只报均值不够，要给出"均值 ± 误差范围"（如 95% 置信区间），让读者判断差异是否显著；
- **A/B 对比**（A/B comparison）：比较两个方案时，保持**除待测变量外的一切相同**（同一机器、同一数据、同一顺序、预热一致），并随机交替运行顺序以抵消漂移。

一句话原则：**报告的是"分布"而不是"一个数"，比较的是"同条件"而不是"顺手的数"**。第 4 节的均值方法选对之后，再用本节的统计纪律兜底，结论才站得住。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 响应时间 | Response time / latency | 单个任务从开始到完成的时间 |
| 吞吐量 | Throughput | 单位时间完成的任务数 |
| CPI / IPC | Cycles Per Instruction / Instructions Per Cycle | 平均每指令周期数及其倒数 |
| 基准测试 | Benchmark | 用代表性工作负载按统一规则度量性能 |
| 几何均值 | Geometric mean | 比率求均，与基准机器选择无关 |
| 调和均值 | Harmonic mean | 速率求均，n / Σ(1/xᵢ) |
| 阿姆达尔定律 | Amdahl's law | 并行加速受串行部分限制 |
| Roofline 模型 | Roofline model | 性能上界（算力/带宽）可视化模型 |
| 算术强度 | Arithmetic intensity (AI) | 每字节 DRAM 流量对应的浮点运算数（FLOP/Byte） |
| 置信区间 | Confidence interval | 估计均值所在的范围，量化不确定性 |

## 实例 / Examples

**（1）Roofline 曲线**：给定 DRAM 带宽与峰值算力，计算拐点并绘制（对数坐标）曲线。

```python
# examples/04-architecture/roofline.py
"""Roofline 模型：绘制可达性能曲线并标注拐点。运行：python roofline.py"""
import math

def attainable(AI, peak_flops, peak_bw):
    return min(peak_flops, AI * peak_bw)

if __name__ == "__main__":
    peak_flops = 1e12          # 峰值算力：1 TFLOP/s（约 8 核 × 125 GFLOP/s）
    peak_bw    = 50e9          # 峰值带宽：50 GB/s（双通道 DDR 量级）
    ridge = peak_flops / peak_bw
    print(f"算力顶 = {peak_flops/1e12:.1f} TFLOP/s，带宽顶 = {peak_bw/1e9:.0f} GB/s")
    print(f"拐点 AI_ridge = P_max / B = {ridge:.1f} FLOP/Byte")

    for ai in [0.5, 1, 2, 4, 8, 16, 20, 32, 64, 128]:
        zone = "带宽受限" if ai < ridge else "算力受限"
        print(f"  AI={ai:>5} FLOP/Byte -> 可达 {attainable(ai, peak_flops, peak_bw)/1e12:.3f}"
              f" TFLOP/s（{zone}）")

    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        import numpy as np
        xs = np.logspace(-1, 3, 300)
        ys = [attainable(x, peak_flops, peak_bw) / 1e12 for x in xs]
        plt.figure(figsize=(7, 5))
        plt.loglog(xs, ys, lw=2, label="Roofline")
        plt.axvline(ridge, color="r", ls="--", lw=1.5, label=f"ridge = {ridge:.1f} FLOP/Byte")
        plt.xlabel("算术强度 AI (FLOP/Byte)")
        plt.ylabel("可达性能 (TFLOP/s)")
        plt.title("Roofline: min(P_max, AI × B)")
        plt.legend(); plt.grid(True, which="both", ls=":", alpha=0.5)
        plt.savefig("roofline.png", dpi=150)
        print("已保存 roofline.png")
    except ImportError:
        print("（未安装 matplotlib/numpy，见上方数值表）")
```

运行方式：`python roofline.py`（本示例拐点 `AI_ridge = 20`；AI 低于 20 时性能随带宽线性上升，高于 20 后封顶在 1 TFLOP/s。）

**（2）Amdahl 与 Gustafson 曲线对比**：固定 `f=0.9`，画两条曲线，直观展示"饱和"与"线性"。

```python
# examples/04-architecture/scaling_laws.py
"""Amdahl vs Gustafson 曲线对比（f=0.9）。运行：python scaling_laws.py"""
def amdahl(f, n):    return 1.0 / ((1.0 - f) + f / n)
def gustafson(f, n): return (1.0 - f) + f * n

if __name__ == "__main__":
    f = 0.9
    ns = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024]
    print(f"{'n':>6} {'Amdahl':>8} {'Gustafson':>10}")
    for n in ns:
        print(f"{n:>6} {amdahl(f, n):>8.2f} {gustafson(f, n):>10.1f}")
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        plt.plot(ns, [amdahl(f, n) for n in ns], "o-", label="Amdahl (强扩展)")
        plt.plot(ns, [gustafson(f, n) for n in ns], "s-", label="Gustafson (弱扩展)")
        plt.xscale("log", base=2)
        plt.xlabel("核数 n (log2)"); plt.ylabel("加速比 S(n)")
        plt.legend(); plt.grid(True, which="both", ls=":", alpha=0.5)
        plt.title(f"Amdahl vs Gustafson (f={f})")
        plt.savefig("scaling_laws.png", dpi=150)
        print("已保存 scaling_laws.png")
    except ImportError:
        print("（未安装 matplotlib，见上方数值表）")
```

运行方式：`python scaling_laws.py`（`f=0.9` 时 Amdahl 上限为 `1/(1−0.9)=10`，Gustafson 在 `n=1024` 时约 `921.7`。）

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Roofline: An Insightful Visual Performance Model for Multicore Architectures
- 作者 / Authors：Samuel Williams, Andrew Waterman & David Patterson
- 发表 / Venue & Year：*Communications of the ACM*, Vol. 52, No. 4, 2009

### 背景 / Background
2009 年前后，多核已成主流，但"我的程序跑得够不够快、为什么不够快"仍缺少一个简单而统一的诊断工具。传统分析要么只谈算力、要么只谈带宽，二者割裂；而程序员面对异构的多核/多核+SIMD 系统，亟需一张"一眼看出瓶颈在哪"的图。Roofline 正是为填补这一空白而生。

### 核心方法 / Key Ideas
论文把程序与机器各抽象成一个量：程序的**算术强度**（每字节 DRAM 流量的 FLOP 数）与机器的**峰值算力 / 峰值带宽**。可达性能被两条"屋顶线"夹住：`min(P_max, AI × B)`，二者交于拐点 `P_max/B`。左半边是带宽受限区、右半边是算力受限区。作者进一步引入**多个天花板**（peak 之上还有更贴近现实的"屋顶"：如未向量化、未做指令级并行的上限），把"离理想峰值还差多少、差在哪一层"逐级可视化。论文用多个真实 kernel（稀疏矩阵、FFT、stencil 等）在 Opteron/Cell/Itanium 上验证了模型的诊断力。

### 结论 / Conclusions
Roofline 证明：性能优化应当**先定位瓶颈类型（带宽 vs 算力）再对症下药**，而不是盲目"加核"或"上向量"。一个 AI 很低的 kernel，换更强的 CPU 毫无意义——它卡在带宽上；一个 AI 很高的 kernel，则要回到算法与计算组织。模型因直观、通用、可跨平台而成为性能工程的事实标准工具。

### 对学习的启示 / Takeaways
Roofline 教会一种**"先算账再动手"**的工程师思维：动手优化前，先算出程序的 AI、找到它在图上的位置，判断它是 memory-bound 还是 compute-bound，然后只朝那个方向用力。这也呼应了本章第 4、7 节的方法论——量化不是炫技，而是为了**把有限的优化精力投到真正的瓶颈上**。

> 延伸（概述）：**Gustafson 1988 "Reevaluating Amdahl's Law"**（*CACM*）以"大规模问题"的弱扩展视角质疑 Amdahl 定律对并行潜力的悲观估计，提出规模化加速比 `S = (1−f) + f·n`，是并行计算可扩展性讨论的另一半（详见第 5 节）。

## 练习 / Exercises

1. （基础）某程序执行了 `IC = 5×10⁹` 条指令，CPI = 1.6，主频 2.5 GHz，求 CPU 执行时间；若 CPI 降到 1.2，时间变为多少？
2. （基础）已知处理器峰值 `P_max = 2 TFLOP/s`、带宽 `B = 100 GB/s`。求拐点 AI_ridge；分别判断 AI = 4 与 AI = 80 的程序属于带宽受限还是算力受限，并计算各自的可达性能上界。
3. （进阶）三个程序相对基准机的加速比分别为 `2、4、8`。分别用算术均值与几何均值汇总，并解释为什么"比率求均"应当用几何均值（提示：把基准机换成其中一台，看算术均值是否翻转）。
4. （思考）为什么"多次测量 + 置信区间 + A/B 同条件对比"是必须的？请设计一个场景：单次运行让两个本无差异的方案看起来"快了 20%"，说明噪声可能来自哪里，以及你会如何用本章方法戳破它。

## 参考资料 / References

1. Roofline: An Insightful Visual Performance Model for Multicore Architectures — Williams, S., Waterman, A., & Patterson, D., *CACM*, 2009. （本章论文精读）
2. Reevaluating Amdahl's Law — Gustafson, J. L., *CACM*, 1988. （Gustafson 定律原文）
3. Validity of the Single Processor Approach to Achieving Large Scale Computing Capabilities — Amdahl, G. M., *AFIPS*, 1967. （Amdahl 定律原文，见附录论文清单）
4. Computer Architecture: A Quantitative Approach, 6th ed. — Hennessy, J. L., & Patterson, D. A., Morgan Kaufmann. （第 1 章性能度量与 Amdahl/Roofline）
