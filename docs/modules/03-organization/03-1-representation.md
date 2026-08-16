---
module: "03"
module_title: "计算机组成原理"
module_title_en: "Computer Organization"
chapter: "3.1"
title: "信息表示与运算"
title_en: "Data Representation & Arithmetic"
tags: [补码, IEEE754, 浮点数, 溢出]
level: 入门
weight: 10
---

# 3.1 信息表示与运算 / Data Representation & Arithmetic

> 一句话中文导语：本章建立"0/1 比特串"与"数值"之间的映射规则，并揭示浮点数误差的根源。
> One-sentence English lead: This chapter establishes how bit strings map to numbers and reveals why floating-point results are only approximate.

## Abstract

Numbers inside a computer are just bit strings, so their meaning depends entirely on an agreed encoding. This chapter walks from binary and hexadecimal through two's complement, fixed-point, and finally the IEEE 754 floating-point standard. It explains how overflow is detected in hardware, how special values like NaN and infinity are represented, and why `0.1 + 0.2` does not equal `0.3`. Understanding these encodings is the foundation for every arithmetic unit, datapath, and compiler decision you will meet later.

## 1. 数制与转换 / Number Systems & Conversion

计算机内部的一切信息——整数、小数、字符、指令——最终都是**比特（bit）**串。为了让人与机器高效沟通，我们常用以下数制：

- **二进制（binary）**：基数为 2，每位取值 0/1，是硬件原生表示。
- **十六进制（hexadecimal）**：基数为 16，用 `0–9` 与 `A–F` 表示 `0–15`，每 4 个二进制位恰好对应 1 个十六进制位，因此是二进制的人性化缩写。

二进制与十六进制的互转非常直接，因为 `16 = 2^4`：

```
二进制  1010 1110 0011 0110
十六进制  A    E    3    6      → 0xAE36
```

十进制转二进制采用**除 2 取余**（整数部分）与**乘 2 取整**（小数部分）。例如十进制的 `0.375`：

```
0.375 × 2 = 0.75  → 取整 0
0.75  × 2 = 1.5   → 取整 1
0.5   × 2 = 1.0   → 取整 1
∴ 0.375 = 0.011₂
```

值得注意的是：`0.1` 这类十进制小数在二进制中是**无限循环小数**（`0.0001100110011...₂`），无法用有限位精确表示。这是后文浮点误差的源头。

## 2. 无符号数与补码 / Unsigned & Two's Complement

**无符号数（unsigned）**是最简单的编码：n 位比特串直接当作非负整数，范围 `0 ~ 2^n − 1`。它适合表示地址、计数器等天然非负的量，但无法表示负数。

**补码（two's complement）**是当今几乎所有 CPU 表示有符号整数的方式。n 位补码的范围是 `−2^(n−1) ~ 2^(n−1) − 1`（例如 8 位补码范围 `−128 ~ 127`）。补码的核心优势：**加减法可以用同一套加法器完成**，无需区分符号。

求一个数 x 的相反数的补码（取负）：

```
-x 的补码 = ~x + 1    （按位取反再加 1）
```

例如 8 位下 `+5 = 0b00000101`，则 `−5 = 0b11111011`。验证：`00000101 + 11111011 = 1_00000000`，低 8 位为 0，符合 `5 + (−5) = 0`。

**符号扩展（sign extension）**：当把 n 位补码扩展为 m 位（m > n）时，高位必须复制符号位，否则数值会改变。例如 8 位 `0xF0`（即 −16）扩展为 16 位应为 `0xFFF0`，而不是 `0x00F0`。

**溢出检测（overflow detection）**：两个同符号的补码相加，结果可能超出表示范围。硬件的判据非常优雅——**最高位进位 C_out 与次高位进位 C_in 异或**：

```
OF = C_in(进最高位) XOR C_out(出最高位)
```

当二者不同时说明符号位被"冲掉"，发生有符号溢出。例如 `100 + 50 = 150` 在 8 位补码里溢出：`01100100 + 00110010`，进最高位为 1、出最高位为 0，`OF = 1`。注意：溢出只对**有符号**运算有意义；对无符号数应看**进位标志 CF**（即 C_out）。

## 3. BCD 与移码 / BCD & Biased Code

**BCD（Binary-Coded Decimal，二-十进制编码）**用 4 位二进制表示 1 位十进制数字（`0–9`），即每 4 位一组、逢十进一。它便于直接驱动十进制显示、避免二进制↔十进制转换误差，常用于金融与仪器显示，代价是浪费存储（`0000–1111` 中 6 个编码不用）。

**移码（biased code / excess-K code）**给数值统一加一个偏移量 K，使编码后的值都是非负、且能保持大小顺序。IEEE 754 浮点数的阶码就是移码：单精度偏移 `127`，双精度偏移 `1023`。例如单精度阶码字段存的是 `e + 127`，这样"阶码字段 0"最小、便于比较浮点数大小。

## 4. 定点与浮点 / Fixed-Point & Floating-Point

**定点小数（fixed-point）**：人为约定小数点位于某固定位置。常见格式 `Qm.n` 表示 m 位整数 + n 位小数，总宽 m+n。例如 `Q8.8` 用 8 位整数、8 位小数，`0b00000001_10000000` 即 `1.5`。定点实现简单、延迟确定，广泛用于 DSP 与低功耗芯片，但**动态范围**（能表示的最大值与最小非零值之比）有限。

**浮点数（floating-point）**：用"科学计数法"思想，把数写成 `尾数 × 2^阶`，在固定总位宽下同时兼顾大数与精度。代价是表示稀疏、运算复杂、存在舍入误差。浮点格式的核心权衡是：**尾数位数决定精度，阶码位数决定范围**。

## 5. IEEE 754 标准 / IEEE 754 Standard

IEEE 754 是浮点的行业标准，定义了单精度（32 位）与双精度（64 位）等格式：

| 格式 | 符号 s | 阶码 e | 尾数 frac | 偏置 bias |
| --- | --- | --- | --- | --- |
| 单精度 float32 | 1 位 | 8 位 | 23 位 | 127 |
| 双精度 float64 | 1 位 | 11 位 | 52 位 | 1023 |

**规格化数（normalized）**（阶码字段在 `1 ~ 254` 之间）的值为：

```
value = (-1)^s × 1.frac × 2^(e − bias)
```

其中尾数隐含了一个最高位 `1`（称为 **leading 1**），不占用存储位。例如单精度 `1.0` 编码为 `0x3F800000`（符号 0、阶码 127、尾数 0）。

**舍入模式（rounding mode）**：当结果无法精确表示时需要舍入，IEEE 754 定义了四种：就近舍入到偶数（round-to-nearest-even，默认）、向零舍入、向 +∞ 舍入、向 −∞ 舍入。默认的"就近偶数"可避免长期累积的单向偏差。

**特殊值（special values）**：

| 阶码字段 | 尾数字段 | 含义 |
| --- | --- | --- |
| 全 0 | 0 | ±0 |
| 全 0 | 非 0 | 非规格化数（denormal） |
| 全 1 | 0 | ±Inf（无穷） |
| 全 1 | 非 0 | NaN（非数） |

**非规格化数（denormal）**填充了"零"与"最小规格化数"之间的空隙，其值是 `(-1)^s × 0.frac × 2^(1−bias)`，实现**渐进下溢（gradual underflow）**，避免直接跳变到 0。`NaN` 表示未定义运算（如 `0/0`、`Inf − Inf`），任何与 NaN 的比较都为假。

**浮点误差案例：0.1 + 0.2**。由于 `0.1` 与 `0.2` 在二进制中是无限循环小数，转成 float64 后各自被舍入，相加结果再被舍入，最终得到：

```
0.1 + 0.2 = 0.30000000000000004 ≠ 0.3
```

因此**不要用 `==` 判断浮点相等**，应比较差值是否小于某个阈值（epsilon）。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 补码 | Two's complement | 有符号整数的标准编码，取负 = 取反加一 |
| 符号扩展 | Sign extension | 高位复制符号位，保持数值不变 |
| 溢出 | Overflow | 结果超出有符号表示范围 |
| BCD | Binary-Coded Decimal | 4 位二进制表示 1 位十进制数字 |
| 移码 | Biased / excess-K code | 加固定偏移后的编码，IEEE 754 阶码即移码 |
| 定点小数 | Fixed-point | 小数点位置固定的表示，如 Q8.8 |
| 浮点数 | Floating-point | 以尾数 × 2^阶 表示的实数 |
| 规格化数 | Normalized number | 尾数隐含前导 1 的浮点数 |
| 舍入 | Rounding | 把结果近似到可表示值的规则 |
| 非规格化数 | Denormal / subnormal | 阶码全 0 的极小浮点数，实现渐进下溢 |

## 实例 / Examples

下面用 Python 演示补码转换、溢出检测与 IEEE 754 位级分解：

```python
#!/usr/bin/env python3
# examples/03-organization/representation/rep.py
import struct

def to_twos_complement(x, width):
    """把有符号 x 编码为 width 位补码（返回非负 int）。"""
    assert -(1 << (width - 1)) <= x < (1 << (width - 1))
    return x if x >= 0 else (1 << width) + x

def signed_add8(a, b):
    """8 位补码加法，返回 (结果, 溢出标志)。溢出 = 进最高位 XOR 出最高位。"""
    s = (a + b) & 0xFF
    cin = carry_in = carry_out = 0
    for i in range(8):
        ba, bb = (a >> i) & 1, (b >> i) & 1
        cout = (ba & bb) | (cin & (ba ^ bb))
        if i == 7:
            carry_in, carry_out = cin, cout
        cin = cout
    return s, carry_in ^ carry_out

def float_to_bits(x):
    """float32 → (sign, exponent, fraction) 位段。"""
    bits = struct.unpack('>I', struct.pack('>f', x))[0]
    return (bits >> 31) & 1, (bits >> 23) & 0xFF, bits & 0x7FFFFF

def interpret_float(sign, exp, frac):
    """按 IEEE 754 单精度规则解释位段。"""
    if exp == 0:        # 零或非规格化数
        return ((-1) ** sign) * frac * (2.0 ** -149)
    if exp == 0xFF:     # Inf 或 NaN
        return float('inf') if frac == 0 else float('nan')
    m = 1.0 + frac / (2.0 ** 23)
    return ((-1) ** sign) * m * (2.0 ** (exp - 127))

if __name__ == '__main__':
    for x in (5, -5, 127, -128):
        print(f"{x:4d} → 8 位补码 0b{to_twos_complement(x, 8):08b}")

    print("signed_add8(-100,-50) =", signed_add8(-100, -50))  # 溢出
    print("signed_add8(100, 50)   =", signed_add8(100, 50))   # 溢出

    for v in (1.0, -2.5, 0.1):
        s, e, f = float_to_bits(v)
        print(f"{v} = s={s} e={e:#x} f={f:#x} → 还原 {interpret_float(s, e, f)}")

    print(0.1 + 0.2)          # 0.30000000000000004
    print(0.1 + 0.2 == 0.3)   # False
```

运行方式：`python3 examples/03-organization/representation/rep.py`

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：What Every Computer Scientist Should Know About Floating-Point Arithmetic
- 作者 / Authors：David Goldberg
- 发表 / Venue & Year：*ACM Computing Surveys*, 1991

### 背景 / Background
浮点运算长期被程序员视为"黑盒"，主流实现差异大且文档含糊，导致 `0.1 + 0.2 ≠ 0.3` 之类的现象令人困惑，甚至引发灾难性后果（如导弹失事、金融系统错误）。Goldberg 的动机是给出一份系统、权威的浮点参考。

### 核心方法 / Key Ideas
论文以 IEEE 754 为基准，用"**两个相邻可表示数之间的间隔 ulp（unit in the last place）**"量化舍入误差；系统分析舍入、溢出、下溢、异常与精度损失；阐明**相对误差**比绝对误差更适合度量浮点；并给出求根、求和、比较等典型运算中的数值稳定性陷阱（如"灾难性消去"）。

### 结论 / Conclusions
浮点不是"近似十进制"，而是自有语义的独立数系；只要理解舍入与误差传播，大多数算法都能获得可靠结果。作者强调：舍入误差通常远小于算法本身引入的误差，但前提是程序员遵守数值稳定的编程实践。

### 对学习的启示 / Takeaways
学完本章再读此文，可把"补码/阶码/尾数"落到"ulp/相对误差"这一量化视角：不要用 `==` 比较浮点、警惕大数吃小数、优先用双精度或更高精度累积。它为后续理解 ALU 的浮点单元（FPU）与编译器浮点选项奠定了数学基础。

## 练习 / Exercises

1. （基础）写出十进制 `-37` 的 8 位补码，并写出其扩展为 16 位后的值；再写出 `0xFE` 作为 8 位补码时的十进制值。
2. （基础）用手算证明：8 位补码加法 `01111111 + 00000001` 是否溢出？请分别给出进最高位、出最高位以及 `OF` 的值。
3. （进阶）写出单精度 `-2.5` 的完整 32 位编码（符号/阶码/尾数各字段的十六进制），并用本章公式验证其还原值。
4. （思考）为什么 IEEE 754 引入"非规格化数"和"就近舍入到偶数"，而不是简单地让下溢归零、舍入一律四舍五入？这对长期数值稳定性有何意义？

## 参考资料 / References

1. Goldberg, D. "What Every Computer Scientist Should Know About Floating-Point Arithmetic." *ACM Computing Surveys*, 1991.
2. Hennessy, J. L., & Patterson, D. A. *Computer Organization and Design: The Hardware/Software Interface, RISC-V Edition*. Morgan Kaufmann.（教材，第 3 章）
3. IEEE 754-2019, *IEEE Standard for Floating-Point Arithmetic*. IEEE.
