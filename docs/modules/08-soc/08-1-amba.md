---
module: "08"
module_title: "片上系统设计"
module_title_en: "SoC Design"
chapter: "8.1"
title: "SoC 架构与 AMBA 总线"
title_en: "SoC Architecture & AMBA Buses"
tags: [SoC, AXI, AHB, APB, 总线]
level: 进阶
weight: 10
---

# 8.1 SoC 架构与 AMBA 总线 / SoC Architecture & AMBA Buses

> 一句话中文导语：本章把处理器、存储器与外设"接"在一起，讲清片上互连——从简单的 APB 到高性能的 AXI——如何成为 SoC 的骨架。
> One-sentence English lead: This chapter wires processors, memories, and peripherals together by explaining how the on-chip interconnect — from the simple APB to the high-performance AXI — forms the backbone of a SoC.

## Abstract

This chapter introduces the system-on-chip (SoC) and the interconnect that holds it together. We first define what a SoC is and contrast shared-bus and point-to-point interconnect topologies. We then tour the AMBA family — APB, AHB, and AXI — focusing on the AXI five-channel architecture, its VALID/READY handshake, burst transfers, outstanding transactions, and out-of-order responses via transaction IDs. Address decoding and bus arbitration are explained as the two mechanisms an interconnect uses to route traffic. A concrete SoC block diagram and a synthesizable AXI-Lite slave close the chapter.

## 1. SoC 是什么 / What Is a SoC

**片上系统（System-on-Chip, SoC）** 把处理器、存储器、外设控制器与互连结构集成在**单颗芯片**上。与"处理器 + 一堆分立芯片 + PCB 走线"相比，SoC 的关键变化不是"把元件摆得更近"，而是**让集成变成架构机会**：片内走线的寄生参数远小于 PCB，功耗更低、带宽更高，也让定制专用加速器成为可能。你在模块 03 学过的五级流水线 CPU、模块 05 用 Verilog 搭过的外设、模块 07 调过的一生一芯处理器，最终都要落入同一颗 SoC 里协同工作。

一颗典型 SoC 由四类部件构成：

| 部件 | 作用 | 例子 |
| --- | --- | --- |
| 处理器（processor） | 执行程序、发起访存 | RISC-V 核、ARM Cortex-M/A |
| 存储器（memory） | 存放指令与数据 | 片上 SRAM、DRAM 控制器 |
| 外设（peripheral） | 与外部世界交互 | UART、SPI、I2C、GPIO、定时器 |
| 互连（interconnect） | 把上述部件接起来 | AMBA 总线、NoC |

处理器是**主设备（master）**，主动发起读写；外设通常是**从设备（slave）**，被动响应。DMA 控制器则是"既是主也是从"的特殊设备（第 8.3 章）。互连的任务，就是让多个 master 安全、高效地访问多个 slave。

## 2. 总线 vs 点对点互连 / Bus vs Point-to-Point Interconnect

把 N 个部件两两直连需要 `N(N−1)/2` 条专用链路，即**点对点互连（point-to-point interconnect）**：带宽高、无争用，但连线数随规模平方级增长，物理上不可行。**共享总线（shared bus）** 用一条公共通道连接所有部件，同一时刻只允许一个 master 使用，因此需要**仲裁（arbitration）**：连线少、易于增加从设备，但多 master 争抢时吞吐下降、存在**争用（contention）**。

```text
点对点：面积/连线代价高，带宽高，无仲裁   —— 适合少量高频部件
共享总线：面积/连线代价低，带宽受限，需仲裁 —— 适合大量中低速部件
```

SoC 工程实践几乎总是**分层（hierarchical）**：处理器等高频 master 走高性能总线（如 AXI），低速外设挂在简单总线（如 APB）上，中间用**桥（bridge）** 连接，既控制面积又保证关键路径带宽。这正是 AMBA 家族"分级设计"的动机。

## 3. AMBA 家族 / The AMBA Family

**AMBA（Advanced Microcontroller Bus Architecture）** 是 ARM 制定的一组片上互连协议，是事实上的工业标准，按性能与复杂度分为三级：

| 协议 | 全称 | 定位 | 关键特征 |
| --- | --- | --- | --- |
| **APB** | Advanced Peripheral Bus | 简单低速外设 | 单沿、非流水、无突发，2~3 周期一笔 |
| **AHB** | Advanced High-performance Bus | 高带宽、单沿 | 支持突发与流水，单数据相位 |
| **AXI** | Advanced eXtensible Interface | 高性能、可扩展 | 五通道、全双工、乱序、outstanding |

- **APB**：所有信号只在一个时钟沿有效，一次传输分 SETUP 与 ACCESS 两阶段，协议极简，适合 UART、GPIO、定时器这类寄存器型外设。
- **AHB**：比 APB 多出**突发传输（burst）** 与**流水线（pipeline）**，地址与数据相位重叠，吞吐更高，但仍单沿、写/读共用数据总线。
- **AXI**：把地址、数据、响应拆成**五个独立通道**，读写完全分离（全双工），支持 **outstanding（多笔事务同时在途）** 与**乱序返回**，是现代高性能 SoC 的主干。

本节重点讲 AXI，因为它最能体现"高性能互连"的全部思想；APB 与 AXI-Lite 会给出完整 Verilog 实现。

## 4. AXI 五通道与握手 / AXI's Five Channels & Handshake

AXI 把一次传输拆成五条**独立的单向通道（channel）**：

```text
写：AW 写地址(AWADDR/AWLEN/AWSIZE/AWBURST/AWID) → W 写数据(WDATA/WSTRB/WLAST) → B 写响应(BRESP/BID)
读：AR 读地址(ARADDR/ARLEN/ARSIZE/ARBURST/ARID) → R 读数据(RDATA/RRESP/RID/RLAST)
```

注意 W 与 R 数据通道**方向相反**：写数据由 master 发、读数据由 slave 发；B 与 R 是 slave 返回给 master 的响应。

**握手（handshake）规则**是 AXI 正确性的核心。每条通道上有源端（source）发出的 `VALID` 与目的端（destination）发出的 `READY`：

1. 一次传输在 `VALID` 与 `READY` **同周期同时为高** 的那个时钟上升沿完成；
2. 源端**不得**等待 `READY` 才拉高 `VALID`——它必须先独立地表示"我有数据"；
3. 一旦 `VALID` 拉高，在握手完成前**必须保持**；`READY` 可早可晚，也可等 `VALID` 后再拉高。

```verilog
wire aw_handshake = AWVALID && AWREADY;  // 写地址送达
wire w_handshake  = WVALID  && WREADY;   // 一笔写数据送达
wire b_handshake  = BVALID  && BREADY;   // 写响应被 master 接收
wire ar_handshake = ARVALID && ARREADY;  // 读地址送达
wire r_handshake  = RVALID  && RREADY;   // 一笔读数据被 master 接收
```

**突发传输（burst）**：`AWLEN/ARLEN` 表突发长度 `LEN+1` 笔；`AWSIZE/ARSIZE` 表每笔 `2^SIZE` 字节；`AWBURST/ARBURST` 取 `INCR`（递增）、`WRAP`（回绕）、`FIXED`（固定）。突发把"地址"与"数据"解耦：地址通道只发一次起始地址，数据通道连续搬 `LEN+1` 笔，`WLAST/RLAST` 标记最后一笔，从而摊薄地址开销。

**outstanding 与 ID 乱序**：`AWID/ARID` 给每笔事务打标签。master 可在**上一笔响应未回前**继续发新事务，叫 **outstanding transaction**；slave 可按完成顺序（而非发起顺序）返回响应，用 `BID/RID` 让 master 对上号，即**乱序（out-of-order）返回**。这让慢速从设备不阻塞快速从设备，是 AXI 相比 AHB 的关键提升。AXI-Lite 则去掉突发与 ID，只支持单笔、顺序、各通道一对一，适合寄存器接口。

## 5. 地址译码与总线仲裁 / Address Decoding & Arbitration

多个 slave 共享总线时，master 的地址必须被"送到正确的那一个"，这是**地址译码（address decoding）**：互连取地址高若干位查表，选中对应 slave 并断言其片选。

```text
0x0000_0000 ~ 0x0FFF_FFFF -> DDR/SRAM   0x1000_1000 ~ 0x1000_1FFF -> GPIO
0x1000_0000 ~ 0x1000_0FFF -> UART       0x1000_2000 ~ 0x1000_2FFF -> Timer
```

（具体映射由各 SoC 的 memory map 决定，第 8.4 章给出完整表。）当多个 master 同时用总线时，**仲裁器（arbiter）** 按策略选出一个 master 授权：

- **固定优先级（fixed priority）**：编号小者优先，简单但可能饿死低优先级设备；
- **轮转（round-robin）**：上次被服务的排末尾，公平且无饿死；
- **加权/服务质量（QoS）**：给实时设备更高带宽配额。

AXI 因通道分离，仲裁常按通道独立进行；outstanding + 乱序又把"谁先拿总线"与"谁先完成"解耦，使仲裁不再成为吞吐瓶颈。

## 6. 一个典型 SoC 框图 / A Typical SoC Block Diagram

```text
  +---------+        +--------------------------------------------+
  | CPU     |--AXI-->|   AXI Interconnect (译码+仲裁)              |
  | (RISC-V)|        |      |----> DDR/SRAM 控制器 (AXI slave) --->内存
  +---------+        |      |--AXI->APB 桥--> APB (PSELx)         |
                     |         |UART |GPIO |Timer |SPI/I2C        |
                     +--------------------------------------------+
```

数据通路：CPU 以 AXI master 身份访问内存（高性能路径）；访问外设时经 AXI 互连下到 AXI-to-APB 桥，桥把 AXI 事务翻译成 APB 传输，再经 APB 地址译码命中具体外设。这一"高速主干 + 低速叶子"的分层，正是 AMBA 家族设计哲学的落地。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 片上系统 | System-on-Chip (SoC) | 集成处理器+外设+存储于单芯片 |
| AXI | Advanced eXtensible Interface | ARM 高性能片上总线协议 |
| APB | Advanced Peripheral Bus | 简单低速外设总线协议 |
| AHB | Advanced High-performance Bus | 支持突发与流水的高带宽总线协议 |
| 握手 | Handshake | VALID/READY 同周期为高完成一次传输 |
| 突发传输 | Burst transfer | 一次寻址连续多笔数据传输 |
| outstanding | Outstanding transaction | 响应未回前继续发出的多笔在途事务 |
| 乱序返回 | Out-of-order response | 响应按完成顺序而非发起顺序返回 |
| 仲裁 | Arbitration | 多 master 争用总线时选出授权者 |
| 地址译码 | Address decoding | 按地址高位选中目标从设备 |

## 实例 / Examples

### 例 1：AXI-Lite 从机骨架 / An AXI-Lite Slave

AXI-Lite 无突发、无 ID，每通道最多一笔在途事务，最适合作为寄存器外设的总线侧接口。下面实现含 4 个 32 位寄存器的从机，写路径用四态状态机、读路径用两态状态机，完整实现五通道握手：

```verilog
// examples/08-soc/amba/axi_lite_slave.v
module axi_lite_slave #(
    parameter ADDR_WIDTH = 12, parameter DATA_WIDTH = 32
)(
    input  wire ACLK, ARESETn,
    input  wire [ADDR_WIDTH-1:0]   AWADDR,  input wire AWVALID, output reg AWREADY,
    input  wire [DATA_WIDTH-1:0]   WDATA,   input wire [DATA_WIDTH/8-1:0] WSTRB,
    input  wire WVALID, output reg WREADY,
    output reg [1:0] BRESP, output reg BVALID, input wire BREADY,
    input  wire [ADDR_WIDTH-1:0]   ARADDR,  input wire ARVALID, output reg ARREADY,
    output reg [DATA_WIDTH-1:0]    RDATA,   output reg [1:0] RRESP,
    output reg RVALID, input wire RREADY
);
    localparam [1:0] OKAY = 2'b00;
    localparam [1:0] W_IDLE=2'd0, W_ADDR=2'd1, W_DATA=2'd2, W_RESP=2'd3;
    localparam [0:0] R_IDLE=1'b0,  R_BUSY=1'b1;
    reg [DATA_WIDTH-1:0]   regs [0:3];
    reg [ADDR_WIDTH-1:0]   awaddr_r;
    reg [DATA_WIDTH-1:0]   wdata_r;
    reg [DATA_WIDTH/8-1:0] wstrb_r;
    reg [1:0] wstate, rstate;
    integer i;

    // 写路径：W_IDLE -> W_ADDR -> W_DATA -> W_RESP
    always @(posedge ACLK or negedge ARESETn) begin
        if (!ARESETn) begin
            wstate <= W_IDLE; AWREADY <= 1'b0; WREADY <= 1'b0;
            BVALID <= 1'b0; BRESP <= OKAY;
            for (i = 0; i < 4; i = i + 1) regs[i] <= 32'h0;
        end else case (wstate)
            W_IDLE: begin
                AWREADY <= 1'b1;                    // 准备好收地址
                if (AWVALID) begin awaddr_r <= AWADDR; wstate <= W_ADDR; end
            end
            W_ADDR: begin
                AWREADY <= 1'b0; WREADY <= 1'b1;    // 准备好收数据
                if (WVALID) begin wdata_r <= WDATA; wstrb_r <= WSTRB; wstate <= W_DATA; end
            end
            W_DATA: begin                           // 按字节使能写入
                WREADY <= 1'b0;
                if (wstrb_r[0]) regs[awaddr_r[3:2]][ 7: 0] <= wdata_r[ 7: 0];
                if (wstrb_r[1]) regs[awaddr_r[3:2]][15: 8] <= wdata_r[15: 8];
                if (wstrb_r[2]) regs[awaddr_r[3:2]][23:16] <= wdata_r[23:16];
                if (wstrb_r[3]) regs[awaddr_r[3:2]][31:24] <= wdata_r[31:24];
                BVALID <= 1'b1; BRESP <= OKAY; wstate <= W_RESP;
            end
            W_RESP: if (BVALID && BREADY) begin BVALID <= 1'b0; wstate <= W_IDLE; end
        endcase
    end

    // 读路径
    always @(posedge ACLK or negedge ARESETn) begin
        if (!ARESETn) begin
            rstate <= R_IDLE; ARREADY <= 1'b0; RVALID <= 1'b0;
            RDATA <= 32'h0; RRESP <= OKAY;
        end else case (rstate)
            R_IDLE: begin
                ARREADY <= 1'b1;                    // 准备好收读地址
                if (ARVALID) begin RDATA <= regs[ARADDR[3:2]]; rstate <= R_BUSY; end
            end
            R_BUSY: begin
                ARREADY <= 1'b0; RVALID <= 1'b1;    // 数据随 RVALID 给出
                if (RVALID && RREADY) begin RVALID <= 1'b0; rstate <= R_IDLE; end
            end
        endcase
    end
endmodule
```

要点：写路径严格遵循"AW 先到、W 后到、B 响应后再收下一笔"，保证 AXI-Lite 每通道至多一笔在途；读路径 `RDATA` 在接收 `ARADDR` 的同一周期锁存，下一周期随 `RVALID` 呈现。`AWADDR[3:2]` 选中 4 个寄存器之一（间隔 4 字节）。

### 例 2：APB 从机模板 / An APB Slave

APB 一次传输分 SETUP（`PSEL=1, PENABLE=0`）与 ACCESS（`PSEL=1, PENABLE=1`）两阶段，从机在 ACCESS 阶段完成读写：

```verilog
// examples/08-soc/amba/apb_slave.v
module apb_slave #(parameter ADDR_WIDTH = 12, parameter DATA_WIDTH = 32)(
    input  wire PCLK, PRESETn, PSEL, PENABLE,
    input  wire [ADDR_WIDTH-1:0] PADDR, input wire PWRITE,
    input  wire [DATA_WIDTH-1:0] PWDATA,
    output reg  [DATA_WIDTH-1:0] PRDATA, output reg PREADY
);
    reg [DATA_WIDTH-1:0] regs [0:3];
    integer i;
    always @(posedge PCLK or negedge PRESETn) begin
        if (!PRESETn) begin
            PREADY <= 1'b0;
            for (i = 0; i < 4; i = i + 1) regs[i] <= 32'h0;
        end else if (PSEL && PENABLE) begin        // ACCESS 阶段：本周期完成
            if (PWRITE) regs[PADDR[3:2]] <= PWDATA;
            else        PRDATA <= regs[PADDR[3:2]];
            PREADY <= 1'b1;
        end else PREADY <= 1'b0;
    end
endmodule
```

### 例 3：AXI-Lite 从机测试平台 / Testbench

自检台先写两个寄存器，再读回比对：

```verilog
// examples/08-soc/amba/tb_axi_lite.v
`timescale 1ns/1ps
module tb_axi_lite;
    reg ACLK = 0, ARESETn = 0;
    reg [11:0] AWADDR; reg AWVALID = 0; wire AWREADY;
    reg [31:0] WDATA;  reg [3:0] WSTRB; reg WVALID = 0; wire WREADY;
    wire [1:0] BRESP;  wire BVALID;     reg BREADY = 0;
    reg [11:0] ARADDR; reg ARVALID = 0; wire ARREADY;
    wire [31:0] RDATA; wire [1:0] RRESP; wire RVALID; reg RREADY = 0;
    always #5 ACLK = ~ACLK;                     // 100 MHz

    axi_lite_slave #(.ADDR_WIDTH(12), .DATA_WIDTH(32)) dut (
        .ACLK(ACLK), .ARESETn(ARESETn),
        .AWADDR(AWADDR), .AWVALID(AWVALID), .AWREADY(AWREADY),
        .WDATA(WDATA), .WSTRB(WSTRB), .WVALID(WVALID), .WREADY(WREADY),
        .BRESP(BRESP), .BVALID(BVALID), .BREADY(BREADY),
        .ARADDR(ARADDR), .ARVALID(ARVALID), .ARREADY(ARREADY),
        .RDATA(RDATA), .RRESP(RRESP), .RVALID(RVALID), .RREADY(RREADY)
    );

    task axi_write(input [11:0] addr, input [31:0] data); begin
        @(posedge ACLK);
        AWADDR <= addr; AWVALID <= 1'b1; WDATA <= data; WSTRB <= 4'hF; WVALID <= 1'b1; BREADY <= 1'b1;
        wait (AWVALID && AWREADY); @(posedge ACLK); AWVALID <= 1'b0;
        wait (WVALID  && WREADY);  @(posedge ACLK); WVALID  <= 1'b0;
        wait (BVALID  && BREADY);  @(posedge ACLK); BREADY  <= 1'b0;
    end endtask

    task axi_read(input [11:0] addr, output [31:0] data); begin
        @(posedge ACLK);
        ARADDR <= addr; ARVALID <= 1'b1; RREADY <= 1'b1;
        wait (ARVALID && ARREADY); @(posedge ACLK); ARVALID <= 1'b0;
        wait (RVALID  && RREADY);  data = RDATA; @(posedge ACLK); RREADY <= 1'b0;
    end endtask

    reg [31:0] rd;
    initial begin
        ARESETn <= 0; repeat (4) @(posedge ACLK); ARESETn <= 1; repeat (2) @(posedge ACLK);
        axi_write(12'h000, 32'hDEAD_BEEF);
        axi_write(12'h004, 32'hCAFE_0001);
        axi_read(12'h000, rd);
        if (rd !== 32'hDEAD_BEEF) $error("reg0 mismatch: %h", rd); else $display("PASS: reg0 = %h", rd);
        axi_read(12'h004, rd);
        if (rd !== 32'hCAFE_0001) $error("reg1 mismatch: %h", rd); else $display("PASS: reg1 = %h", rd);
        $finish;
    end
endmodule
```

运行方式：`iverilog -o sim.vvp tb_axi_lite.v axi_lite_slave.v && vvp sim.vvp`

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：AMBA AXI and ACE Protocol Specification（AXI4 章节，握手/通道/突发部分）
- 作者 / Authors：ARM Holdings（企业技术规范）
- 发表 / Venue & Year：ARM 官方规范文档，多个版本持续更新（**规范精读**，替代论文）

### 背景 / Background
AXI 诞生于 ARM 从"单核 MCU 总线"向"多核高性能 SoC 互连"演进的历史节点。早期的 AHB 单沿、半双工、顺序返回已无法支撑多 master 高并发访存，业界需要一种支持全双工、outstanding、乱序与多数据宽度的一致协议。AXI 规范以"通道化"为核心抽象，把互连协议第一次写成可由第三方 IP 严格遵循的接口契约。

### 核心方法 / Key Ideas
规范用五条独立通道分解读写事务，并规定每条通道的 VALID/READY 握手规则、稳定性规则与"不得背靠背等待"的约束；用 AWID/ARID、AWLEN/AWSIZE/AWBURST 等信号定义事务标签、突发长度与宽度；再用 BID/RID 支持乱序响应匹配。这套"通道 + 握手 + 标签"的三件套，是 AXI 全部性能特征的形式化来源。

### 结论 / Conclusions
AXI 通过通道分离与事务标签，把"寻址""搬数""响应"三个环节彻底解耦，使互连吞吐不再受单笔事务的往返延迟限制；代价是协议复杂度上升，因此规范同时提供 AXI-Lite 精简子集，让简单从设备不必实现完整特性。

### 对学习的启示 / Takeaways
读规范要学会"先抓握手、再抓时序、最后抓标签"：握手规则是所有正确性的根基，稳定性规则决定信号能否被可靠采样，ID/突发则决定性能。对照本章的从机代码逐行阅读规范原文，能最快建立"协议文本 ↔ RTL 实现"的映射能力。

## 练习 / Exercises

1. （基础）AXI 写事务中，`AWVALID` 与 `WVALID` 是否必须同时为高？master 能否在 slave 尚未拉高 `AWREADY` 时先发出 `WVALID`？结合握手规则说明。
2. （基础）某 AXI 写事务 `AWLEN=4'h3`、`AWSIZE=3'b010`、`AWBURST=INCR`，起始地址 `0x1000`。问本次突发共几笔、每笔多少字节、地址依次是什么？
3. （进阶）把例 1 的 AXI-Lite 从机扩展到 8 个寄存器，并为它写一个轮转仲裁的"两 master"简单互连（提示：为两个 master 各保留一套通道，仲裁器按轮转策略选出其一连接到从机）。
4. （思考）outstanding + 乱序返回为什么能提升吞吐？试构造一个例子：master A 访问快速 SRAM、master B 访问慢速 Flash，说明顺序返回与乱序返回在总延迟上的差异。

## 参考资料 / References

1. ARM *AMBA AXI and ACE Protocol Specification*；*AMBA AHB/APB Specifications*. （规范精读原文）
2. Harris, D. M., & Harris, S. L. *Digital Design and Computer Architecture*. Morgan Kaufmann. （总线与内存映射 I/O）
3. Hennessy, J. L., & Patterson, D. A. *Computer Organization and Design: The Hardware/Software Interface, RISC-V Edition*. Morgan Kaufmann. （互联与 I/O）
4. ARM AMBA 协议官方文档：https://developer.arm.com/documentation （规范获取入口）
