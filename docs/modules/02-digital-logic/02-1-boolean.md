---
module: "02"
module_title: "数字逻辑设计"
module_title_en: "Digital Logic Design"
chapter: "2.1"
title: "布尔代数与逻辑化简"
title_en: "Boolean Algebra & Logic Minimization"
tags: [布尔代数, 卡诺图, 逻辑化简]
level: 入门
weight: 10
---

# 2.1 布尔代数与逻辑化简 / Boolean Algebra & Logic Minimization

> 一句话中文导语：本章建立从"开关"到"逻辑表达式"的数学桥梁。
> One-sentence English lead: This chapter builds the mathematical bridge from switches to logic expressions.

## Abstract

Boolean algebra is the algebra of the two-element set {0, 1} and the foundation of all digital design. This chapter introduces the basic operations (AND, OR, NOT), the axioms and theorems that let us rewrite expressions, and the standard SOP/POS forms built from minterms and maxterms. We then study systematic minimization: Karnaugh maps for two-to-four variables, the treatment of don't-care conditions, and a brief introduction to the Quine–McCluskey tabular algorithm. Finally, we prove that NAND and NOR are functionally complete, showing how a single gate type can implement any logic function.

## 1. 布尔变量与基本运算 / Boolean Variables & Basic Operations

**布尔变量（Boolean variable）** 只能取两个值：`0`（假）和 `1`（真）。在硬件中，`1` 通常对应高电平、`0` 对应低电平，但抽象层面我们只关心这两个符号及其运算规则。布尔代数（Boolean algebra）就是定义在这两个值上的一套运算系统，由英国数学家乔治·布尔（George Boole）在 1854 年提出，20 世纪被香农（Claude Shannon）用来描述开关电路。

三种基本运算：

| 运算 | 记号 | 读法 | 结果 |
| --- | --- | --- | --- |
| 与 AND | `A·B`（或 `AB`） | A 与 B | 两者都为 1 才为 1 |
| 或 OR | `A + B` | A 或 B | 至少一个为 1 就为 1 |
| 非 NOT | `¬A`（或 `A'`、`Ā`） | 非 A | 取反 |

**真值表（truth table）** 穷举所有输入组合，列出对应输出，是描述小规模逻辑函数最直接的工具。二元函数的真值表只有 4 行（`00、01、10、11`），n 个变量的真值表有 2ⁿ 行。

任何真值表都可以用"与—或"两层结构实现：对每个输出为 1 的行写一个与项（product term），再把所有与项相或。这就是后文 SOP 形式的雏形。

## 2. 公理与定理 / Axioms & Theorems

布尔代数建立在几条公理之上，再由公理推出若干常用定理。下面 `A、B、C` 为任意布尔变量。

**公理（Axioms）**

```
恒等律  Identity:      A + 0 = A        A · 1 = A
互补律  Complement:    A + ¬A = 1       A · ¬A = 0
交换律  Commutative:   A + B = B + A    A · B = B · A
分配律  Distributive:  A + (B·C) = (A+B)·(A+C)    A·(B+C) = A·B + A·C
```

注意第二条分配律与普通代数不同：布尔代数中"加对乘"也满足分配律，这是它独有的性质。

**常用定理（Theorems）**

```
幂等律   Idempotent:    A + A = A        A · A = A
零元/幺元 Null:         A + 1 = 1        A · 0 = 0
双重否定 Involution:    ¬(¬A) = A
吸收律   Absorption:    A + A·B = A      A·(A+B) = A
德摩根   De Morgan:     ¬(A·B) = ¬A + ¬B   ¬(A+B) = ¬A · ¬B
一致律   Consensus:     A·B + ¬A·C + B·C = A·B + ¬A·C
```

**德摩根定律（De Morgan's law）** 是最重要的化简工具：它把"与"和"或"互相转换，代价是给每个变量取反。直觉上，"并非（都满足）"等价于"至少一个不满足"。它是把电路从与—或结构转成与非—与非（NAND–NAND）结构、进而只用与非门实现的基础。

**对偶原理（duality）**：把一条恒等式中的 `·` 与 `+` 互换、`0` 与 `1` 互换，得到的仍是一条恒等式。例如由 `A + 0 = A` 对偶得到 `A · 1 = A`。这让我们每记住一条定理就"买一送一"。

## 3. 逻辑门与真值表 / Logic Gates & Truth Tables

逻辑门（logic gate）是布尔运算的硬件实现。以下是七种常用门的符号约定（ANSI/国际常用形状）与真值表。异或（XOR）表示"相异为 1"，同或（XNOR）是它的取反。

| A | B | AND `A·B` | OR `A+B` | NOT `¬A` | NAND | NOR | XOR `A⊕B` | XNOR |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 1 | 1 | 1 | 0 | 1 |
| 0 | 1 | 0 | 1 | 1 | 1 | 0 | 1 | 0 |
| 1 | 0 | 0 | 1 | 0 | 1 | 0 | 1 | 0 |
| 1 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 1 |

（NOT 列只依赖 A，与 B 无关。）

- **与非门（NAND）**：与门输出取反；**或非门（NOR）**：或门输出取反。
- **异或门（XOR）**：`A ⊕ B = ¬A·B + A·¬B`，是"半加器"求和位的核心。
- 门的**传播延迟（propagation delay, tpd）** 指输入变化到输出稳定的时间，是后续时序分析（第 2.5 章）的基础。

## 4. 标准形式：SOP 与 POS / Standard Forms: SOP & POS

**最小项（minterm）** 是 n 个变量的一个与项，每个变量恰好出现一次（原变量或反变量）。n 变量共有 2ⁿ 个最小项，记为 `m0 … m(2ⁿ−1)`，下标即该行输入的十进制值。例如三变量：

```
m0 = ¬A·¬B·¬C   m1 = ¬A·¬B·C   m2 = ¬A·B·¬C   m3 = ¬A·B·C
m4 = A·¬B·¬C    m5 = A·¬B·C    m6 = A·B·¬C    m7 = A·B·C
```

**最大项（maxterm）** 是对偶概念：n 个变量的一个或项，每个变量恰好出现一次，记为 `M0 … M(2ⁿ−1)`。最大项与同下标最小项互补：`Mk = ¬mk`。

- **SOP（Sum of Products，与或式）**：把输出为 1 的最小项相或，即 `F = Σm(…)`。
- **POS（Product of Sums，或与式）**：把输出为 0 的最大项相与，即 `F = ΠM(…)`。

例：`F(A,B,C)` 在 `001、011、110、111` 处为 1，则 `F = Σm(1,3,6,7)`，或等价地 `F = ΠM(0,2,4,5)`。SOP 与 POS 描述同一个函数，只是实现的门层结构不同（SOP 为"与—或"，POS 为"或—与"）。

## 5. 卡诺图化简 / Karnaugh Map Minimization

**卡诺图（Karnaugh map, K-map）** 把真值表重排成二维网格，使相邻格子只差一个变量，从而让"可合并的 1"在视觉上聚成矩形。相邻性使用 **Gray 码** 顺序：相邻下标二进制只差一位。

以三变量函数 `F = Σm(1,2,3,5,7)` 为例，卡诺图如下（行标 A，列标 BC 按 Gray 码 `00, 01, 11, 10`）：

| A \ BC | 00 | 01 | 11 | 10 |
| --- | --- | --- | --- | --- |
| 0 | 0 | 1 | 1 | 1 |
| 1 | 0 | 1 | 1 | 0 |

**圈组规则（grouping rules）**：

1. 只圈值为 `1` 的格子（或值为 `0` 的格子，用于求 POS）。
2. 每个圈必须是**矩形**，边长必须是 1、2、4 的整数倍（即格子数为 2 的幂：1、2、4、8…）。
3. 圈要**尽量大**（圈越大，乘积项变量越少）。
4. 圈可以**跨边界**（首尾行/列相邻，卡诺图在拓扑上是环面）。
5. 圈可以**重叠**；每个 1 至少被圈一次，但不必每个 1 都独占一个圈。

对上面的图：

- 圈 1（四个 1：`01、11` 两列 × 两行）：覆盖 `m1,m3,m5,m7`。圈内 A 变、B 变、C 恒为 1 → 该项为 `C`。
- 圈 2（两个 1：`m2,m3`，即第 0 行 `11` 与 `10` 列）：A=0 恒、B=1 恒、C 变 → 该项为 `¬A·B`。

于是 `F = C + ¬A·B`。相比 SOP 的 5 个最小项，化简后只剩 2 个乘积项。**素蕴含项（prime implicant）** 指不能再扩大的圈；**必要素蕴含项（essential prime implicant）** 指覆盖了某个只属于它的 1 的圈——它必须出现在最终表达式里。

## 6. 无关项 / Don't-Care Conditions

实际系统中常有一些输入组合**永远不会出现**，或出现时输出无关紧要（不影响后续使用）。这些输入记为 **无关项（don't-care）**，在卡诺图中标 `X` 或 `d`。

化简规则：无关项可以**当作 0 或 1**，怎么有利于把圈画大就怎么取。但注意：

- 无关项只能帮助"合并"，不能单独构成一个圈（不能所有格子都是 X）。
- 输出值不确定，所以每个 X 是否取 1 完全由化简目标决定。

例：BCD 码只用 `0000~1001` 十个码字，`1010~1111` 六个组合不可能出现，在驱动七段显示器的译码器里就是典型的无关项，可用来大幅简化电路。

## 7. Quine–McCluskey 算法 / Quine–McCluskey

卡诺图超过 4~5 个变量后变得难以手绘，需要计算机可执行的系统化方法。**Quine–McCluskey（Q-M）算法** 是一种表格化的精确化简算法，可处理任意变量数。

算法思想（分三步）：

1. **合并相邻最小项**：把所有最小项按"1 的个数"分组，只在相邻组之间比较——若两项只差一个变量（如 `¬A·B·C` 与 `A·B·C` 只差 A），就合并成一个含"横线"的项（如 `B·C`）。反复合并直到不能再合并，得到全部**素蕴含项**。
2. **构造素蕴含项表**：画一张"素蕴含项 × 最小项"的覆盖表，标出每个素蕴含项覆盖哪些最小项。
3. **选覆盖**：找出**必要素蕴含项**（某最小项只被一个素蕴含项覆盖），强制选中；再用最少代价覆盖剩余最小项（本质是集合覆盖问题）。

Q-M 算法保证得到**最小**的二级实现，但计算量随变量数指数增长，是 NP 困难问题；现代 EDA 工具多使用启发式方法（如 Espresso）在质量与速度间折中。

## 8. NAND/NOR 万能门 / NAND/NOR Functional Completeness

若一种门集合能实现任意布尔函数，则称其**功能完备（functionally complete）**。NAND 门和 NOR 门各自单独就是功能完备的，因此被称为**万能门（universal gate）**。

证明思路：只要能用 NAND 表示出 AND、OR、NOT 三种基本运算即可。

```
NOT:  ¬A = A NAND A
AND:  A·B = ¬(A NAND B) = (A NAND B) NAND (A NAND B)
OR:   A+B = (¬A)·(¬B) = (A NAND A) NAND (B NAND B)
```

对 NOR 门完全对称：`¬A = A NOR A`，`A+B = ¬(A NOR B)`，`A·B = (A NOR A) NOR (B NOR B)`。

工程意义：实际制造中，MOS 晶体管天然实现"反相"，NAND/NOR 结构比 AND/OR 更快、更省面积。因此标准单元库通常以 NAND/NOR/NOT 为主，综合工具会把任意逻辑映射到这些门（乃至只映射到 NAND）。用德摩根定律可以把任何 SOP 转成两级 NAND–NAND 结构。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 真值表 | Truth table | 穷举输入组合与输出的对应表 |
| 布尔代数 | Boolean algebra | 定义在 {0,1} 上的运算系统 |
| 德摩根定律 | De Morgan's law | 与/或互换并取反的恒等式 |
| 卡诺图 | Karnaugh map (K-map) | 可视化逻辑化简工具 |
| 最小项 | Minterm | 每变量出现一次的与项 |
| 最大项 | Maxterm | 每变量出现一次的或项 |
| 无关项 | Don't-care | 可任意取 0/1 的输入组合 |
| 素蕴含项 | Prime implicant | 不能再扩大的乘积项圈 |
| 功能完备 | Functional completeness | 能实现任意布尔函数的门集合 |
| 传播延迟 | Propagation delay (tpd) | 输入变化到输出稳定的时间 |

## 实例 / Examples

### 例 1：用 Python 生成真值表并验证德摩根定律

```python
# examples/02-digital-logic/boolean/truth_table.py
from itertools import product

def AND(a, b): return a & b
def OR(a, b):  return a | b
def NOT(a):    return 1 - a
def NAND(a, b): return NOT(AND(a, b))
def XOR(a, b): return a ^ b

def truth_table(n, name, f):
    header = " ".join(f"x{i}" for i in range(n)) + "   " + name
    print(header); print("-" * len(header))
    for bits in product([0, 1], repeat=n):
        print(" ".join(str(b) for b in bits) + "   " + str(int(f(*bits))))

print("== 2-input AND ==")
truth_table(2, "AND", AND)

print("\n== verify De Morgan: ¬(A·B) == ¬A + ¬B ==")
ok = all(NOT(AND(a, b)) == OR(NOT(a), NOT(b))
         for a, b in product([0, 1], repeat=2))
print("De Morgan (AND form):", "PASS" if ok else "FAIL")

print("\n== verify Absorption: A + A·B == A ==")
ok = all(OR(a, AND(a, b)) == a for a, b in product([0, 1], repeat=2))
print("Absorption A + A·B = A:", "PASS" if ok else "FAIL")
```

运行方式：`python3 truth_table.py`（Windows 下 `python truth_table.py`）。

### 例 2：卡诺图化简步骤

目标：化简 `F(A,B,C) = Σm(1,2,3,5,7)`（第 5 节已展开）。

| 步骤 | 操作 | 结果 |
| --- | --- | --- |
| 1 | 填写卡诺图（Gray 码顺序） | 见第 5 节表格 |
| 2 | 圈出 4 个 1 的矩形（跨行、两列） | 项 `C`（覆盖 m1,m3,m5,m7） |
| 3 | 圈出 m2,m3 两个 1 | 项 `¬A·B` |
| 4 | 写出 SOP | `F = C + ¬A·B` |

验证：代入 `A=0,B=1,C=0`（即 m2）→ `0 + 1·1 = 1` ✓；代入 `A=1,B=0,C=0`（即 m4）→ `0 + 0·0 = 0` ✓。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：*Switching and Finite Automata Theory*（第 3~5 章，组合逻辑与逻辑化简部分）
- 作者 / Authors：Zvi Kohavi & Niraj K. Jha
- 发表 / Venue & Year：Cambridge University Press，第 3 版，2010（**教材精读**，替代论文）

### 背景 / Background
Kohavi 与 Jha 的这部经典教材是"开关理论"（switching theory）体系的集大成者。它把布尔代数、逻辑最小化、组合与时序电路统一在严格的数学框架下，是数字设计领域延续半个多世纪的权威参考。本章精读其关于布尔代数公理化与两级逻辑最小化的章节，理解"化简"为什么能被形式化。

### 核心方法 / Key Ideas
教材从亨廷顿公理（Huntington's postulates）出发，用六条公理严格定义布尔代数；随后以"最小项/最大项"为桥梁，把任意真值表表示成规范 SOP/POS；再通过素蕴含项、必要素蕴含项的概念，把"最小表达式"转化为集合覆盖问题，并给出 Quine–McCluskey 表格算法作为可机械执行的求解手段。

### 结论 / Conclusions
两级逻辑最小化存在精确算法（Q-M），但复杂度随变量数指数增长；"最小"的标准（最少乘积项、最少字面量）在实际工艺库下往往不是唯一目标，为现代 EDA 的多级优化与工艺映射留下了空间。

### 对学习的启示 / Takeaways
一是"化简"不是技巧堆砌，而是有公理与算法的严谨过程；二是理解最小项/最大项与素蕴含项是读懂任何综合工具报告的前提；三是 Q-M 的"分组合并"思想（只比较相邻组）本身就是一种复杂度优化，值得体会。

## 练习 / Exercises

1. （基础）用真值表证明分配律 `A + (B·C) = (A+B)·(A+C)`，并给出该恒等式的对偶式。
2. （基础）写出四变量函数 `F = Σm(0,1,4,5,8,9,12,13)` 的卡诺图，用圈组法化简到最简 SOP。
3. （进阶）对函数 `F(A,B,C,D) = Σm(0,2,5,7,8,10) + d(13,15)`（d 为无关项）画卡诺图，比较"利用无关项"与"不利用无关项"两种化简结果的差异。
4. （思考）只用 2 输入 NAND 门，画出实现异或 `A ⊕ B` 的电路（提示：先写出 SOP 再套德摩根定律），并统计所用门数。

## 参考资料 / References

1. *Switching and Finite Automata Theory*, 3rd ed. — Zvi Kohavi & Niraj K. Jha, Cambridge University Press, 2010.
2. *Digital Design and Computer Architecture* — David Money Harris & Sarah L. Harris, Morgan Kaufmann. （教材）
3. 布尔代数 — George Boole, *An Investigation of the Laws of Thought*, 1854.
4. 卡诺图 — Maurice Karnaugh, "The Map Method for Synthesis of Combinational Logic Circuits," *AIEE Trans.*, 1953.
