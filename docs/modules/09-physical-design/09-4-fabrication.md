---
module: "09"
module_title: "物理设计与芯片制造"
module_title_en: "Physical Design & Fabrication"
chapter: "9.4"
title: "芯片制造与封装"
title_en: "Chip Fabrication & Packaging"
tags: [光刻, FinFET, 良率, 封装, Chiplet, HBM]
level: 前沿
weight: 40
---

# 9.4 芯片制造与封装 / Chip Fabrication & Packaging

> 一句话中文导语：版图画好之后，芯片要经过光刻、刻蚀、注入、金属化与封装，才能从"设计图"变成"能上板的产品"。
> One-sentence English lead: After layout comes the physical journey — lithography, etch, implant, metallization, and packaging — that turns a design into a working product.

## Abstract

This chapter moves from design to the fab and package house. It explains the front-end wafer process (lithography, etch, ion implantation, metallization, and CMP), then traces process-node evolution from microns to nanometers, from planar MOSFETs to FinFET and GAA, and the role of EUV lithography. We model yield with defect-density statistics, survey packaging from DIP through BGA to 2.5D/3D integration with interposers, TSVs, HBM, and the UCIe chiplet standard. Finally we quantify mask NRE and wafer cost, and show how process corners (PVT) and DFM rules feed design margins back into the physical-design flow.

## 1. 制造流程 / The Fabrication Process

芯片制造在**晶圆（wafer）** 上进行：一摞圆柱形单晶硅锭（ingot）被切成约 0.7~1 mm 厚的圆片（主流直径 200 mm 或 300 mm），一颗晶圆上重复着成千上万颗相同的芯片（die）。制造是**自下而上的逐层加工**，核心步骤循环执行：

1. **光刻（lithography）**：在晶圆上涂光刻胶（photoresist），用**掩膜（mask/reticle）** 遮光曝光，把版图图形"印"到光刻胶上，再显影得到图形化的胶层。
2. **刻蚀（etching）**：用等离子体（干法刻蚀）或化学液（湿法）把未被光刻胶保护的薄膜材料蚀去，把胶层图形转移到下方薄膜。
3. **离子注入（ion implantation）**：把掺杂原子（硼、磷、砷）加速打入硅中，精确控制浓度与深度，形成晶体管的源/漏与阱。
4. **沉积（deposition）**：用 CVD/PVD 等沉积薄膜材料——多晶硅栅、氧化物绝缘层、金属层。
5. **金属化（metallization）**：沉积并刻蚀金属（铝、铜）形成互连线；铜互联用**大马士革（damascene）** 工艺——先刻槽再填铜。
6. **CMP（化学机械抛光，Chemical Mechanical Polishing）**：每次沉积/刻蚀后把表面磨平，否则多层堆叠时形貌起伏会让光刻失焦。

这组"沉积—光刻—刻蚀—注入—CMP"的循环会重复数十次，逐层构建出晶体管与数十层互连。完成后再做**测试、切割（dicing）** 与封装。这一整套是"前端制程（FEOL，造晶体管）+ 后端制程（BEOL，造互连）"的分工。

## 2. 工艺节点演进 / Process-Node Evolution

**工艺节点（process node）** 习惯上用最小特征尺寸（feature size，多为栅长/半节距）命名，如 "130 nm"、"7 nm"。但先进节点的数字已更多是营销口径而非真实物理尺寸——所谓"等效节点"。演进主线：

- **微米→纳米**：从 1970 年代 10 µm，到 2000 年代 130/90/65/45/32 nm。遵循**摩尔定律（Moore's law）**——单位面积晶体管数约每两年翻番——与 **Dennard 缩放（Dennard scaling）**——缩小尺寸可同步提升频率、降低每开关功耗。
- **平面→FinFET**：约 22 nm 起，平面晶体管的漏电（短沟道效应）失控，Intel 2011 年在 22 nm 商用 **FinFET**：把沟道立成"鳍（fin）"，栅从三面包住沟道，静电控制更强、漏电更低。
- **FinFET→GAA（Gate-All-Around）**：约 3 nm 起，鳍被拆成若干**纳米片（nanosheet）**，栅极**完全环绕**沟道，静电控制达到极致，是当前最先进量产的晶体管结构（术语表 FinFET/GAA 同源）。
- **光刻光源演进**：深紫外 DUV（193 nm）→ 浸没式（immersion）→ **EUV（极紫外，13.5 nm 波长）**。EUV 一次曝光即可印出极细图形，但设备昂贵（单台数亿美元）、需真空与多层反射镜，是先进节点的最大资本门槛。

Dennard 缩放约在 2005 年后失效（电压不能随尺寸无限下降），于是"翻番"更多来自结构创新（FinFET/GAA、3D 堆叠）而非纯尺寸缩小——这正是第 4 节封装从 2D 走向 2.5D/3D 的动因。

## 3. 良率与缺陷 / Yield & Defects

**良率（yield）** 是"能用的好芯片占晶圆上总芯片数的比例"，直接决定成本。缺陷（defect）——灰尘、划痕、金属残留——是良率的敌人。

经典 **泊松良率模型（Poisson yield model）** 假设缺陷随机独立分布：

```
Y = e^(-D·A)
```

其中 `D` 为缺陷密度（个/cm²）、`A` 为芯片面积。面积越大、缺陷密度越高，良率指数下降。改进版 **负二项模型（negative binomial）** 引入聚类因子 `α`，更贴近真实（缺陷往往成簇出现）。

应对策略：

- **冗余修复（redundancy）**：存储阵列（SRAM/DRAM）里加备用行/列，测试发现坏位后烧熔丝（fuse）切换到备用，把"带缺陷芯片"救回成好芯片；
- **DFM/良率设计**：放宽间距、加冗余通孔（redundant via）、避免孤岛图形；
- **芯片分割（die size 权衡）**：把大芯片拆成多个小芯片（chiplet）也是良率考量——面积减半，良率大幅上升。

良率是"经济可行性"的核心：同样工艺，大芯片（如 GPU）良率远低于小芯片（如 MCU），这也是 2.5D/3D 封装兴起的直接动力。

## 4. 封装演进 / Packaging Evolution

封装（packaging）把裸片保护起来并引出电气连接，从"把芯片装进塑料壳"演变成"在封装内做系统集成"。

- **DIP（双列直插）→ QFP（四边扁平）→ BGA（球栅阵列）**：引脚从两边、四边，演进到芯片底部整面锡球，IO 数量与密度持续提升。
- **2.5D 封装**：多颗 die 并排贴在一块**硅中介层（interposer）** 上，通过中介层里的精细布线互连。典型如 AMD 的 HBM 共封、多 die GPU。
- **3D 封装 / 3D IC**：多颗 die **垂直堆叠**，用 **TSV（Through-Silicon Via，硅通孔）** 穿过硅片上下互连，大幅缩短线长、提升带宽。
- **混合键合（hybrid bonding）**：把铜与绝缘层直接对贴键合，互连间距缩到微米级，是 3D 堆叠的极致方向。

两个关键产物：

- **HBM（High Bandwidth Memory，高带宽内存）**：DRAM 多片堆叠 + 中介层 + 超宽（1024 位级）并行总线，专为 AI/GPU 提供海量带宽，功耗远低于传统 DDR。
- **Chiplet（芯粒）与 UCIe**：把大 SoC 拆成若干小芯粒（CPU die、IO die、加速器 die），用标准接口互连。**UCIe（Universal Chiplet Interconnect Express）** 是 2022 年发布的 die-to-die 互连开放标准，让不同厂商的芯粒可以"拼装"成一颗芯片——这被称为"摩尔定律 2.0"。

## 5. 制造成本结构 / The Economics of Fabrication

芯片制造的账，主要由两部分构成：

1. **掩膜 NRE（Non-Recurring Engineering）**：一套版图需要一组掩膜。先进节点（如 5 nm）一套掩膜成本可达 **数千万美元**，且是**一次性**投入——改一版设计就要重做对应层掩膜。对大批量芯片，NRE 被摊薄；对小批量，NRE 是天文数字。
2. **每晶圆成本（cost per wafer）**：晶圆加工、材料、设备折旧、洁净室运维。先进节点单晶圆成本可达 **上万美元**。结合良率与 die 数，得到**每颗好芯片成本**：

```
cost_per_good_die = cost_per_wafer / (dies_per_wafer × yield)
```

**工艺选择的经济账**：先进节点性能/密度/能效好，但 NRE 与每晶圆成本暴涨；成熟节点（130/65 nm）便宜、良率高、NRE 低。于是出现分化：

- **数字核心**（CPU/GPU/AI）追先进节点（贵，但性能收益巨大）；
- **模拟/混合信号、电源管理、MCU、车规** 留在成熟节点（够用、可靠、便宜）；
- 用 **Chiplet 拆解**：只有必须的部分用先进节点，其余用成熟节点，混合封装。

这也是为什么"工艺选择"是一个**经济决策**，而不只是技术决策。

## 6. 制造对设计的影响 / How Fabrication Feeds Back into Design

制造的不确定性必须**在设计阶段就预留余量**，这正是物理设计（9.2 章）签核的源头。

- **工艺角 PVT**：**P**（process，工艺偏差，慢/快）、**V**（voltage，电压）、**T**（temperature，温度）。STA 在多个"工艺角（corner）"下分别检查——最坏情况通常是 SS（慢 NMOS + 慢 PMOS）、低电压、高温（对建立）；快角（FF、高电压、低温）则检查保持。设计必须在**所有 corner** 都满足时序。
- **DFM（Design for Manufacturability）规则**：为了"造得出来、造得良率高"，版图必须遵守额外约束——最小面积、天线规则（antenna rules，防等离子刻蚀损伤）、冗余通孔、金属密度（dummy fill，保证 CMP 均匀）。这些规则由 DRC 检查落地。
- **设计余量（margin）**：由于 OCV（片上变异）、老化、电压噪声，签核会加**时钟不确定性（clock uncertainty）** 等余量。余量越大越稳健，但越难收敛、性能越低——本质是"性能与鲁棒性"的权衡。

一句话总结设计链：**制造能力决定了设计规则，设计规则决定了物理设计的约束，约束决定了你能跑多快、良率多高**。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 晶圆 | Wafer | 制造芯片的圆形硅片 |
| 光刻 | Lithography | 用光把版图转移到晶圆 |
| 刻蚀 | Etching | 把图形转移到薄膜材料 |
| 化学机械抛光 | CMP | 磨平晶圆表面以利多层堆叠 |
| 良率 | Yield | 好芯片占晶圆总芯片的比例 |
| FinFET / GAA | FinFET / Gate-All-Around | 先进晶体管结构 |
| 硅通孔 | Through-Silicon Via (TSV) | 垂直穿透硅片的互连 |
| 芯粒 | Chiplet | 以多颗小芯片异构集成 |
| 高带宽内存 | High Bandwidth Memory (HBM) | 堆叠 DRAM 的超宽总线内存 |
| 工艺角 | Process corner (PVT) | 工艺/电压/温度的偏差组合 |

## 实例 / Examples

### 例 1：工艺节点与成本对比

下表为量级示意（不同来源年份与厂商口径略有差异，仅用于建立直觉）：

| 工艺节点 | 典型应用 | 一套掩膜 NRE（量级） | 每晶圆成本（量级） | 关键特征 |
| --- | --- | --- | --- | --- |
| 130 nm | MCU、模拟、电源 | 数十万美元 | 数百美元 | 开源 PDK 可用，成本低 |
| 65/40 nm | 车规 MCU、模拟 | 数百万美元 | 约 1~2 千美元 | 成熟、良率高 |
| 7/5 nm | CPU/GPU/AI | 数千万美元 | 约 1 万~1.5 万美元 | EUV、FinFET、NRE 极高 |
| 3 nm | 顶级 SoC/AI | 上亿美元（量级） | 2 万美元以上 | GAA、极端成本 |

### 例 2：工艺角与设计余量的数值示例

设某寄存器间组合路径在典型角（TT，25 ℃，0.9 V）的延迟为 **2.0 ns**。由于工艺/电压/温度偏差，不同 corner 下延迟变化如下（示意）：

```
SS（慢，0.81 V，125 ℃）: 2.60 ns   <- 建立时间的最坏角
TT（典型，0.90 V， 25 ℃）: 2.00 ns
FF（快，0.99 V，-40 ℃）: 1.45 ns   <- 保持时间的最坏角
```

若时钟周期为 3.0 ns、触发器建立时间 0.1 ns、时钟偏斜 + 不确定性合计 0.2 ns，则**最坏建立预算**为：

```
可用时间 = T_clk - tsu - uncertainty = 3.0 - 0.1 - 0.2 = 2.7 ns
```

最坏角数据到达需 2.6 ns < 2.7 ns，slack = +0.1 ns，勉强通过。**启示**：在典型角看着"跑得很轻松"（2.0 ns）的路径，放到最坏角就可能逼近极限——这正是签核必须覆盖 PVT 全 corner 的原因。若设计者想留更大余量，要么提高周期（降频），要么优化该路径（见 9.2 章收敛迭代）。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：*A 30 Year Retrospective on Dennard's MOSFET Scaling Paper*
- 作者 / Authors：Mark T. Bohr（Intel）
- 发表 / Venue & Year：*IEEE Solid-State Circuits Society Newsletter*, 2009

### 背景 / Background
1974 年 Dennard 等人提出：把 MOS 晶体管的沟道长度、宽度、氧化层厚度、电压**按同一比例缩小**，可以在更小面积上获得更高速度、更低功耗——这就是 **Dennard 缩放**，与摩尔定律共同指导了此后三十年的微缩。2009 年，Intel 资深院士 Bohr 回顾这三十年，追问"缩放为何能持续、又为何开始失效"。

### 核心方法 / Key Ideas
Bohr 梳理了缩放的工程内涵：几何缩小带来性能提升与功耗下降的"免费午餐"，但要靠光刻、氧化层减薄、浅结、应变硅（strained silicon）、高 k 金属栅（high-k/metal gate）等一系列材料与工艺创新才兑现。文章同时指出 Dennard 缩放的边界：电压降到接近阈值电压后无法继续下降，漏电（leakage）随氧化层减薄与短沟道效应而指数上升，于是"等比例缩小"从某一点开始不再带来净收益。

### 结论 / Conclusions
Dennard 缩放是半导体黄金三十年的理论支柱，但它不是一个"永远有效"的定律，而是一个"有前提的近似"。2005 年前后该前提失效，行业转向结构创新（多核、功耗管理、FinFET 等），把"微缩的红利"从单一维度转变成多维度（并行、异构、3D）。

### 对学习的启示 / Takeaways
一是区分**经验规律（摩尔定律）** 与**物理机制（Dennard 缩放）**：前者是观察，后者是可解释的机制；二是任何工程"定律"都有适用边界，识别边界比背诵结论更重要；三是理解"缩放失效"才能理解当下为何兴起 Chiplet、HBM 与专用架构——它们在"微缩变难"的时代接过性能增长的接力棒。（本文呼应附录 Moore 1965 与 Dennard 1974 两篇源头论文，建议先读后两篇再回看本文。）

## 练习 / Exercises

1. （基础）按顺序写出芯片制造的核心步骤（光刻、刻蚀、离子注入、沉积、CMP、金属化），并各用一句话说明作用。
2. （基础）用泊松模型 `Y = e^(-D·A)`：设 D = 0.5 个/cm²，分别计算芯片面积 1 cm² 与 2 cm² 的良率，说明"面积增大"对成本的双重影响（die 数变少 + 良率变低）。
3. （进阶）解释为什么约 22 nm 后平面晶体管要让位于 FinFET，约 3 nm 后又向 GAA 演进；两者分别解决了什么问题？
4. （思考）某公司要做一颗"含 4 个高性能核心 + 大缓存 + IO"的芯片，试从 NRE、良率、工艺选择三个角度，论证"用 Chiplet 拆成多颗小芯片 + 2.5D 封装"相比"单颗大 die 用先进节点"的优缺点。

## 参考资料 / References

1. *A 30 Year Retrospective on Dennard's MOSFET Scaling Paper* — Mark T. Bohr, *IEEE SSCS Newsletter*, 2009.
2. *Cramming More Components onto Integrated Circuits* — Gordon E. Moore, *Electronics*, 1965.
3. *Design of Ion-Implanted MOSFET's with Very Small Physical Dimensions* — R. H. Dennard et al., *IEEE JSSC*, 1974.
4. *CMOS VLSI Design: A Circuits and Systems Perspective* — N. H. E. Weste & D. M. Harris, Pearson.（教材）
5. UCIe Specification — https://www.uciexpress.org/ （芯粒互连标准）
