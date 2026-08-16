---
module: "08"
module_title: "片上系统设计"
module_title_en: "SoC Design"
chapter: "8.2"
title: "外设与接口"
title_en: "Peripherals & Interfaces"
tags: [UART, SPI, I2C, GPIO, 定时器, 中断控制器]
level: 进阶
weight: 20
---

# 8.2 外设与接口 / Peripherals & Interfaces

> 一句话中文导语：本章把 SoC 从"只会算"变成"能说话、能看世界"——逐个拆解 GPIO、UART、SPI、I2C、定时器与中断控制器，并总结寄存器接口的设计套路。
> One-sentence English lead: This chapter turns a SoC from "only computes" into "it talks and senses" — dissecting GPIO, UART, SPI, I2C, timers, and the interrupt controller, and distilling the register-interface design patterns they share.

## Abstract

This chapter covers the peripherals that connect a SoC to the outside world. We start with GPIO, the simplest register-mapped peripheral, then study UART framing, baud-rate generation, and transmit/receive state machines with a receive FIFO. We contrast SPI's clocked shift-register transfer and its four CPOL/CPHA modes with I2C's open-drain, pull-up, start/stop, and arbitration semantics. Timers and PWM add the time dimension, and the interrupt controller ties peripherals back to the CPU, completing the control loop. The chapter ends with a systematic summary of control/status/data register design patterns, including write-1-to-clear.

## 1. GPIO / General-Purpose Input/Output

**GPIO（General-Purpose Input/Output）** 是 SoC 上最普通、也最能说明"寄存器即外设"思想的外设。一个 GPIO 引脚由几组寄存器控制：

| 寄存器 | 方向 | 作用 |
| --- | --- | --- |
| 方向寄存器 DIR | 读/写 | 每 bit 决定对应引脚是输入（0）还是输出（1） |
| 数据寄存器 DATA | 读/写 | 输出时写引脚电平；读时采样引脚电平 |
| 中断使能寄存器 IE | 读/写 | 允许某引脚产生中断 |
| 中断挂起寄存器 IP | 读/写（W1C） | 记录中断来源，写 1 清除 |

GPIO 的要点不在逻辑多复杂，而在它示范了**内存映射 I/O（memory-mapped I/O, MMIO）** 的统一范式：软件看到的"引脚"就是地址空间里的几个寄存器，读一个地址、写一个地址，就能采样或驱动物理引脚。第 8.4 章会看到 C 语言如何用 volatile 指针操作这些寄存器。

## 2. UART / Universal Asynchronous Receiver-Transmitter

**UART（通用异步收发器）** 是嵌入式调试最常用的串行接口。它"异步"，因为收、发双方没有共享时钟，而是**事先约定相同的波特率（baud rate）**，靠每个 bit 的时长来同步。

**帧格式（frame format）**：空闲时线路为高电平（逻辑 1）。一帧由一个**起始位（start bit，逻辑 0）**、`5~9` 位数据（**LSB 先发**）、可选奇偶校验位、一个或多个**停止位（stop bit，逻辑 1）** 组成。最常见的配置是 **8N1**（8 位数据、无校验、1 位停止）：

```text
空闲(高) |S| b0 b1 b2 b3 b4 b5 b6 b7 |停止(高)|   S=起始位0，b0 为最低位，数据 LSB 先发
```

**波特率发生器（baud-rate generator）** 用一个计数器把系统时钟分频到波特率。若系统时钟 `f_clk`、波特率 `BAUD`，则每个 bit 持续 `f_clk / BAUD` 个时钟周期。例如 50 MHz、115200 波特，`50000000 / 115200 ≈ 434` 周期/bit。

- **发送状态机**：`IDLE → START → DATA（8 位）→ STOP → IDLE`，依次移出起始位、8 位数据、停止位。
- **接收状态机**：无时钟，接收端用**过采样（oversampling）**——通常以 16 倍波特率采样线路。检测到下降沿后，等 8 个采样节拍到起始位中点，之后每隔 16 个节拍采样一次数据位，取"位中点"而非边沿以避开毛刺。
- **接收 FIFO**：CPU 未必能及时读走每个字节，接收端用小 **FIFO（first-in first-out）** 缓冲若干字节，避免丢字。

## 3. SPI / Serial Peripheral Interface

**SPI（Serial Peripheral Interface）** 是有时钟的同步串行总线，典型一主多从、**全双工**、4 线制：**SCLK**（主机时钟）、**MOSI**（主机发从机收）、**MISO**（从机发主机收）、**CS/SS**（片选，低有效，每从机一条独立 CS）。

SPI 的核心是**移位寄存器（shift register）**：主机与从机各持一个移位寄存器，在 SCLK 驱动下"环形"交换数据——每发一位同时收一位，8 个时钟后双方各完成一个字节。这是第 2 章移位寄存器知识点的直接应用。

**四种时钟模式（CPOL/CPHA）**：`CPOL` 决定空闲时 SCLK 电平（0 低 / 1 高），`CPHA` 决定采样沿（0 第一个沿 / 1 第二个沿）：

| 模式 | CPOL | CPHA | 空闲电平 | 采样沿 |
| --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 低 | 上升沿 |
| 1 | 0 | 1 | 低 | 下降沿 |
| 2 | 1 | 0 | 高 | 下降沿 |
| 3 | 1 | 1 | 高 | 上升沿 |

主从双方必须使用**相同模式**，否则数据会在错误的沿被采样而错位。工程中最常用模式 0（CPOL=0、CPHA=0）。

## 4. I2C / Inter-Integrated Circuit

**I2C（I²C, Inter-Integrated Circuit）** 是只用两根线的同步串行总线：**SDA**（数据）与 **SCL**（时钟），可挂多个主机与从机，地址 7 位（可扩展 10 位）。

- **开漏与上拉（open-drain & pull-up）**：SDA/SCL 都由**开漏**驱动，线路经上拉电阻拉到高电平。任何设备只能"拉低"，不能主动"推高"，因此两根线是**线与（wired-AND）** 逻辑——只要有一个设备拉低，线上就是低电平。这是"电平"约定，也是多主机**仲裁（arbitration）** 的物理基础。
- **起始与停止（START/STOP）**：I2C 规定 **SDA 只能在 SCL 为低时变化**；唯一例外是 **START（SCL 高时 SDA 下降沿）** 与 **STOP（SCL 高时 SDA 上升沿）**，用于界定一次传输的始末。
- **地址与应答（address & ACK）**：主机先发 START，再发 7 位从机地址 + 1 位 R/W（0 写 1 读），第 9 个时钟是被寻址从机回送的 **ACK**（把 SDA 拉低表示应答）。
- **仲裁**：多主机同时发 START 时，在 SCL 上逐位"线与"。某主机发 `1` 却读到 `0`，说明另有主机拉低，它**立即放弃**；谁先发出不同的"低位"谁输。地址从高位发，仲裁后低地址者胜出，数据不被破坏。

对比记忆：SPI 有显式片选、全双工、速度快、引脚多；I2C 用地址寻址、半双工、两线、速度慢，适合挂大量低速器件。

## 5. 定时器与 PWM / Timer & PWM

**定时器（timer）** 本质是"计数器 + 比较器"。一个通用定时器通常含：**预分频器（prescaler）**（先把系统时钟分频再驱动计数器）、**计数寄存器 CNT**（每节拍加/减 1）、**比较/自动重载寄存器 CMP**（`CNT == CMP` 时产生事件并可自动重载）。

**PWM（Pulse-Width Modulation，脉宽调制）** 是定时器的常见输出模式：计数器从 0 递增到周期值 `PERIOD` 后回绕，输出在 `CNT < DUTY` 时为高、否则为低，得到频率 `f = f_clk / (prescaler · PERIOD)`、占空比 `DUTY/PERIOD` 的方波：

```text
占空比 = DUTY / PERIOD
OUT: ██████████░░░░░░██████████████░░░░░░   高电平宽度由 DUTY 决定
```

PWM 平滑滤波后可作 DAC，直接驱动则用于调光、调速、蜂鸣器。

## 6. 中断控制器 / Interrupt Controller

外设需"主动通知"CPU（如 UART 收一帧、定时器到点），这就是**中断（Interrupt，异步事件打断 CPU 正常流程）**。多中断源经**中断控制器（interrupt controller）** 汇总、仲裁后交给 CPU：

| 寄存器 | 作用 |
| --- | --- |
| 使能寄存器 ENABLE | 每个中断源的开关 |
| 挂起寄存器 PENDING | 记录已发生未处理的中断（通常只读，或写 1 清除） |
| 优先级寄存器 PRIORITY | 决定多个同时挂起时谁先被服务 |
| 阈值/目标寄存器 | 决定响应门槛、路由到哪个核 |

CPU 侧的中断响应（保存现场 → 查询源 → 执行 ISR → 恢复现场）属于处理器机制，详见**模块 03-5**。硬件侧职责：外设只管**拉高请求并保持**，软件在 ISR 里**写 1 清除**挂起位后请求才撤销；忘记清中断会被反复触发。

## 7. 寄存器接口设计模式总结 / Register Interface Patterns

外设寄存器可归纳为三类：**控制寄存器（control register）**（软件写，配置行为，如 DIR、IE、预分频值）、**状态寄存器（status register）**（硬件写、软件读，如 FIFO 满空、忙标志）、**数据寄存器（data register）**（软件与硬件交换数据，如 UART 收发字节）。

贯穿始终的技巧是**写 1 清零（write-1-to-clear, W1C）**：中断挂起这类"事件"位，软件**写 1** 清除（而非写 0）。因为读—改—写寄存器时，只需把要清的位写 1、其它位写 0，天然支持多位同时清、也避免误清新到的事件。与之相对的是"写 0 清零"与"读清零（RC）"。认清每个位属于哪种类型，是写好驱动的第一课。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| GPIO | General-Purpose Input/Output | 可配置方向的通用数字引脚 |
| UART | Universal Asynchronous Receiver-Transmitter | 无共享时钟的串行异步收发器 |
| 波特率 | Baud rate | 每秒传输的符号（位）数 |
| SPI | Serial Peripheral Interface | 带时钟的全双工同步串行总线 |
| I2C | Inter-Integrated Circuit | 两线、开漏、多主多从的串行总线 |
| 开漏 | Open-drain | 只能拉低、需上拉的输出结构 |
| 中断 | Interrupt | 异步事件打断 CPU 正常流程 |
| PWM | Pulse-Width Modulation | 用占空比编码模拟量的方波调制 |
| 写 1 清零 | Write-1-to-clear (W1C) | 对某位写 1 清除该事件标志 |

## 实例 / Examples

### 例 1：完整 UART 收发器（含波特率发生器与 RX FIFO）

一个 8N1 收发器：发送用波特率发生器产生位定时，接收用 16 倍过采样在"位中点"采样，接收帧写入 16 深 FIFO 供软件读取：

```verilog
// examples/08-soc/peripherals/uart.v  （8N1，50MHz / 115200）
module uart #(
    parameter CLK_FREQ = 50_000_000, parameter BAUD = 115200
)(
    input  wire       clk, rst_n,
    input  wire       tx_start,                  // 脉冲：锁存 tx_data 并开始发送
    input  wire [7:0] tx_data,
    output reg        tx_busy, output reg tx,    // 串行输出
    input  wire       rx,                        // 串行输入
    output wire       rx_valid, output wire [7:0] rx_data, // 收到一帧（脉冲+数据）
    input  wire       fifo_rd,                   // 读 RX FIFO
    output wire       fifo_empty, output wire [7:0] fifo_dout
);
    localparam BAUD_TICK = CLK_FREQ / BAUD;       // 每位 434 个时钟
    localparam RX_TICK   = CLK_FREQ / (16*BAUD);  // 16x 过采样节拍

    // ---------- 发送器 ----------
    localparam [1:0] T_IDLE=0, T_START=1, T_DATA=2, T_STOP=3;
    reg [1:0]  tx_state; reg [15:0] tx_div; reg [2:0] tx_bit; reg [7:0] tx_shift;
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            tx_state <= T_IDLE; tx <= 1'b1; tx_busy <= 1'b0;
        end else case (tx_state)
            T_IDLE: begin
                tx <= 1'b1; tx_busy <= 1'b0;
                if (tx_start) begin tx_shift <= tx_data; tx_div <= 0; tx_busy <= 1'b1; tx_state <= T_START; end
            end
            T_START: begin
                tx <= 1'b0;                            // 起始位
                if (tx_div == BAUD_TICK-1) begin tx_div <= 0; tx_bit <= 0; tx_state <= T_DATA; end
                else tx_div <= tx_div + 1;
            end
            T_DATA: begin
                tx <= tx_shift[0];                     // LSB 先发
                if (tx_div == BAUD_TICK-1) begin
                    tx_div <= 0; tx_shift <= {1'b0, tx_shift[7:1]};
                    if (tx_bit == 3'd7) tx_state <= T_STOP; else tx_bit <= tx_bit + 1;
                end else tx_div <= tx_div + 1;
            end
            T_STOP: begin
                tx <= 1'b1;                            // 停止位
                if (tx_div == BAUD_TICK-1) begin tx_state <= T_IDLE; tx_busy <= 1'b0; end
                else tx_div <= tx_div + 1;
            end
        endcase
    end

    // ---------- 接收器（16x 过采样）----------
    localparam [1:0] R_IDLE=0, R_START=1, R_DATA=2, R_STOP=3;
    reg [1:0] rx_state; reg [15:0] rx_div; reg [3:0] rx_bit; reg [7:0] rx_shift;
    reg rx_s1, rx_s2; reg rx_valid_r; reg [7:0] rx_data_r;
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            rx_s1 <= 1'b1; rx_s2 <= 1'b1; rx_state <= R_IDLE; rx_valid_r <= 1'b0;
        end else begin
            rx_s1 <= rx; rx_s2 <= rx_s1;    // 两级同步
            rx_valid_r <= 1'b0;
            case (rx_state)
                R_IDLE:  if (rx_s2 == 1'b0) begin rx_div <= 0; rx_state <= R_START; end
                R_START: if (rx_div == 7) begin                  // 起始位中点
                             if (rx_s2 == 1'b0) begin rx_div <= 0; rx_bit <= 0; rx_state <= R_DATA; end
                             else rx_state <= R_IDLE;           // 误触发
                         end else rx_div <= rx_div + 1;
                R_DATA:  if (rx_div == 15) begin                 // 位中点采样
                             rx_shift <= {rx_s2, rx_shift[7:1]}; rx_div <= 0;
                             if (rx_bit == 4'd7) rx_state <= R_STOP; else rx_bit <= rx_bit + 1;
                         end else rx_div <= rx_div + 1;
                R_STOP:  if (rx_div == 15) begin
                             rx_data_r <= rx_shift; rx_valid_r <= 1'b1; rx_state <= R_IDLE;
                         end else rx_div <= rx_div + 1;
            endcase
        end
    end

    // ---------- RX FIFO（16 深同步 FIFO）----------
    reg [7:0] fifo_mem [0:15]; reg [4:0] fifo_wptr, fifo_rptr;   // 5 位指针
    wire fifo_wr    = rx_valid_r;
    wire fifo_full  = (fifo_wptr[4] != fifo_rptr[4]) && (fifo_wptr[3:0] == fifo_rptr[3:0]);
    assign fifo_empty = (fifo_wptr == fifo_rptr);
    assign fifo_dout  = fifo_mem[fifo_rptr[3:0]];
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin fifo_wptr <= 0; fifo_rptr <= 0; end
        else begin
            if (fifo_wr && !fifo_full)  fifo_mem[fifo_wptr[3:0]] <= rx_data_r;
            if (fifo_wr && !fifo_full)  fifo_wptr <= fifo_wptr + 1;
            if (fifo_rd && !fifo_empty) fifo_rptr <= fifo_rptr + 1;
        end
    end

    assign rx_valid = rx_valid_r;
    assign rx_data  = rx_data_r;
endmodule
```

### 例 2：UART 自环测试平台 / Loopback Testbench

把 `tx` 直接接到 `rx`，发送三个字节后从 FIFO 读回核对：

```verilog
// examples/08-soc/peripherals/tb_uart.v
`timescale 1ns/1ps
module tb_uart;
    reg clk = 0; reg rst_n = 0;
    reg tx_start = 0; reg [7:0] tx_data = 0;
    wire tx_busy, tx, rx_valid; wire [7:0] rx_data;
    reg fifo_rd = 0; wire fifo_empty; wire [7:0] fifo_dout;

    always #10 clk = ~clk;                       // 50 MHz（周期 20 ns）
    uart #(.CLK_FREQ(50_000_000), .BAUD(115200)) dut (
        .clk(clk), .rst_n(rst_n),
        .tx_start(tx_start), .tx_data(tx_data), .tx_busy(tx_busy), .tx(tx),
        .rx(tx),                                 // 自环
        .rx_valid(rx_valid), .rx_data(rx_data),
        .fifo_rd(fifo_rd), .fifo_empty(fifo_empty), .fifo_dout(fifo_dout)
    );

    task send_byte(input [7:0] d); begin
        wait (!tx_busy);
        @(posedge clk); tx_data <= d; tx_start <= 1'b1;
        @(posedge clk); tx_start <= 1'b0;
        wait (tx_busy); wait (!tx_busy);         // 等这一字节发完
    end endtask

    integer i;
    initial begin
        rst_n <= 0; repeat (4) @(posedge clk); rst_n <= 1; repeat (2) @(posedge clk);
        send_byte(8'hA5); send_byte(8'h5A); send_byte(8'hC3);
        for (i = 0; i < 3; i = i + 1) begin
            while (fifo_empty) @(posedge clk);
            $display("RX FIFO = %h", fifo_dout); // 先读队首再弹出
            fifo_rd <= 1'b1; @(posedge clk); fifo_rd <= 1'b0;
        end
        $finish;
    end
endmodule
```

运行方式：`iverilog -o sim.vvp tb_uart.v uart.v && vvp sim.vvp`（`BAUD_TICK=434` 带来约 0.006% 的波特率误差，教学可接受）。

### 例 3：SPI 主机骨架 / SPI Master Skeleton

模式 0（CPOL=0、CPHA=0）、8 位帧、MSB 先出的主机骨架：上升沿采样 MISO、下降沿驱动下一位 MOSI：

```verilog
// examples/08-soc/peripherals/spi_master.v
module spi_master #(parameter DATA_WIDTH = 8, parameter CLK_DIV = 4)(
    input  wire       clk, rst_n,
    input  wire       start,                     // 脉冲：锁存 tx_data 并启动
    input  wire [DATA_WIDTH-1:0] tx_data,
    output reg        busy, output reg [DATA_WIDTH-1:0] rx_data,
    output wire       sclk, output reg mosi, input wire miso, output reg cs_n
);
    localparam [1:0] S_IDLE = 0, S_BIT = 1;
    reg [1:0] state; reg [31:0] clk_cnt; reg sclk_r;
    reg [DATA_WIDTH-1:0] shift; reg [7:0] bit_idx;
    assign sclk = sclk_r;
    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            state <= S_IDLE; sclk_r <= 1'b0; cs_n <= 1'b1; busy <= 1'b0; mosi <= 1'b0;
        end else case (state)
            S_IDLE: begin
                cs_n <= 1'b1; busy <= 1'b0; sclk_r <= 1'b0;      // CPOL=0 空闲低
                if (start) begin
                    shift <= tx_data; mosi <= tx_data[DATA_WIDTH-1];  // MSB 先出
                    bit_idx <= 0; clk_cnt <= 0; cs_n <= 1'b0; busy <= 1'b1; state <= S_BIT;
                end
            end
            S_BIT: if (clk_cnt == CLK_DIV-1) begin
                clk_cnt <= 0; sclk_r <= ~sclk_r;
                if (sclk_r == 1'b1) begin                        // 下降沿：发下一位
                    mosi  <= shift[DATA_WIDTH-1];
                    shift <= {shift[DATA_WIDTH-2:0], 1'b0};
                    if (bit_idx == DATA_WIDTH-1) begin           // 最后一沿完成
                        rx_data <= shift; cs_n <= 1'b1; busy <= 1'b0; state <= S_IDLE;
                    end else bit_idx <= bit_idx + 1;
                end else                                         // 上升沿：采样 MISO
                    shift <= {shift[DATA_WIDTH-2:0], miso};
            end else clk_cnt <= clk_cnt + 1;
        endcase
    end
endmodule
```

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：Digital Design and Computer Architecture（第 9 章 I/O 与外设部分）
- 作者 / Authors：David Money Harris & Sarah L. Harris
- 发表 / Venue & Year：Morgan Kaufmann（ARM 版 2016 等版本）（**教材精读**，替代论文）

### 背景 / Background
Harris & Harris 是数字设计入门最广受好评的教材之一。它在讲完组合/时序逻辑与处理器数据通路之后，用一整章讨论"如何把 CPU 接到真实世界"：内存映射 I/O、UART、SPI、I2C、定时器与中断。本章正是以该章为蓝本组织外设知识，把协议原理落到 RTL 与寄存器层面。

### 核心方法 / Key Ideas
教材的方法论是"先约定寄存器接口，再实现硬件行为"：每个外设先给出一张寄存器表（地址、方向、位含义），再说明硬件如何依据这些寄存器改变行为（如 UART 如何按波特率发生器定时、如何用状态机收发帧）；同时强调**内存映射 I/O** 这一软件视角——外设即地址，读改写即控制。

### 结论 / Conclusions
形形色色的外设可以收敛到几条公共原则上：时钟同步（SPI/I2C 靠共享时钟，UART 靠约定波特率）、逐位串行化（移位寄存器）、事件通知（中断 + 状态位）、以及控制/状态/数据三类寄存器的划分。掌握这些原则后，面对任何新外设都能快速读懂其数据手册。

### 对学习的启示 / Takeaways
一是"先读寄存器表，再读时序图"是硬件工程师读数据手册的标准顺序；二是串行协议的差异本质在"同步方式 + 帧格式 + 仲裁"三点，抓住这三点就能举一反三；三是本章 UART/SPI 的状态机都是第 2 章 FSM 的工程实例，把抽象理论落到可综合代码，才算真正学会。

## 练习 / Exercises

1. （基础）8N1 格式、115200 波特下，发送一个字节（含起始与停止位）需要多少时间？若改用 921600 波特，一个字节的传输时间缩短为原来的几分之一？
2. （进阶）某从机是 SPI 模式 3（CPOL=1、CPHA=1），主机却配成模式 0。请画出双方在 SCLK 上的采样/驱动点，说明数据会怎样错位。
3. （进阶）I2C 多主机仲裁中，主机 A 发送地址 `0x55`、主机 B 发送地址 `0x53`。逐位写出两者在 SDA 线上的电平，指出 B 在哪一位发现冲突并退出发送。
4. （思考）为什么"中断挂起位"通常设计成写 1 清零（W1C）而不是写 0 清零？结合"软件读—改—写寄存器"与"新事件并发到达"两个场景说明 W1C 的优势。

## 参考资料 / References

1. Harris, D. M., & Harris, S. L. *Digital Design and Computer Architecture*. Morgan Kaufmann. （教材精读原文）
2. Hennessy, J. L., & Patterson, D. A. *Computer Organization and Design: The Hardware/Software Interface, RISC-V Edition*. Morgan Kaufmann. （I/O 与中断）
3. NXP *I²C-bus specification and user manual*；Motorola/Freescale *SPI Block Guide*. （协议规范）
4. 通用异步收发器与 FIFO 设计 — Cummings, C. E. "Simulation and Synthesis Techniques for Asynchronous FIFO Design." *SNUG*, 2002.
