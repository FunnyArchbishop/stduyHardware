---
module: "01"
module_title: "电路基础"
module_title_en: "Circuit Foundations"
chapter: "1.3"
title: "从模拟到数字：噪声容限与传播延迟"
title_en: "Logic Levels, Noise Margins & Propagation Delay"
tags: [噪声容限, 传播延迟, 信号完整性]
level: 入门
weight: 30
---

# 1.3 从模拟到数字：噪声容限与传播延迟 / Logic Levels, Noise Margins & Propagation Delay

> 一句话中文导语：数字电路的可靠性来自"把连续世界约束进离散区间"，而速度则来自对传播延迟的精确掌控。
> One-sentence English lead: Digital reliability comes from constraining a continuous world into discrete ranges, and speed comes from precisely managing propagation delay.

## Abstract

This chapter explains why digital circuits are reliable even though their underlying physics is analog. We define the four logic-level voltages VOH, VOL, VIH, and VIL, derive the noise margins NMH and NML from the inverter's transfer characteristic, and connect gain to the steepness of the transition region. We then define propagation delay tpd at the 50% crossing points and show how fan-out and load capacitance increase delay. A brief introduction to signal integrity — crosstalk, IR drop, and power integrity — closes the analog-to-digital story, and we preview how these ideas prepare the reader for timing analysis in module 02.

## 1. 为什么数字电路可靠 / Why Digital Circuits Are Reliable

上一章的 VTC 揭示了一个根本事实：芯片里的"0"和"1"并不是物理上的两个确定电压，而是**连续电压落在约定区间里的解释**。真实的导线会受噪声（noise）、串扰、电源波动干扰，输出电压绝不会精确等于 1.8 V 或 0 V——它总是带着偏差。

数字电路之所以可靠，靠的不是"物理量精确"，而是**容错的设计哲学**：把连续电压轴划分成几个互不相连的区间——

- 低于某个上限的电压一律解释为逻辑 0；
- 高于某个下限的电压一律解释为逻辑 1；
- 中间留出一段"禁区"，不允许合法信号停留。

只要噪声造成的偏差**不把电压推出所属区间**，逻辑值就依然正确。这与模拟电路完全不同：模拟电路里任何一点噪声都是对信号的直接污染；而数字电路靠"量化 + 再生"把噪声挡在门外。每一级逻辑门不仅输出逻辑值，还**重新整形**（regenerate）信号，把略有偏差的输入拉回到接近标准的高低电平。正是这种"每级再生"的机制，让数字系统能级联成千上万级而不累积噪声。

## 2. VOH / VOL / VIH / VIL 与噪声容限 / Logic Levels & Noise Margins

要把上面的直觉变成可计算的量，需要定义四个关键电压。它们都是从反相器（或任意门）的 VTC 上读取的：

- **VOH**（output high voltage）：输出为逻辑 1 时，保证输出的**最低**电压。
- **VOL**（output low voltage）：输出为逻辑 0 时，保证输出的**最高**电压。
- **VIH**（input high voltage）：输入能被可靠识别为逻辑 1 的**最低**电压。
- **VIL**（input low voltage）：输入能被可靠识别为逻辑 0 的**最高**电压。

它们的关系是：`0 < VOL < VIL < VIH < VOH < Vdd`。注意输入与输出是**两套**阈值——一个门"输出什么"由 VOH/VOL 保证，"接受什么"由 VIH/VIL 保证。两套阈值之间的差距，就是系统能容忍的噪声幅度：

```text
NMH = VOH − VIH      （高电平噪声容限，noise margin high）
NML = VIL − VOL      （低电平噪声容限，noise margin low）
```

**噪声容限**（noise margin）的物理含义：叠加在信号上的噪声只要不超过 `NML`（对低电平）或 `NMH`（对高电平），后一级门仍能正确解读。数值越大，抗干扰能力越强。举一个典型例子：若 `Vdd = 1.8 V`、`VOH = 1.6 V`、`VOL = 0.2 V`、`VIH = 1.2 V`、`VIL = 0.6 V`，则 `NMH = 1.6 − 1.2 = 0.4 V`，`NML = 0.6 − 0.2 = 0.4 V`。

> 一个容易被忽略的细节：**噪声容限不是由 VTC 直接"标"出来的，而是由工程规范（数据手册/标准单元库）保证的**。设计者保证"输出最坏情况 ≥ VOH 或 ≤ VOL"，同时"输入在 [VIL, VIH] 之外才被可靠识别"，二者配合才构成完整的容限体系。

## 3. 传递特性曲线与增益 / Transfer Characteristic & Gain

噪声容限的数值来自 VTC 的"陡峭程度"。理想反相器 VTC 在切换阈值处是**垂直**的——输入哪怕只变化无穷小，输出就从 0 跳到 1。真实 VTC 的过渡区有一定宽度，其斜率就是**增益**（gain）：

```text
gain = |dVout / dVin|      在切换阈值附近取最大值
```

增益越大的门，过渡区越窄，噪声容限越大，越接近理想开关。定性来说：过渡区窄意味着输入必须非常接近切换阈值才能让输出停在"非法"的中间态，因此合法输入区 [0, VIL] 和 [VIH, Vdd] 都更宽。这也是为什么设计者追求"陡峭、对称"的 VTC——它既是抗噪能力的来源，也是下一章讨论传播延迟时的重要背景。

## 4. 传播延迟 tpd / Propagation Delay

噪声容限回答"信号有多抗干扰"，**传播延迟**（propagation delay, `tpd`）回答"信号传得有多快"。它的标准定义基于 50% 点：看输入波形从 0 到 1 的翻转，取输入到达 50%（即 `Vdd/2`）的时刻，与输出到达 50% 的时刻，二者之差就是延迟。

- **tpLH**（low-to-high）：输出从 0 翻到 1 时的延迟；
- **tpHL**（high-to-low）：输出从 1 翻到 0 时的延迟。

由于上拉（PMOS）与下拉（NMOS）的驱动能力通常不同，`tpLH` 与 `tpHL` 往往不相等。工程上常用二者的平均值：

```text
tpd = (tpLH + tpHL) / 2
```

从上一章我们知道，延迟的物理来源是"驱动电阻 × 负载电容"的 RC 充放电。因此 `tpd ∝ R·C`：负载电容越大、驱动越弱（电阻越大），延迟越长。这条关系是模块 02 时序分析里"关键路径延迟 = Σ 各级门延迟"的直接依据。

## 5. 扇出与负载电容 / Fan-out & Load Capacitance

**扇出**（fan-out）是一个门输出能驱动多少个同类门的输入。扇出越大，输出端看到的**负载电容**越大——因为每个被驱动的输入都是一颗栅极电容，它们并联在一起：

```text
C_load = C_self + N · C_gate
```

其中 `C_self` 是导线与门自身的寄生电容，`N` 是扇出数，`C_gate` 是单个输入栅极的电容。代回 `tpd ∝ R·C`：扇出越大，延迟越长。这就是为什么"一个门带 50 个输入"会明显变慢——不是逻辑错了，而是驱动能力不够、充放电太慢。设计者在延迟与面积/功耗之间做权衡：需要大扇出时，就要加大驱动管的尺寸（降低 `R`）或插入缓冲器（buffer）逐级放大驱动能力。

## 6. 信号完整性概念简介 / Signal Integrity: A Brief Introduction

噪声与延迟落到芯片物理层面，就构成**信号完整性**（signal integrity, SI）问题。这里只做概念性扫盲：

- **串扰**（crosstalk）：两条相邻导线的寄生电容/互感，使一条线上的翻转在另一条线上"感应"出毛刺。线越近、翻转越快，串扰越严重。它可能让受害线的电压越出噪声容限区间，造成逻辑错误。
- **IR drop**（压降）：供电网络本身有电阻，电流流过时在电源/地线上产生 `ΔV = I·R` 的压降。远离供电点的单元实际拿到的 `Vdd` 偏低，可能低于规格要求，导致该处门的 VOH 下降、延迟变慢。
- **电源完整性**（power integrity, PI）：供电网络（电源/地网格、去耦电容）能否在大量门同时翻转的瞬间稳定供流，抑制电压波动。它与 IR drop 是一体两面——一个管"平均压降"，一个管"瞬时波动"。

这三者共同提醒我们：**芯片不是一个理想电路图，而是一张由电阻、电容、电感交织成的物理网络**。噪声容限与传播延迟正是在这张网络上被"实际兑现"的指标。

## 7. 为模块 02 时序分析铺路 / Bridging to Timing Analysis

本章的三条主线，恰好是模块 02（数字逻辑设计）里时序分析的全部前奏：

1. **逻辑电平与噪声容限** → 定义了"合法 0/1"的边界，是亚稳态、建立/保持时间讨论的物理背景；
2. **传播延迟 tpd** → 累积成路径延迟，是"时钟周期必须大于最长路径延迟"这一时序约束的核心；
3. **负载电容与扇出** → 决定每一级门的延迟大小，是静态时序分析（STA）中"单元延迟查表"的依据。

下一模块会引入触发器（flip-flop）、建立时间/保持时间、时钟周期等概念。到那时你会发现：本章反复强调的"RC 延迟""50% 点""最坏情况"并不是抽象的电路理论，而是时序约束里一个个具体的数字。**电路（模拟）与逻辑（数字）从来不是两件事，而是一枚硬币的两面。**

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 逻辑电平 | Logic level | 用电压区间表示逻辑 0/1 的约定 |
| 噪声容限 | Noise margin | 逻辑电平抗干扰的能力范围 |
| VOH / VOL | Output high/low voltage | 输出为 1/0 时保证的最低/最高电压 |
| VIH / VIL | Input high/low voltage | 输入被识别为 1/0 的最低/最高电压 |
| 传播延迟 | Propagation delay (tpd) | 输入变化到输出稳定的时间 |
| 增益 | Gain | VTC 在切换阈值处的斜率 dVout/dVin |
| 扇出 | Fan-out | 一个输出能驱动的同类输入数量 |
| 串扰 | Crosstalk | 相邻线间寄生耦合导致的干扰 |
| IR drop | IR drop | 供电网络电阻引起的电源压降 |

## 实例 / Examples

先用手算验证噪声容限，再用 Python 绘制理想与真实反相器的传递特性曲线。

### 8.1 噪声容限计算表 / Noise Margin Table

| 参数 | 值 | 说明 |
| --- | --- | --- |
| Vdd | 1.80 V | 电源电压 |
| VOH | 1.60 V | 输出高电平下限 |
| VOL | 0.20 V | 输出低电平上限 |
| VIH | 1.20 V | 输入高电平下限 |
| VIL | 0.60 V | 输入低电平上限 |
| **NMH = VOH − VIH** | **0.40 V** | 高电平噪声容限 |
| **NML = VIL − VOL** | **0.40 V** | 低电平噪声容限 |

### 8.2 传递特性曲线 / Transfer Characteristic Plot

```python
# examples/01-circuits/vtc.py
"""反相器传递特性曲线。有 matplotlib 时绘图，否则打印 ASCII 图。
运行：python vtc.py"""
import math

VDD = 1.8

def ideal_vtc(vin):
    """理想反相器：输入低于 Vdd/2 输出 1，否则输出 0。"""
    return VDD if vin < VDD / 2 else 0.0

def real_vtc(vin, gain=20.0):
    """用 logistic 函数近似真实反相器的 S 形 VTC。"""
    return VDD / (1.0 + math.exp(gain * (vin - VDD / 2) / VDD))

def ascii_plot():
    print("Vin    Vout(real)   Vout(ideal)")
    for i in range(19):
        vin = i * VDD / 18
        vr = real_vtc(vin)
        vi = ideal_vtc(vin)
        bar = '#' * int(vr / VDD * 40)
        print(f"{vin:5.2f}  {vr:7.3f}      {vi:6.3f}   {bar}")

if __name__ == "__main__":
    try:
        import matplotlib.pyplot as plt
        xs = [i * VDD / 200 for i in range(201)]
        plt.plot(xs, [real_vtc(x) for x in xs], label="real (logistic)")
        plt.plot(xs, [ideal_vtc(x) for x in xs], label="ideal", linestyle="--")
        plt.xlabel("Vin (V)"); plt.ylabel("Vout (V)")
        plt.title("Inverter Voltage Transfer Characteristic")
        plt.legend(); plt.grid(True)
        plt.show()
    except ImportError:
        ascii_plot()
```

运行方式：`python vtc.py`（安装了 matplotlib 时弹出曲线图；否则打印 ASCII 直方图，同样能看出真实 VTC 的 S 形过渡区与理想阶梯的差别。）

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：A 30 Year Retrospective on Dennard's MOSFET Scaling Paper
- 作者 / Authors：Mark Bohr
- 发表 / Venue & Year：*IEEE Solid-State Circuits Society Newsletter*, Volume 12, Issue 1, 2009

### 背景 / Background
2009 年恰逢 Dennard 1974 年缩放论文发表 30 周年（实际是 35 周年，Bohr 以"30 年"为题回顾其影响）。此时行业正处在深刻转折点：供电电压已降至 1 V 量级，难以继续随尺寸等比下降；频率增长基本停滞，多核取代了单核的持续提速；漏电流成为功耗的主导。回顾缩放律，既是致敬，更是解释"我们为什么走到了这一步"。

### 核心方法 / Key Ideas
Bohr 把 Dennard 缩放逐条与现实对照：尺寸确实持续缩小（摩尔定律仍在），但**电压没有按 1/κ 缩小**，因为阈值电压不能无限下降——降得太低会导致亚阈值漏电流指数级上升。于是恒定电场缩放被打破，出现两条偏离：其一，电场随缩小而增强，速度提升不再"免费"；其二，功耗密度随集成度上升而上升，"功耗墙"（power wall）出现。文章由此勾勒出缩放律"有效区间"的边界。

### 结论 / Conclusions
Dennard 缩放的"红利期"大约持续到 2000 年代中期，此后芯片性能的提升越来越多地依赖架构创新（多核、专用加速）而非单纯依赖工艺缩小与提频。文章肯定了 Dennard 论文的历史地位，同时指出其理想化假设在深亚微米/纳米时代已不再成立，行业必须转向新的省电与提速策略。

### 对学习的启示 / Takeaways
这篇回顾把第 1.2 节 Dennard 论文"接了地气"：缩放律是一段有起止的历史，而非永恒定律。对本模块的启示很直接——既然电压不能无限降，那么**噪声容限与漏电流的权衡**就成了硬约束：降 Vdd 省动态功耗，却抬高漏电流、压缩噪声容限。理解了这一点，再看 `P = C·V²·f`、亚阈值漏电、以及模块 02 的时序约束，就有了一个统一的历史与物理框架。

## 练习 / Exercises

1. （基础）某工艺参数为 `VOH = 1.5 V`、`VOL = 0.3 V`、`VIH = 1.1 V`、`VIL = 0.7 V`。求 `NMH` 与 `NML`；若某信号线上叠加了 `0.45 V` 的噪声，它还能被可靠识别吗？
2. （基础）解释为什么说"数字电路靠每级再生而非绝对精确来抵抗噪声"？噪声容限在这个机制里扮演什么角色？
3. （进阶）某反相器扇出从 1 增加到 4，负载电容从 `C1` 变为 `C4 = C_self + 4·C_gate`。若 `C_gate = 2 fF`、`C_self = 2 fF`，延迟 `tpd ∝ R·C`，问延迟增大了多少倍？
4. （思考）为什么降低 `Vdd` 会同时影响动态功耗、静态功耗与噪声容限三者？试着用本章的公式与概念说明这三者之间的矛盾，并预测工程师可能的取舍。

## 参考资料 / References

1. A 30 Year Retrospective on Dennard's MOSFET Scaling Paper — Mark Bohr, *IEEE Solid-State Circuits Society Newsletter*, 2009. （论文精读原文）
2. Digital Integrated Circuits: A Design Perspective — Rabaey, J. M., Chandrakasan, A., & Nikolić, B. Prentice Hall. （逻辑电平、噪声容限、扇出与传播延迟）
3. CMOS VLSI Design: A Circuits and Systems Perspective — Weste, N. H. E., & Harris, D. M. Pearson. （VTC、Elmore 延迟、信号完整性）
