# 附录 · 术语表 / Glossary

按主题分组的中英双语术语表。术语正文中首次出现时会标注英文，这里给出统一定义。

## 电路与器件 / Circuits & Devices

| 中文 | English | 说明 |
| --- | --- | --- |
| 电压 | Voltage | 单位电荷的电势能差，单位伏特（V） |
| 电流 | Current | 电荷流动速率，单位安培（A） |
| 电阻 | Resistance | 阻碍电流的元件特性，单位欧姆（Ω） |
| 电容 | Capacitance | 存储电荷的能力，单位法拉（F） |
| MOSFET | Metal-Oxide-Semiconductor FET | 金属-氧化物-半导体场效应晶体管 |
| 阈值电压 | Threshold voltage (Vth) | 沟道开始导通所需的栅源电压 |
| 噪声容限 | Noise margin | 逻辑电平抗干扰的能力范围 |
| 传播延迟 | Propagation delay (tpd) | 输入变化到输出稳定的时间 |
| 摩尔定律 | Moore's law | 集成电路晶体管密度约每两年翻一番的经验规律 |
| Dennard 缩放 | Dennard scaling | 缩小尺寸可同步提升频率并降低功耗的规律 |

## 数字逻辑 / Digital Logic

| 中文 | English | 说明 |
| --- | --- | --- |
| 组合逻辑 | Combinational logic | 输出仅由当前输入决定 |
| 时序逻辑 | Sequential logic | 输出取决于输入与历史状态 |
| 真值表 | Truth table | 穷举输入组合与输出的对应表 |
| 卡诺图 | Karnaugh map (K-map) | 可视化逻辑化简工具 |
| 触发器 | Flip-flop | 边沿触发的一位存储单元 |
| 锁存器 | Latch | 电平敏感的一位存储单元 |
| 有限状态机 | Finite State Machine (FSM) | 状态 + 转移规则的抽象模型 |
| 亚稳态 | Metastability | 触发器输出长期停留在非法电平的现象 |
| 建立时间 | Setup time (tsu) | 时钟沿前数据必须稳定的时间 |
| 保持时间 | Hold time (th) | 时钟沿后数据必须稳定的时间 |
| 时钟偏斜 | Clock skew | 时钟到达不同触发器的时间差 |
| 时钟域交叉 | Clock domain crossing (CDC) | 信号在不同时钟域间传递 |

## 计算机组成与体系结构 / Organization & Architecture

| 中文 | English | 说明 |
| --- | --- | --- |
| 指令集架构 | Instruction Set Architecture (ISA) | 软件与硬件之间的契约 |
| 数据通路 | Datapath | 数据流动所经过的功能部件 |
| 控制器 | Control unit | 产生控制信号的部件 |
| 算术逻辑单元 | Arithmetic Logic Unit (ALU) | 执行算术与逻辑运算 |
| 寄存器堆 | Register file | 少量高速存储单元阵列 |
| 程序计数器 | Program Counter (PC) | 指向下一条指令地址 |
| 流水线 | Pipeline | 重叠执行多条指令的技术 |
| 冒险/冲突 | Hazard | 流水线中阻止下一条指令执行的情况 |
| 转发 | Forwarding / bypass | 把结果直接传给后续指令避免等待 |
| 分支预测 | Branch prediction | 猜测分支方向以避免停顿 |
| 乱序执行 | Out-of-order execution (OoO) | 按数据就绪而非程序顺序执行 |
| 记分牌 | Scoreboard | 动态调度方法之一 |
| Tomasulo 算法 | Tomasulo's algorithm | 基于保留站的动态调度算法 |
| 重排序缓冲 | Reorder buffer (ROB) | 保证精确异常与顺序提交 |
| 超标量 | Superscalar | 每周期发射多条指令 |
| 缓存 | Cache | 靠近 CPU 的高速小容量存储 |
| 缓存一致性 | Cache coherence | 多核间缓存数据一致的协议问题 |
| 内存一致性模型 | Memory consistency model | 对访存次序的编程可见约定 |
| 虚拟内存 | Virtual memory | 地址空间的虚拟化与分页机制 |
| TLB | Translation Lookaside Buffer | 页表项的高速缓存 |
| 事务性内存 | Transactional memory | 以事务语义简化并发编程 |
| 阿姆达尔定律 | Amdahl's law | 并行加速受串行部分限制 |
| Roofline 模型 | Roofline model | 性能上界（算力/带宽）可视化模型 |

## 硬件描述语言与设计 / HDL & Design

| 中文 | English | 说明 |
| --- | --- | --- |
| 硬件描述语言 | Hardware Description Language (HDL) | 描述数字电路的编程语言 |
| 综合 | Synthesis | 把 RTL 转成门级网表 |
| 阻塞赋值 | Blocking assignment (`=`) | 顺序执行，用于组合逻辑建模 |
| 非阻塞赋值 | Nonblocking assignment (`<=`) | 并行更新，用于时序逻辑建模 |
| 测试平台 | Testbench | 验证设计的激励与检查代码 |
| 断言 | Assertion (SVA) | 描述必须成立的时序性质 |
| 覆盖率 | Coverage | 衡量验证充分性的指标 |
| 约束随机 | Constrained-random | 带约束的随机激励生成方法 |
| UVM | Universal Verification Methodology | 基于 SystemVerilog 的验证方法学 |
| 形式验证 | Formal verification | 数学证明性质，而非仿真 |
| 等价性检查 | Equivalence checking | 证明两个网表功能等价 |
| 可测性设计 | Design for Testability (DFT) | 为测试而添加的结构 |
| 扫描链 | Scan chain | 把触发器串成移位寄存器以便测试 |
| 自动测试向量生成 | ATPG | 自动生成检测故障的测试向量 |
| 建立/保持违例 | Setup/hold violation | 时序不满足导致的采样错误 |

## 系统与芯片 / Systems & Chips

| 中文 | English | 说明 |
| --- | --- | --- |
| 片上系统 | System-on-Chip (SoC) | 集成处理器+外设+存储于单芯片 |
| AXI | Advanced eXtensible Interface | ARM 高性能片上总线协议 |
| 直接内存访问 | Direct Memory Access (DMA) | 外设绕过 CPU 直接读写内存 |
| 中断 | Interrupt | 异步事件打断 CPU 正常流程 |
| 网络片上互连 | Network-on-Chip (NoC) | 以包交换网络组织片上通信 |
| 标准单元 | Standard cell | 预设计的等高度逻辑单元库 |
| 布局布线 | Place & Route (P&R) | 决定单元位置与连线 |
| 时钟树综合 | Clock Tree Synthesis (CTS) | 均衡时钟到达时间 |
| 静态时序分析 | Static Timing Analysis (STA) | 不靠仿真验证所有时序路径 |
| 版图 | Layout / GDSII | 芯片物理几何数据 |
| 流片 | Tape-out | 把设计交付制造 |
| 光刻 | Lithography | 用光把版图转移到晶圆 |
| FinFET / GAA | FinFET / Gate-All-Around | 先进晶体管结构 |
| 芯粒 | Chiplet | 以多颗小芯片异构集成 |
| 领域专用架构 | Domain-Specific Architecture (DSA) | 针对特定领域优化的架构 |
| 脉动阵列 | Systolic array | 数据有节奏流过处理单元阵列 |
| 存内计算 | Processing-in-Memory (PIM) | 在存储内部完成部分计算 |
