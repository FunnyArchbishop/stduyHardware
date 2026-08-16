---
module: "00"
module_title: "导论与学习地图"
module_title_en: "Introduction & Learning Map"
chapter: "0.2"
title: "学习路线图与先修知识"
title_en: "Learning Roadmap & Prerequisites"
tags: [学习路线, 工具链, 学习方法]
level: 入门
weight: 20
---

# 0.2 学习路线图与先修知识 / Learning Roadmap & Prerequisites

> 一句话中文导语：本章给你一张可执行的路线图，告诉你从零开始学硬件要先修什么、按什么顺序、用什么工具、怎么避开常见坑。
> One-sentence English lead: This chapter gives you an executable roadmap — what to learn first, in what order, with which tools, and which traps to avoid.

## Abstract

This chapter turns the panorama of Chapter 0.1 into a concrete plan. It lays out the knowledge dependency chain from circuits to architecture, then presents three learning routes — foundations, engineering practice, and architecture research — each with milestones. It lists the minimal prerequisites (digital logic, C, basic OS concepts) and surveys the open-source toolchain: iverilog, Verilator, Yosys, GTKWave, FPGA flows, and OpenLane. Finally, it offers a study methodology and warns against common beginner mistakes. After reading it, you should be able to schedule your first three months.

## 1. 知识依赖图：先学什么，后学什么 / The Knowledge Dependency Graph

硬件的知识体系是**严格分层、有先后依赖**的。跳过底层直接学上层，往往会在某一步"卡壳"却不知道原因。主干依赖关系如下：

```
电路基础 (01)  ──►  数字逻辑 (02)  ──►  计算机组成 (03)  ──►  体系结构 (04)
                      │                    │
                      ▼                    ▼
                 HDL 与 FPGA (05)     验证与测试 (06)
                      │
                      ▼
              处理器实战 (07) ──► SoC 设计 (08)
                                      │
             物理设计与制造 (09) ◄─────┘
                                      │
                        领域专用架构与前沿 (10)
```

- **电路基础**回答"晶体管和门为什么能工作"，是所有数字电路的物理根基。
- **数字逻辑**回答"如何用门搭出任意功能"，是 HDL 与处理器设计的前置。
- **计算机组成**回答"处理器内部如何执行一条指令"，把逻辑上升到"数据通路 + 控制器"。
- **体系结构**回答"如何让处理器又对又快"，引入 ISA、流水线、缓存、多核。
- 主干之外，**HDL/FPGA** 与 **验证** 是两条实践支线，它们把前面学到的理论变成可运行、可验证的工程。

一句话概括依赖关系：**数字逻辑依赖电路基础，计算机组成依赖数字逻辑，体系结构依赖计算机组成**。图中带数字的括号对应本工具的模块编号，你随时可以回到第 4 章的"模块映射表"核对。

## 2. 三条学习路线与里程碑 / Three Routes and Their Milestones

不同目标的读者，走不同的路线。本工具提供三条路线，对应附录 README 中的 A/B/C：

**路线 A · 打牢基础（约 3–4 个月）**
- 里程碑 A1：能独立推导组合/时序逻辑，会看波形、会算建立/保持时间。
- 里程碑 A2：能手写一个简单 ALU 与数据通路，讲清"一条指令如何走完流水线"。
- 里程碑 A3：能读懂一篇经典体系结构论文，并复述其贡献。
- 顺序：00 → 01 → 02 → 03 → 04。

**路线 B · 工程实战（约 4–6 个月）**
- 里程碑 B1：能用 Verilog 写出可综合的模块并通过仿真验证。
- 里程碑 B2：能搭一个带测试平台的完整小设计，用覆盖率说明验证充分性。
- 里程碑 B3：能跑通五级流水处理器或 SoC 集成，甚至在 FPGA 上点亮。
- 顺序：02 → 05 → 06 → 07 → 08。

**路线 C · 架构研究（6 个月以上）**
- 里程碑 C1：读完 ISA、流水线、缓存、多核各 1–2 篇经典论文。
- 里程碑 C2：能用性能模型（如 Roofline 模型）分析一个真实程序。
- 里程碑 C3：能就一个前沿方向（DSA、存内计算、Chiplet）写出综述并给出自己的判断。
- 顺序：04 → 10，配合附录论文清单按年代精读。

三条路线不是互斥的：多数读者会以 A 打底，再根据兴趣转入 B 或 C。

## 3. 先修知识：数电、C 语言、基本操作系统概念 / Prerequisites

本工具面向零基础，但有三样"先修"能显著降低学习坡度：

- **数字电子基础（数电）**：了解二进制、逻辑门、布尔代数、真值表（truth table）。这是数字逻辑模块（02）的直接前置。没有也不要紧，模块 01、02 会从零补起。
- **C 语言**：处理器设计、模拟器编写、RISC-V 工具链、SoC 固件都离不开 C。你至少要会写函数、指针、结构体，并能读懂 `for`/`while` 与位运算（`&`、`|`、`^`、`<<`、`>>`）。
- **基本操作系统概念**：进程、内存、文件、命令行的基本概念，以及会用终端、Git 和包管理器安装软件。因为开源工具链几乎都在命令行下运行。

这三样里，最容易被低估的是**命令行与 Git**：后面跑仿真、综合、流片流程，几乎每一步都是命令。建议第一周就把环境搭好（见下节工具链）。

## 4. 本工具配套工具链总览 / The Toolchain at a Glance

本工具的实例代码统一依赖一套**开源工具链**，完整安装与详细命令见附录《工具速查》。这里只给一张"谁是谁、干什么用"的地图：

| 工具 | 作用 | 在哪个模块最常用 |
| --- | --- | --- |
| Icarus Verilog (iverilog) | 编译并运行 Verilog 仿真 | 02、05、07 |
| GTKWave | 查看仿真波形 | 02、05、06、07 |
| Verilator | 高性能 Verilog/SystemVerilog 仿真与 lint | 05、06、07 |
| Yosys | 开源综合，RTL → 门级网表 | 05、09 |
| Vivado / Quartus | FPGA 集成开发环境（商用） | 05、07 |
| OpenLane + OpenROAD | 开源 RTL2GDS 物理设计流程 | 09 |
| riscv64-unknown-elf-gcc + Spike | RISC-V 交叉编译与指令模拟 | 03、04、07 |

工具链的**分层**恰好对应知识分层：`iverilog` 帮你验证"逻辑对不对"，`Yosys` 帮你验证"能不能变成门"，`OpenLane` 帮你验证"能不能变成真实版图"。一路工具走下来，你就完整地"摸"了一遍从 RTL 到芯片的流程。建议：Windows 用户优先用 WSL2；所有工具先用包管理器（`apt`/`brew`/`winget`）安装，再跑附录里的"常用命令速记"。

## 5. 学习方法论：读、写、读论文的循环 / A Study Methodology

硬件学习最容易变成"只看书、不落地"。推荐一个三环循环：

1. **读教材**：先读正文建立概念，术语首次出现时记下英文。
2. **写代码**：立刻把概念落到可运行的实例上——哪怕只是改一个参数、跑一个仿真，也要亲手敲一遍。
3. **读论文**：精读附录论文清单里对应的经典，用"五段式"（信息/背景/方法/结论/启示）写笔记。

配合一个著名技巧——**费曼技巧（Feynman Technique）**：尝试把一个概念讲给"完全不懂的人"听；讲不清的地方，就是你还没真正理解的地方，回到教材补上。对硬件尤其有效，因为"能不能讲清一条指令如何在流水线里走"几乎等价于"是否真的掌握"。

最后强调**输出驱动**：每学完一个模块，产出一样东西——一张框图、一段 Verilog、一篇论文笔记、一个跑通的仿真。有了产出，进度才可衡量。

## 6. 常见误区：别在这些地方绕远路 / Common Pitfalls

- **只读不写**：读十遍教材，不如动手写一个模块。硬件是"做"出来的理解，不是"看"出来的。
- **跳过时序分析**：很多人会搭组合逻辑就急着写处理器，却对时钟、建立时间（setup time）、保持时间（hold time）、亚稳态（metastability）一知半解。时序是数字设计的命门，越早建立越省事。
- **忽视验证**：写完代码就"看结果对不对"，不用测试平台（testbench）、不关心覆盖率（coverage）。真实芯片的验证工作量常超过设计本身，这是本工具反复强调的一条主线。
- **工具依赖过重、概念依赖过轻**：只会点 IDE 按钮，不懂背后的综合与网表，遇到问题就无从下手。开源命令行工具的价值正在于让你看清每一步。

| 误区 | 表现 | 对策 |
| --- | --- | --- |
| 只读不写 | 概念都懂，一写就废 | 每章跟着实例动手改、动手跑 |
| 跳过时序 | 组合电路会了，时序一头雾水 | 模块 02 的时序分析务必吃透 |
| 忽视验证 | 只测"正常情况" | 学 testbench、断言、覆盖率 |
| 工具依赖过重 | 换一个环境就不会 | 用命令行工具理解每步原理 |

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 指令集架构 | Instruction Set Architecture (ISA) | 软件与硬件之间的契约 |
| 硬件描述语言 | Hardware Description Language (HDL) | 描述数字电路的编程语言 |
| 综合 | Synthesis | 把 RTL 转成门级网表 |
| 测试平台 | Testbench | 验证设计的激励与检查代码 |
| 覆盖率 | Coverage | 衡量验证充分性的指标 |
| 静态时序分析 | Static Timing Analysis (STA) | 不靠仿真验证所有时序路径 |
| 领域专用架构 | Domain-Specific Architecture (DSA) | 针对特定领域优化的架构 |
| Roofline 模型 | Roofline model | 性能上界（算力/带宽）可视化模型 |

## 实例 / Examples

用一个 Python 脚本做"个人学习进度清单"，把路线 A 的里程碑与完成状态组织起来，边学边勾选。

```python
# examples/00-intro/roadmap/checklist.py
"""
三条学习路线的里程碑清单（可自行扩展）。
运行后打印未完成/已完成项，帮助你跟踪进度。
"""
ROUTES = {
    "A 打牢基础": [
        "A1 会看波形、会算建立/保持时间",
        "A2 手写 ALU 与数据通路，讲清流水线",
        "A3 读懂一篇经典体系结构论文并复述贡献",
    ],
    "B 工程实战": [
        "B1 写可综合 Verilog 模块并通过仿真",
        "B2 搭带 testbench 的完整设计并说明覆盖率",
        "B3 跑通五级流水或 SoC 集成",
    ],
    "C 架构研究": [
        "C1 精读 ISA/流水线/缓存/多核经典论文",
        "C2 用 Roofline 模型分析一个真实程序",
        "C3 写出前沿方向综述并给出自己的判断",
    ],
}

# 把已完成的里程碑写在这里（字符串需与上面完全一致）
DONE = {"A1 会看波形、会算建立/保持时间"}

def main():
    for route, milestones in ROUTES.items():
        print(f"[路线 {route}]")
        for m in milestones:
            mark = "[x]" if m in DONE else "[ ]"
            print(f"  {mark} {m}")
        print()

if __name__ == "__main__":
    main()
```

运行方式：`python examples/00-intro/roadmap/checklist.py`

用法建议：每完成一个里程碑，就把它的文字加进 `DONE` 集合，重新运行即得到最新进度。这个"清单 + 复述 + 产物"的组合，就是第 5 节方法论的落地。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：A New Golden Age for Computer Architecture
- 作者 / Authors：John L. Hennessy & David A. Patterson（2017 年图灵奖得主）
- 发表 / Venue & Year：*Communications of the ACM (CACM)*, 2019

### 背景 / Background
这篇论文是两位体系结构泰斗在图灵奖演讲基础上的总结。当时 Dennard 缩放（Dennard scaling）已经终结、摩尔定律明显放缓，传统"靠工艺红利提性能"的路子走不动了。作者站在历史转折点，回答"体系结构下一步往哪走"。本章从"为什么现在学硬件"的角度精读，完整精读放在第 0.3 章。

### 核心方法 / Key Ideas
作者的核心判断是：过去几十年，处理器性能提升主要靠"更高的时钟频率 + 更复杂的微架构"；但当功耗墙（power wall）、指令级并行墙（ILP wall）、内存墙（memory wall）三道墙同时出现后，旧的路线到达终点。新的机会来自三个方向——领域专用架构（DSA）、领域专用语言（DSL）与敏捷硬件开发、开放指令集（以 RISC-V 为代表）。

### 结论 / Conclusions
论文主张：体系结构正在进入一个"新黄金时代"。当通用处理器不再能"免费"提速，就需要为特定领域定制硬件，这需要新的设计方法（敏捷、开源）和新的软件接口（DSL）。对从业者和学生而言，这是一次难得的历史机遇窗口。

### 对学习的启示 / Takeaways
从"总览"角度，这篇论文最重要的启示是**时机**：你正处在一个设计方法剧烈变化的时代，旧经验在失效，新方法在形成，初学者与资深者之间的"历史包袱差距"被缩小了。因此，现在学硬件，不是学一套静止的知识，而是学一门正在重新洗牌的学科——这正是本工具把"导论"与"黄金时代"放在最前面的原因。

## 练习 / Exercises

1. （基础）默写主干知识依赖链（电路 → 逻辑 → 组成 → 体系结构），并说明为什么"体系结构"依赖"计算机组成"。
2. （进阶）选择一个目标（就业实战 / 考研 / 研究），从三条路线中选一条，用它给出你未来三个月的周计划（每周读哪几章、写什么代码、读哪篇论文）。
3. （思考）"验证工作量常超过设计本身"这句话如果成立，那么一个只会"写代码"而不会"验证"的硬件工程师，会在真实项目中遇到什么具体麻烦？请结合 testbench 与覆盖率作答。

## 参考资料 / References

1. Hennessy, J. L., & Patterson, D. A. "A New Golden Age for Computer Architecture." *CACM*, 2019.
2. Harris, D. M., & Harris, S. L. *Digital Design and Computer Architecture*. Morgan Kaufmann.（数字设计入门教材）
3. 本库附录《工具速查》：iverilog、Verilator、Yosys、GTKWave、FPGA、OpenLane 安装与命令。
