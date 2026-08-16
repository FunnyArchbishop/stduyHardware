---
module: "05"
module_title: "HDL 与数字系统工程"
module_title_en: "HDL & Digital Systems Engineering"
chapter: "5.2"
title: "可综合编码风格"
title_en: "Synthesizable Coding Style"
tags: [可综合, 编码风格, FSM编码, lint]
level: 基础
weight: 20
---

# 5.2 可综合编码风格 / Synthesizable Coding Style

> 一句话中文导语：从综合器的视角审视代码，用"可综合、无锁存器、复位清晰、FSM 三段式"四条纪律写出能流片的好代码。
> One-sentence English lead: Look at your code through the synthesizer's eyes and follow four disciplines — synthesizable constructs, no accidental latches, clean resets, and three-process FSMs.

## Abstract

This chapter teaches the difference between code that merely simulates and code that synthesizes into clean hardware. It explains which constructs the synthesizer can map to gates, how to model combinational logic without accidentally inferring latches, and how to write clocked logic with proper synchronous or asynchronous resets. We present the three-process FSM template and discuss priority-versus-case tradeoffs, parameterization, and generate loops. A checklist of common lint errors — width truncation, floating ports, combinational loops, and uninitialized registers — closes the chapter.

## 1. 综合器视角：哪些能综合 / The Synthesizer's View

**综合**（synthesis）把 RTL 代码转成门级网表。综合器只能识别"能被映射成门与触发器"的模板，因此 Verilog 中大量仿真特性**不可综合**。最要紧的两条：

- `initial` 块：只在仿真开始时执行一次，真实电路没有"开机跑一遍"的概念，只能用于**测试平台**（testbench）。
- `#delay` 延迟（如 `#5`）：描述的是"过 5 个时间单位再赋值"，硅片上没有这种精确延迟单元，**不可综合**（仅能用于仿真激励或仿真模型）。

可综合的"白名单"大致是：`assign`、`always`（含组合与时序两种）、`case`/`if-else`、`for`（仅用于生成循环或可展开的循环）、参数与 `generate`。写作时的口诀是：**凡是带 `#`、带 `initial`、带系统任务 `$...` 的，都默认只属于仿真世界**。

## 2. 组合逻辑建模规范 / Combinational Modeling Rules

组合逻辑的输出只由当前输入决定，因此它的过程块必须对**所有可能输入**都给出输出，否则综合器就不得不"记住"上一拍的输出——于是推断出**锁存器**（latch，电平敏感存储单元）。

**规范写法**：用 `always @(*)` 敏感表，并对每个输出先给默认值、`case` 写全 `default` 分支：

```verilog
// 正确：always @(*) + default，纯组合，无锁存器
always @(*) begin
    y = 1'b0;              // 默认值
    case (sel)
        2'b00: y = d[0];
        2'b01: y = d[1];
        default: y = d[2]; // 覆盖其余情况
    endcase
end
```

**产生锁存器的反例与修复**：

```verilog
// 反例：if 没有 else。sel==0 时 y 没被赋值 → 推断出锁存器
always @(*) begin
    if (sel)
        y = a;
end
```

```verilog
// 修复一：补 else
always @(*) begin
    if (sel) y = a;
    else     y = 1'b0;
end

// 修复二：先给默认值（更推荐，写大块逻辑时不易漏）
always @(*) begin
    y = 1'b0;
    if (sel) y = a;
end
```

判断是否"无意锁存器"的简单方法：**每个输出变量，在 `always @(*)` 的每一条执行路径上都被赋值**。漏了任何一条路径，就会锁存。锁存器本身并非洪水猛兽（有时刻意使用），但**无意推断出的锁存器**通常是 bug 来源，因为它对毛刺敏感、时序分析困难。

## 3. 时序逻辑建模规范 / Sequential Modeling Rules

时序逻辑的模板高度固定：敏感表只写**一个时钟沿**，必要时加一个**复位沿**；过程体内先处理复位。同步复位与异步复位是两种标准写法：

```verilog
// 同步复位：复位只在时钟沿生效
always @(posedge clk) begin
    if (!rst_n) q <= 1'b0;
    else        q <= d;
end

// 异步复位：复位沿立即生效，不等待时钟
always @(posedge clk or negedge rst_n) begin
    if (!rst_n) q <= 1'b0;
    else        q <= d;
end
```

二者的取舍：

- **异步复位**：上电或故障时**无需时钟**即可把芯片拉回已知态，是很多 ASIC/FPGA 的默认选择；但复位释放（deassertion）若恰好落在时钟沿附近，会带来**亚稳态**（metastability）风险，需要"同步复位释放"电路收尾。
- **同步复位**：复位与时钟同步采样，无亚稳态问题、时序分析简单；但前提是时钟必须先正常翻转，且会多占一点组合逻辑资源。

两条铁律：**（1）时序块里一律用非阻塞赋值 `<=`；（2）绝不在敏感表里混入除"一个时钟沿 + 一个异步复位/清零沿"之外的其他信号**——写 `@(posedge clk or posedge data)` 之类的敏感表是灾难性的坏风格。

## 4. FSM 编码：一段式 / 两段式 / 三段式 / FSM Coding Styles

**有限状态机**（Finite State Machine, FSM）是控制逻辑的骨架，通常用 `parameter`（或 5.3 的 `enum`）给状态命名。按"分几段写"分为三种风格：

| 风格 | 结构 | 特点 |
| --- | --- | --- |
| 一段式 | 状态寄存器、次态、输出全写在一个 `always` 里 | 简洁，但状态与输出纠缠，难维护 |
| 两段式 | 状态寄存器（时序）+ 次态与输出（组合） | 清晰一些，输出与次态仍混在一起 |
| 三段式 | 状态寄存器 + 次态逻辑 + 输出逻辑，三段独立 | 最清晰、最易扩展、最适合大型设计（**推荐**） |

三段式把"记忆"（触发器）、"往哪走"（组合次态）、"输出什么"（组合输出）彻底分离，各段职责单一，团队协作与调试都最省心，代价只是代码稍长。

## 5. 优先级与 case 的权衡 / Priority vs Case

`if-else if-else` 链会被综合成**优先级结构**（priority encoder），越靠前的条件路径越长、延迟越大；`case` 语句则倾向综合成**并行结构**（多路选择器），各分支延迟更均衡。因此：

- 条件之间有先后依赖、需要"先到先得"的语义时，用 `if-else` 链明确表达优先级；
- 条件互斥、地位平等时，用 `case` 表达并行选择，时序更好。

`case` 的坑在于：`casez`/`casex` 允许 `z`/`x` 参与匹配（常用于匹配"无关位"），但 `casex` 把 `x` 当通配符，一旦激励里出现真正的 `x` 会误匹配，工程上普遍**只用 `case` 与 `casez`，回避 `casex`**。此外，不要依赖 `// synopsys full_case parallel_case` 这类综合指令去"纠正"设计——它们会制造仿真与综合不一致，正确做法是把 `case` 写全、写 `default`。

## 6. 参数化与 generate / Parameterization & Generate

参数化让一个模块适配多位宽、多实例。`generate` 更进一步，在**编译期**（不是运行时）把一段硬件"批量复制"，最常用的两种是 for-generate 与 if-generate：

```verilog
// 用 generate 例化 8 个 D 触发器，构成 8 位寄存器阵列
genvar i;
generate
    for (i = 0; i < 8; i = i + 1) begin : gen_ff
        dff_en u_ff (.clk(clk), .rst_n(rst_n), .en(en), .d(d[i]), .q(q[i]));
    end
endgenerate
```

`genvar` 只存在于综合期，`for-generate` 的循环次数必须是**常量**（参数或常数）。`if-generate` 则可以根据参数选择例化不同的模块，常用于"参数不同、结构不同"的可配置设计。注意：`generate` 展开的是"复制电路"，而不是"重复执行"——这是与软件 `for` 循环最本质的区别。

## 7. 常见 lint 清单 / Common Lint Checklist

工业界用 lint 工具（如 SpyGlass、Verilator 的 lint 模式）在综合前扫描代码，以下是高频问题：

1. **位宽截断**（width truncation）：把宽信号赋给窄信号，高位被静默丢掉，应显式截取或加 `$clog2` 计算位宽。
2. **悬空端口**（floating port）：模块端口未连接或 `output` 无驱动，导致输入悬空为 `z`、输出为 `x`。
3. **组合环**（combinational loop）：组合逻辑输出又反馈回自身输入，产生振荡或 `x`，时序分析也会失效。
4. **未初始化寄存器**：复位逻辑漏掉某个触发器，使其上电后处于 `x`。
5. **无意锁存器**：见第 2 节，`if` 缺 `else`、`case` 缺 `default` 的典型后果。
6. **阻塞/非阻塞混用**：同一 `always` 块混用 `=` 与 `<=`，仿真与综合可能不一致（见 5.1 第 7 节与本章论文）。
7. **敏感表不完整**：组合块漏写 `@(*)` 而手写敏感列表，漏掉信号导致仿真与综合结果分歧。

一条实用的验收标准：**综合工具给出的警告条数应趋近于零**——每一条 latch 警告、宽度警告都要逐条查明原因，而不是"能跑就行"。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 综合 | Synthesis | 把 RTL 转成门级网表 |
| 组合逻辑 | Combinational logic | 输出仅由当前输入决定 |
| 时序逻辑 | Sequential logic | 输出取决于输入与历史状态 |
| 锁存器 | Latch | 电平敏感的一位存储单元 |
| 触发器 | Flip-flop | 边沿触发的一位存储单元 |
| 有限状态机 | Finite State Machine (FSM) | 状态 + 转移规则的抽象模型 |
| 亚稳态 | Metastability | 触发器输出长期停留在非法电平的现象 |
| 阻塞赋值 | Blocking assignment (`=`) | 顺序执行，用于组合逻辑建模 |
| 非阻塞赋值 | Nonblocking assignment (`<=`) | 并行更新，用于时序逻辑建模 |
| 建立/保持违例 | Setup/hold violation | 时序不满足导致的采样错误 |

## 实例 / Examples

### 三段式 FSM 完整模板：检测序列 "101"（可重叠，Moore 型）

```verilog
// examples/05-hdl-fpga/style/seq_detector.v
module seq_detector (
    input  wire clk, rst_n, din,
    output reg  detect
);
    // 状态编码（用 parameter 命名，避免"魔法数字"）
    localparam S_IDLE   = 3'b000;   // 未匹配
    localparam S_GOT1   = 3'b001;   // 已收到 1
    localparam S_GOT10  = 3'b010;   // 已收到 10
    localparam S_GOT101 = 3'b011;   // 已匹配 101

    reg [2:0] state, next_state;

    // 第一段：状态寄存器（时序，非阻塞赋值）
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n)      state <= S_IDLE;
        else             state <= next_state;
    end

    // 第二段：次态逻辑（组合，默认保持 + 完整 case）
    always @(*) begin
        next_state = state;            // 默认保持，防锁存器
        case (state)
            S_IDLE  : next_state = din ? S_GOT1   : S_IDLE;
            S_GOT1  : next_state = din ? S_GOT1   : S_GOT10;
            S_GOT10 : next_state = din ? S_GOT101 : S_IDLE;
            S_GOT101: next_state = din ? S_GOT1   : S_GOT10;  // 支持重叠匹配
            default : next_state = S_IDLE;
        endcase
    end

    // 第三段：输出逻辑（组合，Moore 型只依赖状态）
    always @(*) begin
        detect = (state == S_GOT101);
    end
endmodule
```

优点：三段职责单一，改输出不影响次态，加状态只动第二段；缺点：比一段式长，需要三个 `always` 块与 `next_state` 中间信号。

### 坏风格产生锁存器的反例与修复对照

```verilog
// 反例：if 无 else，且 case 无 default —— 两处都会推断出锁存器
module bad_style (input wire sel, a, b, input wire [1:0] op, output reg y);
    always @(*) begin
        if (sel) y = a;         // 缺 else → 锁存
    end
    always @(*) begin
        case (op)
            2'b00: y = a;
            2'b01: y = b;       // 缺 2'b10/2'b11 与 default → 锁存
        endcase
    end
endmodule
```

```verilog
// 修复：每个输出先给默认值，case 补 default
module good_style (input wire sel, a, b, input wire [1:0] op, output reg y);
    always @(*) begin
        y = 1'b0;               // 默认值，保证任何路径都有输出
        if (sel) y = a;
        case (op)
            2'b00: y = a;
            2'b01: y = b;
            default: y = 1'b0;  // 覆盖其余情况
        endcase
    end
endmodule
```

在综合工具（如 Yosys/Quartus/Vivado）里综合 `bad_style`，会在报告中看到 `latch inferred` 警告；综合 `good_style` 则不会。

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Nonblocking Assignments in Verilog Synthesis, Coding Styles That Kill!
- 作者 / Authors：Clifford E. Cummings
- 发表 / Venue & Year：SNUG（Synopsys Users Group）, 2000

### 背景 / Background
Verilog 同时提供阻塞 `=` 与非阻塞 `<=` 两种过程赋值，二者在仿真语义上极其微妙。2000 年前后，大量工程师在时钟块里误用 `=`、或在组合块里误用 `<=`，导致**仿真结果与综合后的实际电路不一致**，以及多仿真器之间的**竞争冒险**（race condition）。Cummings 这篇工程文章正是要系统回答"到底该怎么用"，并给出可操作纪律。

### 核心方法 / Key Ideas
文章的核心是四条准则：（1）**时序逻辑**（边沿敏感的 `always`）一律用非阻塞 `<=`；（2）**组合逻辑**一律用阻塞 `=`；（3）**同一个 `always` 块内绝不混用**两种赋值；（4）用非阻塞 `<=` 描述同一时钟沿上的多级寄存器时，能正确建模"逐级移位"的流水线。文章用大量可复现的小例子演示了混用与误用如何造成采样旧值、丢失移位、产生竞争等具体故障。

### 结论 / Conclusions
遵循上述准则，可以**消除仿真与综合之间的不一致、消除仿真器间的竞争冒险**，让写出的时序逻辑行为可预测、可移植。文章强调：非阻塞赋值的"右侧立即取值、左侧统一更新"语义，恰好精确对应"多个触发器在同一时钟沿同时采样"的硬件行为。

### 对学习的启示 / Takeaways
第一，把 5.1 节的"组合用 `=`、时序用 `<=`、不混用"三条经验，从"风格"上升到"正确性纪律"——它是可移植、无竞争 RTL 的底线。第二，理解了 `<=` 的"两阶段更新"（先取右值、后统一写入），就理解了流水线、移位寄存器为何必须用非阻塞。第三，养成"每个输出每条路径都赋值、case 写 default"的习惯，正是本文精神在组合逻辑侧的镜像。

## 练习 / Exercises

1. （基础）下面的代码综合后会产生什么？为什么？请修复它：`always @(*) begin if (en) y = d; end`。若把 `en` 换成 `sel[1:0]` 并用 `case` 只写两个分支，结果又如何？
2. （进阶）把本章三段式 FSM 改写为"两段式"（状态寄存器一段、次态+输出一段）与"一段式"，对比三种写法在可读性与扩展性上的差别。用 `iverilog` 写一个激励，验证检测 "101101" 输入序列时 `detect` 恰好两次为高。
3. （进阶）写一个**同步复位**与一个**异步复位**版本的 4 位计数器并仿真，说明二者在"复位信号拉低后、时钟边沿到来前"这段时间里输出行为的差异，以及异步复位为何需要同步释放。
4. （思考）`casex` 把 `x` 当通配符看似方便，但为什么在真实验证中危险？结合 5.1 节的四值逻辑，讨论"仿真值 `x` 的双重身份"（既是未知、又被 `casex` 当无关项）会带来什么隐患。

## 参考资料 / References

1. Cummings, C. E. "Nonblocking Assignments in Verilog Synthesis, Coding Styles That Kill!" *SNUG*, 2000. （论文精读原文）
2. Palnitkar, S. *Verilog HDL: A Guide to Digital Design and Synthesis, 2nd ed.* Prentice Hall. （教材，可综合子集与建模风格）
3. Harris, D. M., & Harris, S. L. *Digital Design and Computer Architecture*. Morgan Kaufmann. （教材，FSM 与 HDL 章节）
4. Verilator 文档（lint 模式）：https://verilator.org （开源仿真与 lint 工具）
