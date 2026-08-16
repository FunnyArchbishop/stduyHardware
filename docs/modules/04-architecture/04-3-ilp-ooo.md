---
module: "04"
module_title: "计算机体系结构"
module_title_en: "Computer Architecture"
chapter: "4.3"
title: "指令级并行与乱序执行"
title_en: "Instruction-Level Parallelism & Out-of-Order Execution"
tags: [ILP, Tomasulo, 乱序执行, 超标量, 分支预测]
level: 进阶
weight: 30
---

# 4.3 指令级并行与乱序执行 / Instruction-Level Parallelism & Out-of-Order Execution

> 一句话中文导语：当单条指令已经快不起来，就从"同时执行多条指令"里挤性能——本章用记分牌、Tomasulo 与重排序缓冲，讲清楚乱序执行如何既快又对。
> One-sentence English lead: When a single instruction can't go faster, squeeze performance from running several at once; this chapter uses scoreboarding, Tomasulo's algorithm, and the reorder buffer to explain how out-of-order execution is both fast and correct.

## Abstract

This chapter moves from pipelining to instruction-level parallelism (ILP). We define the three data dependencies — RAW, WAR, and WAW — and contrast static (compiler) scheduling with dynamic (hardware) scheduling. We study the scoreboard as a first dynamic scheduler, then study Tomasulo's algorithm in depth: reservation stations, the common data bus, and register renaming, showing how it eliminates WAR and WAW hazards. The reorder buffer restores precise exceptions and in-order commit, enabling speculative execution with branch prediction. We close with superscalar issue and VLIW, and hand-trace a six-instruction sequence through Tomasulo cycle by cycle.

## 1. ILP 与三种数据依赖 / ILP and the Three Data Dependencies

**指令级并行**（Instruction-Level Parallelism, ILP）指：程序里有多少条指令可以**同时执行**。限制 ILP 的头号因素是**指令之间的依赖**。依赖分两类——控制依赖（由分支引起，见第 6 节）和数据依赖。数据依赖又分三种，这是本章的地基：

- **RAW（Read After Write，真依赖 / true dependence）**：指令 `j` 要读指令 `i` 刚写的结果。例如 `add x1,x2,x3` 后接 `sub x4,x1,x5`。这是"本质依赖"，**无法消除**，只能靠转发或等待。
- **WAR（Write After Read，反依赖 / anti-dependence）**：指令 `j` 要写指令 `i` 尚未读的寄存器。例如 `sub x4,x1,x5` 后接 `add x1,x6,x7`——若 `add` 先写 `x1`，`sub` 就读错。**可以通过寄存器重命名消除**。
- **WAW（Write After Write，输出依赖 / output dependence）**：`i` 与 `j` 写同一寄存器，写回顺序颠倒会留下错误值。**也可以通过重命名消除**。

一句话记忆：**RAW 是"读需等写"，WAR 是"写需等读"，WAW 是"写需等写"**。后两者只是"寄存器名字不够用"造成的假冲突——Tomasulo 的重命名正是给寄存器"改名字"，让假冲突消失。

## 2. 静态调度 vs. 动态调度 / Static vs. Dynamic Scheduling

让更多指令同时执行，有两种截然不同的路线：

- **静态调度（static scheduling）**：由**编译器**在编译期重排指令。编译器做软件流水（software pipelining）、循环展开（loop unrolling）、填充延迟槽，硬件则老老实实按序发射。优点：硬件简单、功耗低；缺点：编译器看不到运行时行为（比如缓存未命中导致访存延迟忽长忽短），只能按最坏情况保守排。
- **动态调度（dynamic scheduling）**：由**硬件**在运行期观察"哪些操作数就绪了"，按数据就绪顺序执行，而非程序顺序。这就是**乱序执行**（Out-of-Order execution, OoO）。优点：能适应真实的运行期延迟；缺点：硬件复杂。

现代高性能处理器几乎都采用动态调度，其经典算法正是本章主角——记分牌与 Tomasulo。

## 3. 记分牌算法思想 / The Scoreboard

**记分牌**（scoreboard）源自 1964 年的 CDC 6600，是最早的硬件动态调度。它的思想是"**集中登记、按需放行**"：一块记分牌记录每条指令走到哪一步、每个功能部件忙不忙、每个寄存器将由谁写。指令发射仍按程序顺序，但**执行与写回可以乱序**。遇到三种障碍时停住：

1. **结构障碍**：所需功能部件正忙 → 等待部件空闲；
2. **WAW 障碍**：目标寄存器已有一条更早的指令等着写 → 等待那条先写；
3. **WAR 障碍**：某个源寄存器是更早指令的目标（且那条还没读完它）→ 等待它先读。

记分牌的局限一目了然：它**只是"检测到假冲突就停"**，并不能消除 WAR/WAW；而且结果写回寄存器堆后，依赖者还要再去读，转发能力弱。Tomasulo 算法在这一点上做出了质的飞跃。

## 4. Tomasulo 算法详解 / Tomasulo's Algorithm

**Tomasulo 算法**由 Robert Tomasulo 在 1967 年提出，用于 IBM System/360 Model 91 的浮点单元。它用三个机制把动态调度推向成熟：

**① 保留站（reservation station）**：每个功能部件前挂一组保留站，指令发射时就"占位"。保留站记下操作数：若就绪就存**值**，未就绪就存**生产者的标签**（tag），原地等待。指令不再占着流水线干等，后面的指令可以继续发射。

**② 公共数据总线（Common Data Bus, CDB）**：所有功能部件共用的**广播总线**。某个部件算完，就把"结果 + 标签"广播到 CDB；所有保留站和寄存器堆都盯着这条总线，标签匹配就把值锁存下来。这天然实现了"一对多转发"。

**③ 寄存器重命名（register renaming）**：寄存器堆不再只存值，而是存"值**或**将产生该值的部件标签"。指令发射时，把目标寄存器改指向自己的保留站——这就是"改名"。它的两个直接后果：

- **消除 WAR**：操作数在**发射那一刻**就被读进保留站（值或标签），之后寄存器被谁改写都与我无关；
- **消除 WAW**：目标寄存器被改指向最新生产者，旧生产者的结果虽在 CDB 上，但后续读者只认新标签。

一条指令在 Tomasulo 机器上经历三步：

```text
发射(Issue)：按程序顺序取指令，找到空闲保留站，读操作数（值或标签），重命名目标寄存器。
执行(Execute)：当保留站里所有操作数就绪，功能部件开始计算；不同部件延迟不同。
写回(Write)：结果连同标签广播到 CDB，等待该标签的保留站与寄存器堆同时锁存。
```

发射是**按序**的（保证依赖关系不被打乱），执行与写回是**乱序**的（谁先就绪谁先算）。注意：单一 CDB 每拍只能广播一个结果，多个部件同拍完成会冲突——真实实现要么加多条 CDB，要么仲裁，这是"结构冒险"在动态调度里的新形态。

## 5. 精确异常与重排序缓冲 / Precise Exceptions and the Reorder Buffer

乱序执行带来一个新问题：第 `i` 条指令出了异常，第 `i+1` 条却可能已经算完——程序员看到的机器状态会"错乱"。4.2 章精读的 Smith & Pleszkun 论文给出的答案是 **重排序缓冲**（Reorder Buffer, ROB）：

- 每条指令在**发射时按序**分配一个 ROB 条目，占住位置；
- 指令可以乱序执行、乱序把结果写进自己的 ROB 条目；
- **提交（commit）必须按程序顺序**：只有排在最前面的 ROB 条目完成，才把结果真正写回寄存器堆（成为"架构可见"状态），然后该条目退休（retire）。

一旦异常发生，处理器只需**丢弃出错指令之后的 ROB 条目**，架构状态自然回到"恰好停在出错指令之前"——精确异常（precise exception）得以保证。于是现代乱序核的完整拼图就清晰了：**Tomasulo 负责"乱序执行"，ROB 负责"顺序提交"**，二者配合，既快又对。ROB 还能充当额外的寄存器来源（读操作数时先查 ROB），进一步弱化对寄存器堆的竞争。

## 6. 推测执行与分支预测 / Speculation and Branch Prediction

有了 ROB，"乱序"还能更进一步变成"**推测**"：在分支结果未知前就**猜测方向、提前执行**后面的指令，猜错了再回滚。推测的核心是**分支预测**（branch prediction）：

- **分支目标缓冲（Branch Target Buffer, BTB）**：一张"分支地址 → 目标地址"的小缓存。取指时查到 BTB 命中且该分支上次被预测为跳转，就提前跳到目标取指。
- **两位饱和计数器（2-bit saturating counter）**：每个分支一个 2 位状态机，四种状态（强不跳 / 弱不跳 / 弱跳 / 强跳），按实际结果递增递减。它**抗干扰**——一次偶然的跳/不跳不会翻转预测，只有连续两次相反才改变方向，对循环这类规律分支预测很准。
- **TAGE 预测器**：一句话概括——把多个不同历史长度的预测表组织起来，用标签（tag）匹配选中最长命中的那张表，近年分支预测竞赛的常胜将军。
- **恢复机制**：一旦在提交前发现猜错，就**冲刷**（flush）比该分支更年轻的所有指令，恢复正确的 PC，并更新预测器状态。

推测执行把控制依赖也"消化"掉了，让处理器能在分支之后继续挖 ILP，是现代高性能核与简单流水线的分水岭。

## 7. 超标量 / Superscalar

五级流水每拍最多发射 1 条指令（单发射）。**超标量**（superscalar）处理器每拍发射**多条**指令：双发射（dual-issue）、四发射（4-way）乃至更宽。三个关键参数：

- **发射宽度（issue width）**：每周期最多发射的指令数；
- **功能部件数量**：没有足够的 ALU/访存口，发射再多也执行不过来；
- **窗口大小（window）**：ROB、保留站、发射队列（issue queue）的容量，决定了处理器"放眼多远"去找可并行的指令。

超标量的难点在于：指令间的依赖、分支、以及"唤醒/选择"逻辑（每拍要从几十条候选里挑出可发射的）都随宽度急剧复杂化，功耗也直线上升。因此发射宽度存在实际天花板——这也是第 8 节 VLIW 与后续多核路线出现的动因之一。

## 8. VLIW：把并行交给编译器 / VLIW: Leave Parallelism to the Compiler

**VLIW**（Very Long Instruction Word，超长指令字）是另一条思路：硬件完全不做动态调度，而是把多条**互不依赖**的指令打包成一条很宽的"指令字"，由**编译器在编译期显式标出并行**。硬件简单、省电，但代价巨大：

- 编译器必须精确知道每条指令的延迟（一旦实现改延迟，老代码就错）；
- 遇到缓存未命中这类**运行期**才知道的延迟，静态排布无能为力；
- 二进制兼容性差——换一个更宽/更深的实现，程序往往要重新编译。

最著名的实践是 Intel/HP 的 **Itanium**（EPIC 架构）。它最终在商业上失败，教训深刻：**"编译器全知全能"的假设不成立**，运行期的不确定性（访存、分支）决定了动态调度才是通用处理器的正道。VLIW 思想后来在 **DSP、GPU、AI 加速器**等"负载可预测"的领域找到了归宿——这也是领域专用架构（DSA）的先声。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 乱序执行 | Out-of-order execution (OoO) | 按数据就绪而非程序顺序执行 |
| 记分牌 | Scoreboard | 动态调度方法之一 |
| Tomasulo 算法 | Tomasulo's algorithm | 基于保留站的动态调度算法 |
| 重排序缓冲 | Reorder buffer (ROB) | 保证精确异常与顺序提交 |
| 超标量 | Superscalar | 每周期发射多条指令 |
| 指令级并行 | Instruction-Level Parallelism (ILP) | 程序内可同时执行的指令数 |
| 保留站 | Reservation station | 记录操作数并等待其就绪的缓冲 |
| 公共数据总线 | Common Data Bus (CDB) | 广播运算结果的共享总线 |
| 寄存器重命名 | Register renaming | 用标签改写寄存器指向以消除 WAR/WAW |
| 分支目标缓冲 | Branch Target Buffer (BTB) | 缓存分支目标地址以提前取指 |

## 实例 / Examples

**用表格手推一个 6 指令序列在 Tomasulo 算法下的逐周期状态**。配置：2 个 load 缓冲（L1/L2，延迟 1）、2 个加法保留站（A1/A2，延迟 2）、1 个乘法保留站（M1，延迟 3），单一 CDB。约定：指令在周期 `c` 开始执行、延迟 `L` 拍，则在周期 `c+L−1` 末尾广播结果，依赖者最早在周期 `c+L` 开始执行。

指令序列与依赖分类：

```asm
I1: L.D   F2, 0(R1)     # F2 = mem[R1]
I2: L.D   F4, 8(R1)     # F4 = mem[R1+8]
I3: ADD.D F6, F2, F4    # F6 = F2 + F4      （RAW：读 I1/I2）
I4: MUL.D F2, F6, F8    # F2 = F6 * F8      （RAW 读 F6；WAW 写 F2）
I5: SUB.D F4, F6, F2    # F4 = F6 - F2      （RAW 读 F6/F2；WAR 写 F4）
I6: ADD.D F6, F2, F4    # F6 = F2 + F4      （RAW 读 F2/F4；WAW 写 F6）
```

逐周期推演（"F2←L1" 表示寄存器 F2 被重命名为"由 L1 产生"）：

| 周期 | 发射 | 开始执行 | CDB 写回 | 备注 |
| --- | --- | --- | --- | --- |
| 1 | I1→L1 | — | — | F2←L1 |
| 2 | I2→L2 | I1 | F2(L1) | F4←L2 |
| 3 | I3→A1 | I2 | F4(L2) | F6←A1；A1 的 F4 等 L2 |
| 4 | I4→M1 | I3 | — | F2←M1（WAW）；M1 的 F6 等 A1 |
| 5 | I5→A2 | — | F6(A1) | F4←A2（WAR）；I4、I5 锁存 F6 |
| 6 | I6→A1 | I4 | — | F6←A1（WAW）；I5/I6 等 F2 |
| 7 | — | — | — | I5、I6 仍在等 M1 的 F2 |
| 8 | — | — | F2(M1) | I5、I6 的 F2 就绪 |
| 9 | — | I5 | — | |
| 10 | — | — | F4(A2) | I6 的 F4 就绪 |
| 11 | — | I6 | — | |
| 12 | — | — | F6(A1) | 全部完成，共 12 周期 |

从这张表能读出三个关键结论：

1. **RAW 靠"等 CDB"解决**：I4 发射后停在 M1，直到第 5 拍 A1 广播 F6 才在第 6 拍开始算——真依赖必须等，谁都绕不开。
2. **WAR 靠"发射即读"消除**：I3 在第 3 拍发射时就把 F4 的标签（L2）读进 A1，第 5 拍 I5 把 F4 改名为 A2 时，I3 早已拿走了自己要的值，互不干扰。
3. **WAW 靠"重命名"消除**：F2 先被 I1 写成 L1，第 4 拍又被 I4 改名为 M1——I5、I6 读 F2 时认的是 M1（第 8 拍广播），而非 I1 的旧值；F6 同理被 I3、I6 先后改名。旧值与新值"各写各的标签"，写回顺序不再影响正确性。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：An Efficient Algorithm for Exploiting Multiple Arithmetic Units
- 作者 / Authors：Robert M. Tomasulo
- 发表 / Venue & Year：*IBM Journal of Research and Development*, 1967

### 背景 / Background
1960 年代，IBM System/360 Model 91 想做出当时最快的科学计算浮点性能，但它要求**二进制兼容**——老程序无需重新编译就能直接跑，因此"靠编译器重排"的静态路线走不通。浮点运算延迟又很长（加法 2 拍、乘法 3–6 拍、除法十几拍），按序发射会把流水线堵死。

### 核心方法 / Key Ideas
Tomasulo 的解法是让硬件**在运行时动态调度**：用保留站（reservation station）暂存操作数、用公共数据总线（CDB）广播结果、用寄存器标签实现**寄存器重命名**。指令按序发射，但谁的操作数先齐谁先执行，写回也乱序。重命名一举消除了 WAR/WAW 假依赖，CDB 则让结果"广播式转发"给所有等待者。

### 结论 / Conclusions
论文证明，这套分布式调度能显著提升多个浮点部件的利用率，在保持二进制兼容的前提下逼近更高的 ILP。它不依赖编译器重排，也无需中央控制器。此后 IBM 360/91 的浮点核成为乱序执行的原型，其思想被后人反复实现与扩展。

### 对学习的启示 / Takeaways
第一，Tomasulo 把"消除假依赖"和"真依赖等待"分而治之——重命名处理 WAR/WAW，CDB+保留站处理 RAW，这个二分至今仍是乱序核的基本骨架。第二，它示范了"为兼容性而设计"：硬件承担复杂度，换取软件资产不流失。第三，与 Smith & Sohi 1995 的综述《The Microarchitecture of Superscalar Processors》（*Proc. IEEE*, 1995）对照阅读，能看到 Tomasulo 如何被放进取指、译码、发射、执行、提交、退休的完整超标量框架里——一篇是"点"的原创，一篇是"面"的总览，合起来就是乱序执行的完整地图。

## 练习 / Exercises

1. （基础）判断下列相邻指令对各自的依赖类型（RAW/WAR/WAW/无）：① `add x1,x2,x3` 后接 `add x4,x1,x5`；② `sub x1,x2,x3` 后接 `add x2,x4,x5`；③ `add x1,x2,x3` 后接 `mul x1,x4,x5`。并指出哪种必须等待、哪种可被重命名消除。
2. （进阶）在实例的 Tomasulo 推演中，若把乘法延迟从 3 改为 5，重画周期表（只需给出与原文不同的部分），总周期变为多少？并说明单一 CDB 是否会成为新的瓶颈。
3. （进阶）简述记分牌与 Tomasulo 在处理 WAR/WAW 上的本质区别：为什么记分牌"停顿"，而 Tomasulo "消除"？
4. （思考）VLIW 在通用处理器（Itanium）失败，却在 DSP/GPU/AI 加速器上复兴。结合"负载可预测性、延迟确定性、编译重编译成本"三个角度，解释同一思想为何在不同领域命运迥异。

## 参考资料 / References

1. Tomasulo, R. M. "An Efficient Algorithm for Exploiting Multiple Arithmetic Units." *IBM Journal of R&D*, 1967.
2. Smith, J. E., & Sohi, G. S. "The Microarchitecture of Superscalar Processors." *Proc. IEEE*, 1995.
3. Hennessy, J. L., & Patterson, D. A. *Computer Architecture: A Quantitative Approach, 6th ed.* Morgan Kaufmann. （教材，第 3 章）
4. Smith, J. E., & Pleszkun, A. R. "Implementing Precise Interrupts in Pipelined Processors." *IEEE Trans. Computers*, 1988. （ROB 与精确异常，衔接本章第 5 节）
