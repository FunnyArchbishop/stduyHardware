---
module: "07"
module_title: "处理器设计实战（一生一芯式）"
module_title_en: "Processor Design Practicum (YSYX-style)"
chapter: "7.4"
title: "一生一芯计划与流片之路"
title_en: "The YSYX Program & the Road to Tape-out"
tags: [一生一芯, 流片, 开源芯片, 香山]
level: 进阶
weight: 40
---

# 7.4 一生一芯计划与流片之路 / The YSYX Program & the Road to Tape-out

> 一句话中文导语：从"会写 RTL"到"流片点亮芯片"，中间隔着一整套工程流程——本章带你俯瞰这条路并给出参与路线图。
> One-sentence English lead: Between writing RTL and seeing your own chip light up lies a whole engineering pipeline — this chapter surveys that road and gives you a route to join it.

## Abstract

This chapter steps back from code to survey the YSYX (One Student One Chip) program and the open-source chip ecosystem around it. We describe the program's staged structure (pre-learning, foundations, advanced, tape-out), the community and tooling that support it, and what the road from RTL to a physical chip looks like — open-source flows such as OpenLane/SkyWater and low-cost tape-out options such as TinyTapeout. We then study the XiangShan (香山) paper as the industrial-scale application of agile, open methodology, and close with practical advice on participation, time investment, and common pitfalls. Throughout, references point to Modules 08–10 for the underlying techniques.

## 1. 一生一芯计划是什么 / What Is YSYX

**一生一芯（One Student One Chip）** 是由中国科学院计算技术研究所发起的开源芯片人才培养计划，口号是"**让每个学生都能设计一颗自己的 RISC-V 处理器芯片**"。它的核心理念：学习芯片设计最好的方式不是刷题，而是**真的做出一颗芯片并流片点亮**。

计划的公开课程（https://ysyx.oscc.cc/）按 **PA（Programming Assignment）** 分阶段推进：

| 阶段 | 名称 | 目标 | 对应本工具 |
| --- | --- | --- | --- |
| PA0/预学习 | 环境与基础 | 搭好 Linux + Verilator + 工具链 | 附录·工具速查 |
| PA1 | NEMU | 写好指令级模拟器 + difftest | 7.1 章 |
| PA2 | NPC | 单周期 → 五级流水 RISC-V 核 | 7.2 章 |
| PA3 | AM + SoC | 抽象机器、外设、跑通程序 | 7.3 章、模块 08 |
| PA4/流片 | 后端与流片 | 综合、布局布线、签核、交付制造 | 模块 09 |

每阶段的**验收标准都是"能跑"**：PA1 是模拟器跑通测试集；PA2 是 RTL 与模拟器 difftest 对拍通过；PA4 是版图通过签核检查。这种"小步快跑、每步可验证"的设计，正是本模块前三章方法的制度化。

## 2. 开源芯片生态 / The Open-Source Chip Ecosystem

一生一芯不是孤岛，它站在一套快速成长的开源生态上：

| 生态层 | 代表项目 | 作用 |
| --- | --- | --- |
| 开放 ISA | RISC-V | 免费可扩展的指令集（第 4.1 章） |
| 开源 IP | Rocket、BOOM、香山 | 可参考/可复用的处理器实现 |
| 开源 EDA | Verilator、Yosys、OpenROAD、OpenLane | 仿真、综合、布局布线全流程 |
| 开源 PDK | SkyWater 130nm | 真实可制造的工艺库 |
| 开源流片 | TinyTapeout、开源芯片社区（OSCC） | 低成本真实流片渠道 |

这套生态的意义在第 0.3 章讲过：**十年前"个人流片"不可想象，今天一个学生用开源工具零成本跑通全流程**。第 9.3 章会给 OpenLane 流程的完整实操，第 10.5 章讲香山与 Chiplet 的产业级实践。

## 3. 从 RTL 到芯片：流片之路 / From RTL to Silicon

一次完整流片要经过（细节见模块 09）：

```text
RTL(7.2) → 功能验证(6.x) → 逻辑综合(9.1) → 布局布线(9.2/9.3)
        → DRC/LVS/STA 签核 → GDSII 交付 → 代工厂制造(9.4) → 封装 → 回片测试
```

学生低成本体验流片的两种路径：

- **TinyTapeout**：把自己的小设计放进共享晶圆的固定面积（如 150×170 μm），几十到一百多美元即可真实制造，适合"第一颗芯片"；
- **OpenLane + SkyWater**：完整跑通 RTL2GDS 流程，得到可提交的 GDSII 与签核报告，适合完整练习后端。

**回片测试（bring-up）** 是流片的最后一关：拿到芯片后上电、烧固件、跑测试向量，验证硅片行为与仿真一致。第 6.4 章的 DFT/扫描链就是为这一关准备的工业级手段。

## 4. 从教学到产业：香山的敏捷设计 / From Education to Industry: XiangShan's Agile Design

一生一芯培养的"工程化处理器设计"能力，与产业界高端实践一脉相承。**香山（XiangShan）** 是开源高性能 RISC-V 处理器项目（中科院计算所），它的方法论正是本章论文精读对象。要点：

- **敏捷开发**：用 Chisel（嵌入 Scala 的硬件构造语言）编写 RTL，配合持续集成（CI），大幅压缩设计迭代周期；
- **分阶段流片**：雁栖湖（28nm，2021）→ 南湖（14nm，2023）→ 昆明湖（2024+），每一代都在真实硅片上验证；
- **开放协作**：代码与文档开源，学生通过开源芯片社区直接参与高性能核的开发——一生一芯的"进阶"阶段就是通向这里的台阶。

## 5. 参与路线图与学习建议 / A Roadmap & Practical Advice

**建议节奏**（以每周 10~15 小时计）：

| 阶段 | 内容 | 周期 | 里程碑 |
| --- | --- | --- | --- |
| 第 1 个月 | 本工具模块 00–03 + PA0 | 打基础 | 能读汇编、懂单周期通路 |
| 第 2–3 个月 | 模块 04–05 + PA1 | NEMU | difftest 跑通 riscv-tests |
| 第 3–5 个月 | 模块 05–07 + PA2 | NPC | 五级流水与模拟器逐条对拍 |
| 第 5–7 个月 | 模块 08 + PA3 | SoC | 跑通 OS/游戏等真实程序 |
| 之后 | 模块 09 + PA4/流片 | 后端 | GDSII 签核 / TinyTapeout 回片 |

**常见困难与对策**：

1. **"代码写出来了，波形看不懂"** → 回到 difftest：状态比对比波形更接近 bug 本质，波形只用于确认时序；
2. **冒险 bug 反复出现** → 用 7.2 章的"最小复现 + 逐段增强"节奏，不要一次加齐所有特性；
3. **卡在环境配置** → 用附录工具速查的 WSL2/容器方案，环境问题不值得消耗学习热情；
4. **想做高性能却无从下手** → 先精读 4.3/4.4 章与 Smith & Sohi 1995，再读香山文档按模块切入。

**阶段性自测题**（能否进入下一阶段？）：
- 能否手写 `bne` 的机器码并解释每一位？（PA1 门槛）
- 能否画出 load-use 停顿的流水线时序图？（PA2 门槛）
- 能否说出 UART 一个字节从 CPU 写入到串行发送的完整路径？（PA3 门槛）
- 能否读懂 STA 报告的 slack 字段？（PA4 门槛）

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 一生一芯 | One Student One Chip (YSYX) | 开源芯片人才培养计划 |
| 编程作业 | Programming Assignment (PA) | 计划的分阶段实践任务 |
| 流片 | Tape-out | 设计交付制造 |
| 签核 | Sign-off | 流片前的最终检查（DRC/LVS/STA） |
| 回片测试 | Bring-up | 硅片到手后的验证流程 |
| 敏捷硬件开发 | Agile hardware development | 借鉴软件工程的快速迭代方法学 |
| Chisel | Chisel | 嵌入 Scala 的硬件构造语言 |
| 香山 | XiangShan | 开源高性能 RISC-V 处理器项目 |
| 开源 PDK | Open-source PDK | 可自由使用的工艺设计套件 |
| TinyTapeout | TinyTapeout | 低成本共享流片项目 |

## 实例 / Examples

参与路径清单（可直接照做）：

```text
□ 1. 阅读一生一芯课程主页 https://ysyx.oscc.cc/ 的"预学习"部分
□ 2. 本地跑通 iverilog/Verilator 的 Hello 仿真（附录·工具速查）
□ 3. 完成 7.1 章模拟器并跑通求和程序
□ 4. 注册开源芯片社区账号，围观往期流片答辩录像
□ 5. 完成 7.2 章流水线骨架与 difftest 对拍
□ 6. 在 TinyTapeout 提交一个最小设计，完成第一次真实流片
```

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Towards Developing High Performance RISC-V Processors Using Agile Methodology
- 作者 / Authors：Yinan Xu 等（中科院计算所）
- 发表 / Venue & Year：MICRO, 2022

### 背景 / Background
传统高性能处理器开发周期以年计、团队以百人计，敏捷方法能否用于处理器这一"最难软件化"的硬件领域？香山项目用自身实践回答：用 Chisel + 强测试文化 + 分阶段流片，把高性能 RISC-V 核的开发速度提升一个数量级。

### 核心方法 / Key Ideas
三点：① 用 Chisel 的参数化与面向对象特性大幅减少 RTL 代码量并支持快速架构探索；② 建立覆盖"单元测试→随机测试→difftest→OS 级负载"的验证体系，bug 在提交当天被发现；③ 架构探索阶段用性能模型先行，流片只验证最终方案。

### 结论 / Conclusions
敏捷方法让一支小团队做出了与国际一线水平可比的通用高性能核（SPEC 分数对比见论文），证明"开放 ISA + 敏捷方法"可以重构处理器研发模式——这正是黄金时代论文（00-3 章）预言的现实注脚。

### 对学习的启示 / Takeaways
学生项目与顶级项目的底层方法论是相通的：**可信参考模型 + 分层验证 + 每步可跑**。你在 7.1–7.3 章建立的习惯，放大一万倍就是香山的工程体系。

## 练习 / Exercises

1. （基础）画出 PA 四个阶段与本工具模块 00–09 的对应关系图，标出每个阶段"验收标准是什么"。
2. （进阶）调研 TinyTapeout 最新一期的面积与价格，估算把你 7.2 章的流水线核放入其面积需要裁剪哪些部分（乘法器？缓存？）。
3. （进阶）香山使用 Chisel 而非 Verilog。列出 Chisel 相对 Verilog 的至少三点优势与两点代价（可查阅第 10.5 章）。
4. （思考）"先性能模型、后 RTL"与"先模拟器、后 RTL"是什么关系？为什么二者都成立？

## 参考资料 / References

1. 一生一芯计划课程主页 — https://ysyx.oscc.cc/
2. Xu, Y. et al. "Towards Developing High Performance RISC-V Processors Using Agile Methodology." *MICRO*, 2022.
3. 香山处理器项目 — https://github.com/OpenXiangShan/XiangShan
4. TinyTapeout — https://tinytapeout.com/
5. Hennessy, J. L., & Patterson, D. A. "A New Golden Age for Computer Architecture." *CACM*, 2019.
