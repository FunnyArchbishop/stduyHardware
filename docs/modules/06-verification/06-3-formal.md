---
module: "06"
module_title: "验证与测试"
module_title_en: "Verification & Test"
chapter: "6.3"
title: "断言与形式验证"
title_en: "Assertions & Formal Verification"
tags: [SVA, 形式验证, 模型检验, 等价性检查]
level: 进阶
weight: 30
---

# 6.3 断言与形式验证 / Assertions & Formal Verification

> 一句话中文导语：仿真只能证明"有些 bug 存在"，形式验证尝试证明"某类 bug 不存在"——本章进入这个更硬核的世界。
> One-sentence English lead: Simulation shows that some bugs exist; formal verification tries to prove that a class of bugs does not — this chapter enters that harder world.

## Abstract

Simulation samples a few paths, but formal verification reasons about all of them. This chapter reviews SystemVerilog Assertions, distinguishes safety from liveness properties, and introduces model checking and the state-explosion problem it faces. We study bounded model checking (BMC), which unrolls the design k steps and attacks the result with a SAT solver, then connect symbolic execution and SAT in one sentence. We cover equivalence checking for RTL-versus-netlist and ECO scenarios, and a practical open-source flow with SymbiYosys. The chapter ends by positioning formal verification as simulation's complement, not its replacement.

## 1. SVA 回顾 / Review of SystemVerilog Assertions

**断言（assertion）** 是对"设计在任意时刻必须满足的性质"的机器可读描述。SystemVerilog 提供 **SVA（SystemVerilog Assertions）**，分为两类：

- **即时断言（immediate assertion）**：`assert (expr);` 写在过程语句里，像普通代码一样在执行的瞬间求值，用于检查"此刻"的条件。
- **并发断言（concurrent assertion）**：`assert property (@(posedge clk) ant |-> cons);` 随时钟采样，表达跨越多个周期的时序性质，用于描述协议、握手、FIFO 满空等。

关于 SVA 的语法细节（蕴含 `|->`/`|=>`、序列 `##1`、`$rose`/`$past` 等），请回顾**模块 05-3（HDL 与断言）**。本章聚焦"有了断言之后，我们能做什么"——答案是：**除了在仿真里被动地等它失败，还可以主动地用数学去证明它永远成立**，这就是形式验证。

## 2. 性质的分类：安全性 vs 活性 / Safety vs Liveness

形式验证把性质分成两类，区分它们至关重要，因为二者的验证难度截然不同：

| 类别 | 英文 | 含义 | 典型表达 |
| --- | --- | --- | --- |
| 安全性 | Safety | "**坏事永远不会发生**"（bad thing never happens） | `a |-> b`、`!($rose(req) ##1 !ack)` |
| 活性 | Liveness | "**好事最终会发生**"（good thing eventually happens） | `s_eventually grant` |

安全性性质是"有限前缀即可判定"的：只要在某个时间点出现了坏事，性质就被违反，因此可以用**有限的反例**来证明失败——这正适合后文的有界模型检验（BMC）。活性性质需要"无限轨迹"才能判定（好事可能"无限推迟"），BMC 只能证明"在 k 步内没发生"，无法证明"永远会发生"，因此活性通常要借助公平性（fairness）假设与 k-归纳等更强技术。

> 工程现实：**芯片验证中 90% 以上的断言都是安全性性质**（协议不违约、数据不丢、状态机不卡死在某非法态），所以"安全性 + BMC"已经是极具价值的组合。你写的绝大多数 SVA，都属于这一阵营。

## 3. 模型检验与状态空间爆炸 / Model Checking & State Explosion

**模型检验（model checking）** 的朴素想法极其优雅：把设计看成一个**状态转移系统**（state transition system）——每个触发器的取值组合是一个**状态**，时钟沿驱动状态之间的**转移**；再检查"从所有初始状态出发、所有可能路径上，性质是否都成立"。

问题是**状态空间爆炸（state explosion）**：一个设计若有 n 个触发器，状态数就是 2ⁿ。一个有 200 个触发器的中等模块，状态数高达 2²⁰⁰ ≈ 1.6×10⁶⁰——比宇宙中的原子还多，逐个枚举绝无可能。因此模型检验几十年的核心议题只有一个：**如何在不枚举全部状态的情况下，仍然给出"穷举式"的证明**。

两大对策：

- **符号化（symbolic）**：不枚举单个状态，而用布尔函数（如**二元决策图 BDD**，或 SAT 公式）一次性表示**整个状态集合**，对集合做运算。这就是 **符号模型检验（symbolic model checking）**，是 BDD 与 SAT 的用武之地。
- **有界（bounded）**：只证明到第 k 步为止没有反例，牺牲"无限"换来可解性——这就是下一节的 BMC。

## 4. 有界模型检验 BMC / Bounded Model Checking

**BMC（Bounded Model Checking，有界模型检验）** 把问题变成一道 SAT 题：

1. **展开（unroll）**：把时序电路按时钟**展开 k 步**，得到一张"纯组合"的、含 k+1 个状态副本的电路。第 i 步的触发器输出直接连到第 i+1 步的触发器输入。
2. **注入目标**：把"性质在第 i 步被违反"的断言取反，接到一个"找到反例"的输出上。
3. **交给 SAT**：问 SAT 求解器"是否存在一组初始状态与输入序列，使得某个反例输出为真？"若 SAT 返回**可满足（SAT）**，其赋值就是一条**反例（counterexample）**；若返回**不可满足（UNSAT）**，则说明**前 k 步内没有反例**。

BMC 的威力与局限都来自"有界"：

- 它**擅长找 bug**：反例往往很短，几十步内就能撞出来。
- 它**不擅长证明"永远正确"**：UNSAT 只说明"k 步内安全"，若 k 不够大，真正的 bug 可能藏在第 k+1 步。要逼近"证明"，需要配套**k-归纳（k-induction）**——证明"若连续 k 步都安全，则第 k+1 步也安全"的归纳步，从而闭环到无限。

## 5. 符号执行与 SAT 求解 / Symbolic Execution & SAT

一句话串起两个关键引擎：**符号执行（symbolic execution）** 用符号（而非具体值）沿路径执行程序，把走过的条件累积成路径约束；**SAT（Boolean satisfiability，布尔可满足性问题）** 判断一组布尔约束是否存在满足赋值——它是现代 BMC、等价性检查与许多硬件验证工具最底层的"计算心脏"，NP 完全，却已被求解器（MiniSat、CaDiCaL、Z3 等）工程化到能处理百万变量级公式。

## 6. 等价性检查 / Equivalence Checking

**等价性检查（equivalence checking）** 是形式验证中工业化最彻底的一类：它不问"设计对不对"，只问"**两个设计是否功能一致**"。

| 场景 | 英文 | 检查对象 | 难度 |
| --- | --- | --- | --- |
| RTL vs 网表 | RTL vs netlist | 综合前后的功能一致性 | 组合逻辑可完全自动化 |
| 组合等价 | Combinational EC | 两个组合电路的输出 | 构造 miter（异或取反）判 SAT |
| 时序等价 | Sequential EC | 状态机层面的一致性 | 难，需 BMC/归纳 |
| ECO 变更 | Engineering Change Order | 小改动前后的等价性 | 常用在修复 bug 时 |

**组合等价检查**的做法：把两个电路所有对应输出两两接**异或门（XOR）**，再把所有异或输出相**或**，得到一个 **miter** 电路。若存在输入使 miter 输出为 1，说明两电路在该输入下输出不同——**不等价**；SAT 求解 miter 恒为 0 则**等价**。

工业意义：**综合是"保功能"的变换**，但它也会出错（优化过度、复刻 bug），因此在**综合后、布局布线前**，用等价性检查把 RTL 与门级网表逐点比对，是签核（sign-off）的必经关口。ECO 时，改动可能只影响几个门，等价性检查可以证明"其余部分没被破坏"，从而只用回归验证受影响区域。

## 7. 开源工具流：SymbiYosys + Yosys / Open-Source Formal Flow

不开源的商业工具动辄百万，但开源世界已有成熟可用的形式验证流：**Yosys**（开源综合器）负责读入设计、综合成形式模型，**SymbiYosys**（`sby`）负责调度证明引擎（如 `smtbmc`，基于 SAT/SMT）跑 BMC 或 k-归纳。上手只需两个文件：设计 + 一个 `sby` 任务文件（含 Yosys 脚本与证明选项）。

`sby` 任务文件的四个标准 section：

| Section | 作用 |
| --- | --- |
| `[options]` | 模式（`mode bmc`）、展开深度 `depth`、期望结果 `expect` |
| `[engines]` | 用哪个引擎（`smtbmc`、`aiger`、`smtbmc z3`…） |
| `[script]` | Yosys 脚本：`read -formal`、`prep -top` 等 |
| `[files]` | 依赖文件清单（可选，便于增量重跑） |

完整示例见本章"实例"节。

## 8. 形式验证与仿真的互补 / Formal vs Simulation: Complements

很多人误以为形式验证会"取代"仿真。真相是二者**互补**，各有强项：

| 维度 | 仿真 | 形式验证 |
| --- | --- | --- |
| 探索方式 | 沿若干具体路径采样 | 对所有路径做数学推理 |
| 擅长 | 跑通长流程、看波形、验性能/功耗 | 边界条件、协议死区、状态机死角 |
| 反例 | 一条具体波形 | 一条最短路反例（通常更短更精炼） |
| 局限 | 覆盖不到 = 盲区 | 状态爆炸，只能有界/局部 |

一句经验之谈：**形式找边界，仿真跑通路**。形式验证用"穷举"碾压仿真的盲区（尤其是握手协议、仲裁器、跨时钟边界）；仿真则负责形式无法承受的大状态空间与端到端场景。现代流程里，形式验证往往**先于仿真**发现深层 bug，而且反例短得惊人。

## 9. 形式验证在产业界的地位 / Formal's Place in Industry

形式验证早已不是"学术玩具"：

- **等价性检查**是**每颗数字芯片签核的强制关卡**，几乎 100% 的流片前流程都要过 RTL↔网表等价。
- **属性检查（property checking）** 在 CPU、总线、安全关键（safety-critical）芯片中广泛用于协议与微架构 bug 的**早期拦截**。
- 形式验证人才稀缺、门槛高，但价值极大——一个能写"既强又不失效"的断言、能读懂 SAT 反例的验证工程师，是团队里最抢手的角色之一。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 断言 | Assertion (SVA) | 描述必须成立的时序性质 |
| 形式验证 | Formal verification | 数学证明性质，而非仿真 |
| 模型检验 | Model checking | 穷举式检查状态转移系统 |
| 状态空间爆炸 | State explosion | 状态数 2ⁿ 指数增长 |
| 有界模型检验 | BMC | 展开 k 步交给 SAT 求解 |
| SAT | Boolean satisfiability | 布尔公式是否存在满足赋值 |
| 等价性检查 | Equivalence checking | 证明两个网表功能等价 |
| miter | Miter | 两电路对应输出异或后相或 |
| 安全性 / 活性 | Safety / liveness | 坏事永不发生 / 好事最终发生 |
| k-归纳 | k-induction | 把有界证明闭环到无限 |

## 实例 / Examples

### 例 1：用 SymbiYosys 对一个计数器做 BMC 证明

**设计**：4 位自由运行计数器（无复位，`cnt` 每周期加 1，自然回绕 0~15）。

```systemverilog
// examples/06-verification/formal/counter.v
module counter #(parameter WIDTH = 4) (
  input  logic             clk,
  output logic [WIDTH-1:0] cnt
);
  always_ff @(posedge clk)
    cnt <= cnt + 1'b1;
endmodule
```

**性质封装**（顶层）：产生时钟、实例化计数器、声明安全性质。

```systemverilog
// examples/06-verification/formal/top.v
module top;
  logic        clk = 1'b0;
  logic [3:0]  cnt;

  always #5 clk = ~clk;                 // 时钟，仅用于形式工具识别时钟沿

  counter #(.WIDTH(4)) u_cnt (.clk(clk), .cnt(cnt));

  // 安全性质：计数器值始终落在合法范围 [0, 15]
  a_range: assert property (@(posedge clk) cnt < 4'd16);
endmodule
```

**任务文件**：

```
# examples/06-verification/formal/task.sby
[options]
mode bmc
depth 20

[engines]
smtbmc

[script]
read -formal counter.v top.v
prep -top top

[files]
counter.v
top.v
```

运行命令：

```
sby -f task.sby
```

**结果解读**：

- `cnt < 16` 对 4 位计数器是**恒真**的（4 位能表示的最大值是 15，任何状态、任何输入下都不可能达到 16）。BMC 展开 20 步、交给 SAT，SAT 返回 **UNSAT**——"不存在一条长度 ≤ 20 的路径使断言失败"。`sby` 打印 `Status: PASS`（`[smtbmc]` 引擎完成，`returncode=0`）。
- **把性质收紧就能看到反例**：把断言改成 `cnt < 4'd5`，重新 `sby -f task.sby`。计数器从任意状态出发、每周期加 1，最多 5 个周期就会达到 5，于是 SAT 返回 **SAT**——找到了反例。`sby` 打印 `Status: FAIL`，并生成波形文件 `task/engine_0/trace.vcd`，用 GTKWave 打开可见 `cnt` 在某个周期变成 5、断言 `a_range` 失败。
- 关键体会：BMC 的 PASS 只保证"20 步内安全"，不是"永远安全"；而这个例子的性质恰好与深度无关，因此 PASS 有意义。若想从"有界"升级到"证明"，可把 `mode bmc` 换成 `mode prove`（默认用 k-归纳），引擎换 `smtbmc` 并设置 `[options]` 的归纳选项。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Design and Synthesis of Synchronization Skeletons Using Branching Time Temporal Logic
- 作者 / Authors：Edmund M. Clarke & E. Allen Emerson
- 发表 / Venue & Year：*Workshop on Logic of Programs*, Springer LNCS 131, 1981

### 背景 / Background
1970 年代末，并发程序（concurrent program）的正确性验证靠"手工推理 + 测试"，面对进程交错（interleaving）爆炸几乎无能为力。Clarke 与 Emerson 提出：**用形式逻辑把"程序该满足什么"写下来，再用算法自动检查**——这篇论文是**模型检验（model checking）**的奠基之作，2007 年 Clarke 与 Emerson、Sifakis 因模型检验共获图灵奖。

### 核心方法 / Key Ideas
论文提出**分支时间时序逻辑 CTL（Computation Tree Logic）** 作为规范语言：它把程序执行的**所有可能未来**看成一棵"计算树"，用路径量词 `A`（所有路径）/`E`（存在路径）与时间算子 `X`（下一时刻）、`F`（最终）、`G`（总是）、`U`（直到）组合，例如 `AG(¬(P1 ∧ P2))` 表达"两个进程永不同时进入临界区"的**互斥**。核心算法把性质检查化为**不动点（fixed-point）迭代**：对状态转移图，反复计算"满足某子公式的状态集合"直到收敛，从而自动判定性质。

### 结论 / Conclusions
模型检验首次把"程序正确性"从一门手艺变成可自动化的算法问题：只要能用时序逻辑写出规范，机器就能穷举式地给出"满足/不满足 + 反例"。论文同时坦承其局限——**状态爆炸**，并预言了符号化、抽象化等未来方向。

### 对学习的启示 / Takeaways
一是"规范先行"：写断言/性质是形式验证的第一步，没有性质就没有验证，这与你写 testbench 前先列测试点是同一道理；二是理解 `A/E + X/F/G/U` 这套时序逻辑语法，是读懂任何形式工具报告（尤其反例里的路径）的基础；三是"不动点"思想——把无限问题化为有限的不动点计算——值得反复体会，它是整个模型检验的美学所在。

## 练习 / Exercises

1. （基础）判断下列性质属于安全性还是活性，并各用一句中文解释：`a |-> b`、`s_eventually grant`、"FIFO 永远不会溢出"、"请求最终会被响应"。
2. （进阶）为什么 BMC 的 UNSAT 结果只能证明"k 步内安全"，而不能证明"永远安全"？用 k-归纳的"基础步 + 归纳步"思想解释如何弥补这一不足。
3. （进阶）为本章的计数器再写一条断言"cnt 每周期只增加 1"，说明为什么用 `$past` 会引入边界假象，并给出规避方法。
4. （思考）形式验证能否彻底取代仿真？请从"状态空间爆炸""端到端场景""性能/功耗验证"三个角度，各给出一个仿真不可替代的理由。

## 参考资料 / References

1. Clarke, E. M., & Emerson, E. A. "Design and Synthesis of Synchronization Skeletons Using Branching Time Temporal Logic." *Logic of Programs*, Springer LNCS 131, 1981.
2. Biere, A. et al. "Symbolic Model Checking without BDDs." *TACAS*, 1999. （BMC 提出）
3. SymbiYosys 官方文档（`sby`）：https://symbiyosys.readthedocs.io （开源工具）
4. IEEE 1800-2017, *SystemVerilog Standard*（第 16 章 Assertions）.（规范）
5. 本库附录《术语表》：断言、形式验证、等价性检查、覆盖率等统一定义。
