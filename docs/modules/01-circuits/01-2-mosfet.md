---
module: "01"
module_title: "电路基础"
module_title_en: "Circuit Foundations"
chapter: "1.2"
title: "MOSFET 与 CMOS 反相器"
title_en: "MOSFET & the CMOS Inverter"
tags: [MOSFET, CMOS, 反相器, 功耗]
level: 入门
weight: 20
---

# 1.2 MOSFET 与 CMOS 反相器 / MOSFET & the CMOS Inverter

> 一句话中文导语：把晶体管看成"电压控制的水龙头"，用它搭出数字世界最基础的门——CMOS 反相器。
> One-sentence English lead: Treat the transistor as a voltage-controlled valve and use it to build the most fundamental digital gate — the CMOS inverter.

## Abstract

This chapter builds the bridge from the previous chapter's passive components to the active transistor. We develop a qualitative picture of semiconductors — silicon, doping, and the PN junction — just enough to explain how a MOSFET acts as a voltage-controlled switch. We then assemble NMOS and PMOS into the CMOS inverter, examine its voltage transfer characteristic and its mapping to logic levels, and separate static (leakage) power from dynamic (switching) power. Finally, we introduce RC delay and the Elmore delay concept, giving the physical origin of gate delay.

## 1. 半导体直觉 / Semiconductor Intuition

前面一章处理的是电阻、电容这些"被动"元件。要造出能**计算**的电路，需要一种能被电信号"控制"的开关——**晶体管**（transistor）。现代芯片里的晶体管几乎都是 **MOSFET**（Metal-Oxide-Semiconductor Field-Effect Transistor，金属-氧化物-半导体场效应晶体管）。理解它只需要一点点半导体直觉，不需要任何固体物理公式。

**硅**（silicon, Si）是半导体：它导电性介于导体（铜）与绝缘体（玻璃）之间。纯硅晶体里每个原子都与四个邻居"分享"电子，形成稳定的共价键，几乎没有自由电子，因此接近绝缘。**掺杂**（doping）就是往硅里"掺一点点杂质"，刻意制造出自由电荷：

- 掺入多一个外层电子的元素（如磷），得到多余电子 → **N 型**（N-type），靠电子导电；
- 掺入少一个电子的元素（如硼），留下一个"空位"（空穴，hole）→ **P 型**（P-type），靠空穴导电。

把 P 型区和 N 型区紧贴在一起，就形成 **PN 结**（PN junction）。一句话定性：它像"单向阀门"——一个方向容易导通，反方向基本截止。这个单向导电性正是**二极管**（diode）和一切晶体管的基础。

## 2. NMOS 与 PMOS：栅极控制的开关 / NMOS & PMOS as Switches

MOSFET 有四个端子：**栅极**（Gate, G）、**源极**（Source, S）、**漏极**（Drain, D）和**体/衬底**（Body/Bulk, B）。我们只关心前三个：源极和漏极之间是一条"可被栅极控制导电与否"的沟道（channel），而栅极就像**水龙头的旋钮**——栅极电压决定源漏之间"通"还是"断"。

**NMOS**（N 沟道 MOSFET）在 P 型衬底里做两个 N 型区作为源/漏。当栅极电压 `Vgs` 超过一个临界值——**阈值电压**（threshold voltage, `Vth`）——栅极下的衬底表面被"翻"成导电的 N 型沟道，源漏导通；`Vgs < Vth` 时沟道关闭，源漏截止。因此：

```text
NMOS: 栅极高电平(1) → 导通(相当于闭合开关)，低电平(0) → 截止(断开)
```

**PMOS**（P 沟道 MOSFET）正好相反：`Vgs` 低于 `-Vth`（即栅极相对源极足够"负"）时导通。把 PMOS 的源极接到高电平 `Vdd`，那么：

```text
PMOS: 栅极低电平(0) → 导通，高电平(1) → 截止
```

把这两种"互补"的开关记牢，整个数字世界就打开了：**NMOS 擅长把输出拉到低电平（0），PMOS 擅长把输出拉到高电平（1）**。所以人们给它们起了形象的外号——NMOS 是"下拉"（pull-down）器件，PMOS 是"上拉"（pull-up）器件。

> 提醒：以上是"开关模型"（switch model），是数字设计的标准近似。真实的 MOSFET 导通时也有导通电阻、也有非理想的电流-电压关系，但开关模型已足以支撑 99% 的数字设计推理。

## 3. CMOS 反相器结构 / The CMOS Inverter

**CMOS**（Complementary MOS，互补金属氧化物半导体）就是把一个 PMOS 和一个 NMOS 串起来：PMOS 的源极接电源 `Vdd`，NMOS 的源极接地 `GND`，两个栅极接同一个输入 `in`，两个漏极接同一个输出 `out`。

```text
         Vdd
          |
        --| PMOS  (上拉网络, pull-up)
          |
          +---- out
          |
        --| NMOS  (下拉网络, pull-down)
          |
         GND
```

- 当 `in = 0`：PMOS 导通、NMOS 截止 → 输出通过 PMOS 连到 `Vdd`，`out = 1`。
- 当 `in = 1`：PMOS 截止、NMOS 导通 → 输出通过 NMOS 连到 `GND`，`out = 0`。

于是 `out = NOT in`，这就是**反相器**（inverter），是所有 CMOS 数字电路的基本积木。它的精妙之处在于**互补导通**：无论输入是 0 还是 1，上拉与下拉两个网络**永远不同时导通**，因此从 `Vdd` 到 `GND` 之间不会形成一条直流通路。理想情况下稳态时没有直流电流流过——这正是 CMOS 比早期 NMOS-only 逻辑省电的根本原因，也是"互补"二字的含义。

## 4. 输入输出特性与逻辑电平 / Voltage Transfer Characteristic & Logic Levels

我们关心：输入电压连续变化时，输出电压如何变化？这条曲线叫**电压传输特性**（Voltage Transfer Characteristic, VTC）。理想反相器的 VTC 是一个"阶梯"——输入低于某点立即翻到 1，高于某点立即翻到 0。真实反相器的 VTC 是一条平滑的 S 形曲线：

- 输入很低（接近 0）时，NMOS 截止、PMOS 导通，输出接近 `Vdd`（1）；
- 输入很高（接近 `Vdd`）时，PMOS 截止、NMOS 导通，输出接近 0；
- 输入在中间某个"切换阈值"（switching threshold，理想反相器约为 `Vdd/2`）附近时，两只管子**同时部分导通**，输出对输入的微小变化极敏感——这一段曲线非常陡峭，斜率（增益）很大。

VTC 与"逻辑电平"的对应关系是下一章的核心主题：我们把连续的电压空间划分成"合法 0 区""合法 1 区"和一个"禁区"，数字电路靠这种划分获得抗干扰能力。本节只需记住一个结论：**输出高电平接近 Vdd、输出低电平接近 0，中间那段陡峭的过渡区决定了噪声容限的大小**。

## 5. 功耗：静态与动态 / Static & Dynamic Power

上一章我们知道动态功耗 `P = α·C·V²·f` 来自电容充放电。在 CMOS 反相器里，每次输出翻转，都要给负载电容（下一级栅极电容 + 导线电容）充/放电一次，这部分就是**动态功耗**（dynamic power）。

还有一类功耗，即使电路完全"静止"（时钟停住、不翻转）也存在，叫**静态功耗**（static power）。它主要来自**亚阈值漏电流**（subthreshold leakage）：MOSFET 在 `Vgs < Vth` 时本应截止，但实际上源漏之间仍会"渗"出一丝极微小的电流。单管漏电流是皮安~纳安级，但一颗现代芯片上有数十亿个晶体管，漏电流累加起来非常可观。此外还有栅极隧穿漏电等机制，初学阶段只需知道"静态功耗 = 漏电流 × 电压"即可。

两条功耗的工程含义很不一样：

| 类型 | 来源 | 何时发生 | 主要对策 |
| --- | --- | --- | --- |
| 动态功耗 | 电容充放电 | 信号翻转时 | 降压、降频、减小负载电容 |
| 静态功耗 | 亚阈值漏电流等 | 只要上电就存在 | 高阈值器件、电源门控（power gating） |

这也解释了为什么现代芯片"闲置时也要省电"：动态功耗可以通过"不翻转"来规避，静态功耗却需要专门的电路技巧去关断。Dennard 缩放（下一节论文）正是这套"功耗-尺寸-频率"关系的理论源头。

## 6. RC 延迟与 Elmore 延迟 / RC Delay & the Elmore Delay

为什么信号经过一个门会变慢？因为输出要驱动**负载电容**，而驱动它的 MOS 管本身有**导通电阻**。这构成了一个天然的 RC 电路：输出电压不能瞬间跳变，只能按上一章的指数曲线充放电。负载电容越大、驱动电阻越大，翻转越慢。

衡量一个门快慢的指标是**传播延迟**（propagation delay, `tpd`），下一章会精确定义。它的数量级可以用一个简单模型估算：给电容 `C` 充到一半（50% 点）大约需要 `0.69·R·C` 的时间。因此：

```text
tpd ∝ R · C      （延迟正比于驱动电阻 × 负载电容）
```

当一条路径上有多个门、多段互连时，各段 RC 的贡献如何叠加？一个常用而优雅的近似是 **Elmore 延迟**（Elmore delay）：把路径上每一段"电阻 × 它下游所有电容之和"累加起来，作为整条路径延迟的一阶估计。它对树状（无环）RC 网络给出了一个简洁上界，是模块 02 时序分析与静态时序分析（STA）里延迟建模的思想起点。

```text
t_Elmore = Σ (R_i · C_downstream_i)
```

本节只需建立概念：**每一级门的延迟 ≈ 它的等效电阻 × 它看到的负载电容**；一条多级路径的总延迟 ≈ 各级 Elmore 延迟之和。更精确的计算留给 EDA 工具，但"谁在驱动、驱动多大电容"这个物理图景，是从反相器到整个芯片的通用语言。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 半导体 | Semiconductor | 导电性介于导体与绝缘体之间的材料，如硅 |
| 掺杂 | Doping | 向半导体掺入杂质以制造自由电荷 |
| PN 结 | PN junction | P 型与 N 型区交界，具有单向导电性 |
| MOSFET | Metal-Oxide-Semiconductor FET | 金属-氧化物-半导体场效应晶体管 |
| 阈值电压 | Threshold voltage (Vth) | 沟道开始导通所需的栅源电压 |
| CMOS | Complementary MOS | 上拉 PMOS + 下拉 NMOS 的互补结构 |
| 反相器 | Inverter | 输出为输入取反的基本门，out = NOT in |
| 亚阈值漏电流 | Subthreshold leakage | 栅压低于阈值时仍存在的微小电流 |
| 动态功耗 | Dynamic power | 电容充放电产生的功耗，α·C·V²·f |
| Elmore 延迟 | Elmore delay | 树状 RC 网络延迟的一阶近似 |

## 实例 / Examples

下面是一个可被 ngspice 直接仿真的 CMOS 反相器网表，观察输入方波、输出反相波形及两者之间的延迟。

```spice
* examples/01-circuits/inv.sp
* CMOS 反相器瞬态仿真 —— 运行方式：ngspice inv.sp
* 电源 1.8V，输入 0→1.8V 方波，观察输出反相与延迟

* 1) 器件模型（简化的一阶模型，仅用于教学）
.model nmos_tt nmos (level=1 vto=0.5 kp=200u)
.model pmos_tt pmos (level=1 vto=-0.5 kp=100u)

* 2) 电源
vdd vdd 0 dc 1.8

* 3) 输入激励：周期 20ns 的方波（0V/1.8V），上升下降各 0.1ns
vin in 0 pulse(0 1.8 1n 0.1n 0.1n 9.9n 20n)

* 4) 反相器本体：PMOS 在上、NMOS 在下
mp out in vdd vdd pmos_tt w=2u l=0.18u
mn out in 0   0   nmos_tt w=1u l=0.18u

* 5) 负载电容（模拟下一级栅极 + 连线）
cload out 0 10f

* 6) 瞬态仿真 40ns，步长 0.01ns
.tran 0.01n 40n

* 7) 打印关键节点并绘制
.print tran v(in) v(out)
.plot tran v(in) v(out)
.end
```

运行方式：

```bash
ngspice inv.sp
```

运行后可用交互命令 `plot v(in) v(out)` 查看波形，或用 `.print` 导出的数据对比输入与输出的翻转时刻，估算传播延迟。若已安装波形查看器，也可在网表中加一行 `.write inv.raw` 后用 `ngspice -b inv.sp` 批处理生成数据文件。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Design of Ion-Implanted MOSFET's with Very Small Physical Dimensions
- 作者 / Authors：Robert H. Dennard, Fritz H. Gaensslen, Hwa-Nien Yu, V. Leo Rideout, Ernest Bassous, Andre R. LeBlanc
- 发表 / Venue & Year：*IEEE Journal of Solid-State Circuits (JSSC)*, Vol. SC-9, No. 5, 1974

### 背景 / Background
1974 年前后，摩尔定律已开始显现威力，但人们面临一个担忧：把晶体管越做越小，会不会因为各种"短沟道效应"而性能恶化、漏电失控？当时业界对"缩小到微米以下"是否可行、如何缩小，缺少一套系统理论。Dennard 等人的这篇论文，正是要给出"等比例缩小晶体管"的一套完整、可执行的处方。

### 核心方法 / Key Ideas
论文提出著名的**恒定电场缩放**（constant-field scaling）规则：把器件的所有横向、纵向尺寸以及电压**按同一个因子 `κ` 等比缩小**，同时把掺杂浓度按 `κ` 放大。这样缩小后，器件内部的电场分布保持不变，从而避免短沟道效应。在理想缩放下会得到一组令人振奋的结论：**延迟按 `1/κ` 缩短（更快）、功耗密度保持不变（每单位面积功耗不变，但器件面积缩小 `κ²`，所以单管功耗按 `1/κ²` 下降）、集成度按 `κ²` 提升**。这就是后来被称为 **Dennard 缩放**（Dennard scaling）的规律。

### 结论 / Conclusions
论文从理论上证明：只要遵循恒定电场缩放并配合离子注入等工艺手段，晶体管可以被缩小到极小的物理尺寸，同时**速度提升、功耗下降、密度提高**三者兼得。这一结论直接塑造了此后约三十年的行业路线图——"每一代工艺，尺寸缩小约 0.7 倍，频率更高、每瓦性能更好"，成了摩尔定律在"每晶体管功耗"维度上的理论支柱。

### 对学习的启示 / Takeaways
Dennard 缩放把"变小"和"变快、变省电"绑定在一起，解释了为什么几十年来处理器频率能一路攀升、而单管功耗反而下降。但更要记住它的**失效**：大约在 2005 年前后，电压已难再随尺寸等比下降（受限于阈值电压与漏电流的权衡），漏电流开始主导功耗，频率增长停滞，"功耗墙"出现。理解这条"缩放律及其边界"，是读懂第 1.3 节 Bohr 回顾文章、以及全书所有功耗讨论的前提。

## 练习 / Exercises

1. （基础）在 CMOS 反相器中，若 `in = 0`，说明 PMOS 与 NMOS 分别处于什么状态，输出是多少？为什么此时从 `Vdd` 到 `GND` 没有直流通路？
2. （基础）一个反相器驱动 `C = 20 fF` 的负载，其等效驱动电阻 `R = 2.5 kΩ`。估算输出从 0 充到 50% 所需的时间（提示：`0.69·R·C`）。
3. （进阶）某芯片有 `10^9` 个反相器，平均每 100 个里同时有 1 个在翻转，负载电容 `C = 1 fF`，供电 `Vdd = 1.0 V`，时钟频率 `f = 2 GHz`。估算动态功耗；若供电降到 `0.8 V`（其余不变），功耗变为多少？
4. （思考）为什么说 CMOS 的"互补导通"是它省电的关键？如果只用 NMOS（上拉也用 NMOS）会有什么问题？（提示：NMOS 把输出拉到高电平时，最高只能到 `Vdd - Vth` 左右，且稳态会有直流通路。）

## 参考资料 / References

1. Design of Ion-Implanted MOSFET's with Very Small Physical Dimensions — R. H. Dennard et al., *IEEE JSSC*, 1974. （论文精读原文）
2. CMOS VLSI Design: A Circuits and Systems Perspective — Weste, N. H. E., & Harris, D. M. Pearson. （CMOS 反相器、功耗与 Elmore 延迟）
3. Digital Integrated Circuits: A Design Perspective — Rabaey, J. M., Chandrakasan, A., & Nikolić, B. Prentice Hall. （VTC、静态/动态功耗）
