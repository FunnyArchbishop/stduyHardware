---
module: "01"
module_title: "电路基础"
module_title_en: "Circuit Foundations"
chapter: "1.1"
title: "电学基本量与电路定律"
title_en: "Charge, Voltage, Current & Circuit Laws"
tags: [电路定律, 欧姆定律, 功耗]
level: 入门
weight: 10
---

# 1.1 电学基本量与电路定律 / Charge, Voltage, Current & Circuit Laws

> 一句话中文导语：用"水管"理解电荷、电流与电压，用欧姆定律与基尔霍夫定律把电路变成可计算的方程。
> One-sentence English lead: Understand charge, current, and voltage through the water-pipe analogy, then turn circuits into computable equations via Ohm's law and Kirchhoff's laws.

## Abstract

This chapter introduces the four fundamental electrical quantities — charge, current, voltage, and resistance — using the water-pipe analogy so that no prior physics background is required. We then build the two most important circuit laws: Ohm's law and Kirchhoff's current and voltage laws, which together let us solve resistor networks such as the voltage divider. We also relate power and energy to capacitor charge/discharge to give an intuitive preview of the chip-level dynamic power formula P = C·V²·f. Finally, we clarify exactly how much analog knowledge a digital engineer actually needs.

## 1. 电荷、电流与水管类比 / Charge, Current & the Water Analogy

一切电学现象都从**电荷**（charge）开始。电荷是物质的一种基本属性，单位是**库仑**（Coulomb, C）；单个电子携带的电荷量约为 `1.6 × 10⁻¹⁹ C`，符号为负。在电路里我们通常不关心单个电子，而关心"有多少电荷在流动"。

**电流**（current）就是电荷流动的速率：单位时间内通过某截面的电荷量。单位是**安培**（Ampere, A），定义为 `1 A = 1 C/s`。习惯上规定正电荷移动的方向为电流方向，尽管在金属导线里真正移动的是带负电的电子——所以电子实际流动方向与"电流方向"相反。初学阶段不必纠结这一点，只需记住：**电流是"流"，单位安培**。

水管类比（water analogy）是理解电路最直观的工具：

| 电路概念 | 水管类比 | 关键直觉 |
| --- | --- | --- |
| 电荷 (charge) | 水（水滴的数量） | 有多少"东西" |
| 电流 (current) | 水流速（每秒流过的水量） | 单位时间流过多少 |
| 电压 (voltage) | 水压/水位差 | 推动电荷流动的"势" |
| 电阻 (resistance) | 水管粗细/阀门 | 阻碍流动的程度 |
| 电容 (capacitance) | 储水的水箱/气球 | 能存多少电荷 |

有了这张表，后面很多公式都只是"水管数学"的翻版：电流越大，单位时间搬的电荷越多；电压差越大，电荷被"推"得越猛。

## 2. 电压、电阻与欧姆定律 / Voltage, Resistance & Ohm's Law

**电压**（voltage）是电势能之差，可以理解为"单位电荷所具有的推动能力"，单位是**伏特**（Volt, V）。它永远是一个"两点之间"的相对量：我们说"某点电压是 3.3 V"，默认是相对参考点（地，ground，记为 `GND`，0 V）而言的。就像我们说"这栋楼 30 米高"，是相对地面而言。

**电阻**（resistance）是阻碍电流的元件特性，单位是**欧姆**（Ohm, Ω）。导线近似电阻为 0，而绝缘体电阻极大。

**欧姆定律**（Ohm's law）把这三者串成最简单也最重要的关系：

```text
V = I · R      （电压 = 电流 × 电阻）
```

等价形式：`I = V / R`、`R = V / I`。它的水管解释是：水压越大、管道越粗（电阻越小），水流就越快。欧姆定律适用于**线性电阻**（阻值不随电压变化的理想元件），真实器件要复杂得多，但它是所有电路分析的起点。

一个立即有用的推论：当电阻 `R = 10 kΩ`（即 10,000 Ω）两端加上 `5 V` 电压时，流过它的电流为：

```text
I = V / R = 5 V / 10 kΩ = 0.5 mA
```

数字电路里最常见的量级就是"伏特"与"毫安/微安"：供电 0.8~3.3 V，电流从微安到安培不等。

## 3. 电容与充放电 / Capacitance & Charge/Discharge

**电容**（capacitance）是存储电荷的能力，单位是**法拉**（Farad, F）。1 法很大，实际芯片里常见的是皮法（pF, 10⁻¹² F）甚至飞法（fF, 10⁻¹⁵ F）。一个电容在电压 `V` 下储存的电荷量满足：

```text
Q = C · V      （电荷 = 电容 × 电压）
```

电容的水管类比是一个"接在水管上的气球"：水流（电流）先要把气球撑大（充电压上升），气球里的水压（电容电压）才会升高。这个类比直接带来两条重要直觉：

1. **电压不能突变**：气球要一点点被吹大，所以电容两端的电压是"渐变"的，只能以有限速率上升/下降。这正是一切数字电路"延迟"的物理根源——后面我们会反复遇到。
2. **电流"提前于"电压**：当你给电容充电流时，一开始水流很大（电容像短路），随着气球越鼓，水流越来越小（电容像断路）。因此**电容对直流最终表现为开路，对快速变化的信号表现为低阻抗通路**。

给电容充电的精确曲线是指数函数。一个电容 `C` 经电阻 `R` 从 0 V 向电源 `Vdd` 充电时，电压随时间变化为：

```text
V(t) = Vdd · (1 − e^(−t/RC))
```

其中 `τ = R·C` 称为**时间常数**（time constant），单位是秒，表示电压充到约 `63.2%` 所需的时间。`τ` 越小，电路"反应"越快。第 3 节实例会用几行 Python 数值计算这条曲线。

## 4. 功率与能量：从灯泡到芯片功耗 / Power & Energy

**功率**（power）是能量消耗的速率，单位是**瓦特**（Watt, W），`1 W = 1 J/s`。电阻上消耗的功率为：

```text
P = V · I = I² · R = V² / R
```

灯泡发热、导线损耗都是这个公式。但芯片的动态功耗来自一个完全不同的机制——**给电容反复充放电**。

想象芯片里一根信号线从一个逻辑电平翻转到另一个：它本质上是一个电容 `C`，每一次从 0 充到电源电压 `V`，都要消耗能量。单次给电容充到 `V` 所需的能量是 `½·C·V²`；而一个完整翻转周期（充上去再放下来）总共消耗 `C·V²`。如果每秒翻转 `f` 次，那么：

```text
P = C · V² · f      （动态功耗 ≈ 活动率 × 负载电容 × 电压² × 频率）
```

这个公式是芯片功耗的"第一性原理"，值得反复咀嚼它的每一项：

- **C**：翻转的负载电容（所有连到该节点的栅极、导线电容之和），越小越省电。
- **V²**：电压是**平方**关系！电压从 1.2 V 降到 0.8 V，功耗直接降为 `(0.8/1.2)² ≈ 44%`。这就是为什么几十年来芯片供电电压一路从 5 V 降到 1 V 以下——**降压是省电最有效的手段**。
- **f**：翻转频率，翻转越频繁越费电（所以"闲置不翻转"的电路几乎不耗动态功耗）。

严格地说还应乘一个**活动因子**（activity factor）`α`（表示平均每周期实际翻转的比例），得到 `P = α·C·V²·f`。在本书中我们先用 `P = C·V²·f` 建立直觉，后续模块再细化。请记住这条贯穿全书的主线：**能量 = 搬电荷，功耗 = 搬电荷 × 搬多快**。

## 5. 基尔霍夫电流/电压定律 / Kirchhoff's Laws

欧姆定律只能解决"一个电阻"的问题；面对一个网络，我们需要**基尔霍夫定律**（Kirchhoff's laws），它其实是两条"守恒律"：

**基尔霍夫电流定律**（Kirchhoff's Current Law, KCL）：流入任一节点的电流之和等于流出该节点的电流之和。本质是**电荷守恒**——电荷不会凭空产生或消失，一个节点不能"囤积"电荷。水管类比：多条支管汇合点，进水量一定等于出水量。

```text
Σ I_in = Σ I_out      （对任意节点）
```

**基尔霍夫电压定律**（Kirchhoff's Voltage Law, KVL）：沿任意闭合回路绕行一圈，所有电压降的代数和为 0。本质是**能量守恒**——单位电荷绕一圈回到原点，势能必须恢复原值。水管类比：水从高处流下，落差全部消耗在沿途的"阻力"上。

```text
Σ V_drop = 0      （对任意闭合回路）
```

KCL 与 KVL 加上欧姆定律，就构成解任意电阻网络的完整工具。下面两个小节是它们最常用的两个"成品结论"。

## 6. 电阻串并联与分压器 / Series, Parallel & the Voltage Divider

**串联**（series）：电流只有一条路。总电阻为各电阻之和：

```text
R_total = R1 + R2 + ... + Rn
```

**并联**（parallel）：两端电压相同，电流分流。总电阻的倒数等于各电阻倒数之和：

```text
1/R_total = 1/R1 + 1/R2 + ... + 1/Rn
```

两条电阻相等时，串联翻倍、并联减半——这正是水管"串起来变长、并起来变粗"。

由串联直接推出数字与模拟电路里出现频率最高的一个结构——**分压器**（voltage divider）：两个电阻串联，从中间抽头取电压：

```text
Vout = Vin · R2 / (R1 + R2)
```

它能把一个参考电压"按比例缩小"，用于电平检测、传感器接口、偏置电路等。例如 `Vin = 3.3 V`，`R1 = 10 kΩ`，`R2 = 10 kΩ`，则 `Vout = 3.3 × 10k/(10k+10k) = 1.65 V`，正好是输入的一半。分压器还有一个重要局限：当抽头后面接有负载时，负载电阻会与 `R2` 并联而"拉低"输出电压——这是理解"负载效应"的第一课。

## 7. 数字工程师需要多少模拟知识 / How Much Analog a Digital Engineer Needs

初学者常问：我要做数字芯片，还要不要学模拟电路？答案是——**不需要成为模拟设计师，但必须建立"模拟直觉"**。数字电路的真实世界是模拟的：

- 逻辑 0/1 本质是连续电压落在某个区间内的"约定"，而不是物理上的突变；
- 信号从 0 变到 1 需要时间（电容充放电），这就是延迟；
- 噪声、串扰、压降（IR drop）都可能把"本应是 1"的电压拉偏。

因此本模块只要求你掌握本章这几样：电荷/电流/电压/电阻/电容的定义、欧姆定律、KCL/KVL、分压器、RC 充电曲线、以及 `P = C·V²·f`。有了这套"最小模拟工具箱"，第 1.2 节的 MOSFET、第 1.3 节的噪声容限与延迟，乃至模块 02 的时序分析，都能顺理成章地展开。反过来，凡是超出这个范围的模拟内容（运放、频率响应、负反馈、噪声谱密度等），本工具一概不深入。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 电荷 | Charge | 物质基本属性，单位库仑（C），单电子约 1.6×10⁻¹⁹ C |
| 电流 | Current | 电荷流动速率，单位安培（A），1 A = 1 C/s |
| 电压 | Voltage | 单位电荷的电势能差，单位伏特（V），相对参考点而言 |
| 电阻 | Resistance | 阻碍电流的元件特性，单位欧姆（Ω） |
| 电容 | Capacitance | 存储电荷的能力，单位法拉（F），Q = C·V |
| 欧姆定律 | Ohm's law | 线性电阻上 V = I·R |
| 基尔霍夫定律 | Kirchhoff's laws | KCL（电荷守恒）与 KVL（能量守恒） |
| 时间常数 | Time constant | τ = RC，充电到约 63.2% 所需时间 |
| 动态功耗 | Dynamic power | 电容反复充放电的功耗，P = α·C·V²·f |

## 实例 / Examples

先做一个分压器计算小程序，再做 RC 充电曲线的数值计算（欧拉法）。

```python
# examples/01-circuits/voltage_divider.py
"""分压器计算：Vout = Vin * R2 / (R1 + R2)。运行：python voltage_divider.py"""

def voltage_divider(vin, r1, r2):
    """返回分压器输出电压（单位：伏特）。"""
    return vin * r2 / (r1 + r2)

if __name__ == "__main__":
    vin, r1 = 3.3, 10_000.0          # 输入 3.3V，R1 = 10kΩ
    for r2 in [1_000.0, 4_700.0, 10_000.0, 22_000.0]:
        vout = voltage_divider(vin, r1, r2)
        print(f"Vin={vin}V, R1={r1/1e3:.1f}kΩ, R2={r2/1e3:.1f}kΩ "
              f"-> Vout = {vout:.3f} V")
```

运行方式：`python voltage_divider.py`

```python
# examples/01-circuits/rc_charge.py
"""RC 充电曲线数值计算（欧拉法），与解析解对比。运行：python rc_charge.py"""
import math

def rc_charge_euler(vdd=3.3, R=1000.0, C=1e-6, dt=1e-5, steps=500):
    """欧拉法求解 V(t) = Vdd(1 - e^(-t/RC))。tau = R*C = 1ms，共 5ms。"""
    v = 0.0
    tau = R * C
    rows = []
    for i in range(steps + 1):
        t = i * dt
        dv = (vdd - v) / tau * dt     # 电容电流 (Vdd-v)/R，dv = i*dt/C
        v += dv
        exact = vdd * (1 - math.exp(-t / tau))
        rows.append((t, v, exact))
    return rows

if __name__ == "__main__":
    print(f"{'t (ms)':>8} {'euler (V)':>10} {'exact (V)':>10} {'err':>8}")
    for t, v, exact in rc_charge_euler()[::50]:   # 每 50 步取一个点
        print(f"{t*1e3:8.3f} {v:10.3f} {exact:10.3f} {abs(v-exact):8.4f}")
```

运行方式：`python rc_charge.py`（约 5 个时间常数后，电压充到 3.3 V 的 99% 以上，欧拉解与解析解误差很小。）

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Cramming More Components onto Integrated Circuits
- 作者 / Authors：Gordon E. Moore
- 发表 / Venue & Year：*Electronics*, Volume 38, Number 8, 1965

### 背景 / Background
1965 年，集成电路（integrated circuit, IC）刚诞生几年，业界主流还是用一个个分立元件在电路板上搭电路。当时的普遍看法是"集成度越高，良率越低、成本越高"，很多人质疑把许多元件"挤"进同一块硅片是否划算。Moore 以仙童半导体（Fairchild）的实际数据为样本，试图回答：把更多元件集成进一颗芯片，到底值不值、能走多远。

### 核心方法 / Key Ideas
Moore 的方法朴素而有力：观察过去几年（1959–1965）每个集成电路上元件数的实际增长曲线，发现它大致**每年翻一番**，并据此外推。他预测到 1975 年单颗芯片上可容纳约 6.5 万个元件，还论证了集成的三重收益——**成本下降**（分摊到每个元件的制造成本随集成度上升而降低）、**可靠性提高**（互连焊点减少）、**速度提升**（片上连线更短、寄生参数更小）。这就是后来被称为**摩尔定律**（Moore's law）的经验规律（1975 年 Moore 本人把翻番周期修正为约每两年一次）。

### 结论 / Conclusions
论文的核心结论是：集成度将长期按指数增长，"把更多元件塞进芯片"不仅可行，而且是赢得性能与成本优势的关键路径。这篇文章在 1965 年更多是一篇前瞻性的行业分析，却意外成为整个半导体工业此后几十年的"自我实现预言"——厂商们把它当作路线图去追赶。

### 对学习的启示 / Takeaways
从**集成度**视角，它告诉我们芯片的本质逻辑：单位面积上放更多晶体管，让每个功能更便宜、更快、更可靠。从**功耗**视角则有一条隐藏线索——虽然单颗芯片的晶体管数翻了上千倍，但每个晶体管每瓦性能也在同步改善（这要靠下一篇 Dennard 的缩放律来解释）。理解"集成度—性能—功耗"这三者的张力，是本模块乃至全书反复出现的主线。

## 练习 / Exercises

1. （基础）某电阻 `R = 4.7 kΩ` 两端电压为 `3.3 V`，求流过它的电流与它消耗的功率。
2. （基础）`Vin = 5 V`，`R1 = 10 kΩ`，`R2 = 3.3 kΩ`，计算分压器输出 `Vout`；若在 `Vout` 处再并联一个 `10 kΩ` 的负载，输出变为多少？（提示：先算 `R2` 与负载并联后的等效电阻。）
3. （进阶）一个电容 `C = 10 pF` 经 `R = 1 kΩ` 从 0 V 向 `1.0 V` 充电。求时间常数 `τ`；若某逻辑门把它当作负载，在 `1 GHz` 频率下每周期都翻转一次，估算动态功耗（用 `P = C·V²·f`）。
4. （思考）为什么动态功耗公式里电压是平方项而频率只是一次项？据此解释：为什么芯片设计者宁可用更多晶体管（增大 C）也要拼命降低供电电压（降低 V）？

## 参考资料 / References

1. Cramming More Components onto Integrated Circuits — Gordon E. Moore, *Electronics*, 1965. （论文精读原文）
2. 电路基础 — Horowitz, P., & Hill, W. *The Art of Electronics*. Cambridge University Press. （经典教材，电阻/电容/分压器章节）
3. 动态功耗公式 P = α·C·V²·f 的推导 — Weste, N. H. E., & Harris, D. M. *CMOS VLSI Design*. Pearson.
