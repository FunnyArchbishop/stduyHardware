---
module: "07"
module_title: "处理器设计实战（一生一芯式）"
module_title_en: "Processor Design Practicum (YSYX-style)"
chapter: "7.3"
title: "抽象机器与 SoC 集成"
title_en: "Abstract Machine & SoC Integration"
tags: [抽象机器, SoC, UART, 固件]
level: 进阶
weight: 30
---

# 7.3 抽象机器与 SoC 集成 / Abstract Machine & SoC Integration

> 一句话中文导语：给处理器包一层统一接口（AM），再挂上内存与外设——一个能跑程序的"计算机"就成型了。
> One-sentence English lead: Wrap the processor in a uniform interface (the Abstract Machine), attach memory and peripherals — and a runnable computer takes shape.

## Abstract

This chapter integrates the pipeline from Chapter 7.2 into a complete system. We introduce the YSYX Abstract Machine (AM): a set of thin API layers — TRM for the Turing machine, IOE for I/O extensions, CTE for context and exceptions — that make user programs portable across any processor that implements them. We then build the SoC wrapper: address decoding, a memory-mapped UART with an AXI-Lite slave interface, the boot flow, and a minimal bare-metal firmware in C that prints over UART. The chapter ties directly to Module 08 (AXI, peripherals) and shows how the small core becomes the center of a real system.

## 1. 为什么需要抽象机器 / Why an Abstract Machine

第 7.2 章的处理器只能"算"，不能"用"：没有输入输出，程序跑完连结果都看不到。**抽象机器（Abstract Machine, AM）** 是夹在"你的程序"与"你的硬件"之间的一层**统一接口**，一生一芯把它拆成三块：

| 抽象 | 全称 | 提供的能力 | 对应硬件 |
| --- | --- | --- | --- |
| TRM | Turing Machine（图灵机） | 内存读写、`halt()` 终止 | CPU + 内存 |
| IOE | I/O Extension（输入输出扩展） | 打印、读时间、设备访问 | UART、定时器等外设 |
| CTE | Context & Exception（上下文与异常） | 异常/中断处理、上下文切换 | 中断控制器、特权架构 |

AM 的价值一句话：**上层程序只依赖 AM 接口，不依赖任何具体硬件**。同样一份"打印 Hello"的 C 代码，在模拟器（NEMU）、你的 RTL、甚至别人流片的芯片上都能原样运行——AM 把"硬件差异"吸收在接口之下。这也是为什么第 7.1 章说"软件先行"：程序先针对 AM 写好，硬件做出来立刻就能跑。

## 2. 内存映射与地址译码 / Memory Map & Address Decoding

SoC 集成的第一步是定**内存映射（memory map）**——给每个从设备分配地址区间，所有部件共用同一条总线：

```text
 地址区间                设备            说明
 0x8000_0000 ~ 0x8FFF_FFFF  内存 RAM        程序与数据
 0x0200_0000 ~ 0x0200_00FF  UART           控制/状态/数据寄存器
 0x0200_0100 ~ 0x0200_01FF  定时器          计数器与比较寄存器
```

**地址译码器**是 SoC 的"路由器"：看 CPU 发出的地址落在哪个区间，就把读写请求路由给对应设备（第 8.1 章会系统讲解 AMBA 总线与译码）。

## 3. AXI-Lite 从机外设：以 UART 为例 / An AXI-Lite Slave Peripheral: UART

第 8.1 章讲过 AXI-Lite 的五通道握手。这里给出一个**寄存器组式 AXI-Lite 从机**的通用模板——任何"几个寄存器"的外设（UART、GPIO、定时器）都能套用：

```verilog
// axil_regs.v —— 通用 AXI-Lite 寄存器从机（教学版，4 个 32 位寄存器）
module axil_regs #(parameter BASE_ADDR = 32'h0200_0000) (
  input  wire        clk, input wire rst,
  // 写地址 / 写数据 / 写响应 通道
  input  wire        s_axi_awvalid, output reg s_axi_awready,
  input  wire [31:0] s_axi_awaddr,
  input  wire        s_axi_wvalid,  output reg s_axi_wready,
  input  wire [31:0] s_axi_wdata,   input wire [3:0] s_axi_wstrb,
  output reg         s_axi_bvalid,  input wire s_axi_bready,
  // 读地址 / 读数据 通道
  input  wire        s_axi_arvalid, output reg s_axi_arready,
  input  wire [31:0] s_axi_araddr,
  output reg         s_axi_rvalid,  input wire s_axi_rready,
  output reg [31:0]  s_axi_rdata,
  // 寄存器值（供外设逻辑使用/更新）
  output reg [31:0]  reg0, reg1, reg2, reg3
);
  // 简化：同一时刻只处理一笔事务（教学用）
  always @(posedge clk) begin
    if (rst) begin
      s_axi_awready <= 1; s_axi_wready <= 1; s_axi_bvalid <= 0;
      s_axi_arready <= 1; s_axi_rvalid <= 0;
      reg0 <= 0; reg1 <= 0; reg2 <= 0; reg3 <= 0;
    end else begin
      // 写：地址与数据同拍握手（简单实现）
      if (s_axi_awvalid && s_axi_awready && s_axi_wvalid && s_axi_wready) begin
        s_axi_bvalid <= 1;
        case (s_axi_awaddr[3:2])
          2'd0: reg0 <= s_axi_wdata;
          2'd1: reg1 <= s_axi_wdata;
          2'd2: reg2 <= s_axi_wdata;
          2'd3: reg3 <= s_axi_wdata;
        endcase
      end
      if (s_axi_bvalid && s_axi_bready) s_axi_bvalid <= 0;
      // 读
      if (s_axi_arvalid && s_axi_arready) begin
        s_axi_rvalid <= 1;
        case (s_axi_araddr[3:2])
          2'd0: s_axi_rdata <= reg0;
          2'd1: s_axi_rdata <= reg1;
          2'd2: s_axi_rdata <= reg2;
          2'd3: s_axi_rdata <= reg3;
        endcase
      end
      if (s_axi_rvalid && s_axi_rready) s_axi_rvalid <= 0;
    end
  end
endmodule
```

UART 核心（发送状态机 + 波特率发生器）把"软件写入 `reg0` 的字节"变成串行波形，把接收字节放进 `reg1` 并置状态位——寄存器接口与 8.2 章完全一致。SoC 顶层只需做三件事：例化 CPU、例化 RAM 与 UART、用地址译码把 CPU 的访存请求分发出去。

## 4. 引导流程与最小固件 / Boot Flow & Minimal Firmware

芯片上电后，PC 从**复位向量（reset vector）**开始取指。典型流程：

```text
上电复位 → PC = 复位向量 → 执行 boot ROM/引导代码 → 初始化栈指针 sp
        → 搬移 .data 段、清零 .bss 段 → 跳转 main() → 死循环
```

最小裸机固件（C），通过 AM 的 IOE 接口向 UART 寄存器写字节实现 `putch`：

```c
// main.c —— 最小裸机固件（教学版）
#define UART_BASE 0x02000000
#define UART_TXD  (*(volatile unsigned int *)(UART_BASE + 0x00))  // 发送寄存器
#define UART_STAT (*(volatile unsigned int *)(UART_BASE + 0x04))  // 状态寄存器

static void putch(char c) {
  while (UART_STAT & 1);      // 忙等：等待发送 FIFO 有空位
  UART_TXD = c;
}
void putstr(const char *s) { while (*s) putch(*s++); }

int main() {
  putstr("Hello, YSYX!\n");
  return 0;
}
```

要点：MMIO 指针必须加 `volatile`——否则编译器可能把"看似无用的写"优化掉；忙等轮询是裸机程序最简单也最常见的同步方式（第 3.5 章对比过轮询与中断，这里先用轮询跑通，中断留给练习）。

## 5. 把一切串起来 / Putting It All Together

完整系统的依赖关系：

```text
 固件(main.c) ──AM(IOE/TRM)──> SoC(CPU+RAM+UART+译码) ──> 五级流水核(7.2) ──> 模拟器对拍(7.1)
```

开发节奏：先在**模拟器**上把 `main.c` 跑到输出 Hello；再把同一个 `main.c` 编译成二进制装进 RTL 仿真的内存模型；最后才是真实芯片。每一步的"正确输出"都是同一行 `Hello, YSYX!`——**同一份程序、同一套 AM 接口，跨模拟器与芯片复用**，这就是抽象机器的全部意义。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 抽象机器 | Abstract Machine (AM) | 程序与硬件之间的统一接口层 |
| 图灵机抽象 | TRM | 内存读写与程序终止的最小抽象 |
| 输入输出扩展 | IOE | 外设访问的统一接口 |
| 内存映射 | Memory map | 各设备占用的地址区间表 |
| 地址译码 | Address decoding | 按地址把请求路由到设备 |
| 复位向量 | Reset vector | 上电后第一条指令的地址 |
| 裸机程序 | Bare-metal program | 不依赖操作系统的直接运行程序 |
| 固件 | Firmware | 固化在硬件上的底层软件 |
| MMIO | Memory-Mapped I/O | 把外设寄存器映射到内存地址空间 |
| 忙等 | Busy-wait / polling | 循环检查状态位的同步方式 |

## 实例 / Examples

本章实例三件套：

1. `axil_regs.v`——通用 AXI-Lite 寄存器从机（上节完整代码，可用 `iverilog -o sim.vvp -s tb_axil tb_axil.v axil_regs.v && vvp sim.vvp` 配合自写 testbench 仿真）；
2. `main.c`——最小裸机固件（`riscv64-unknown-elf-gcc -march=rv32i -mabi=ilp32 -nostdlib -T link.ld main.c -o main.elf`）；
3. 配套 `link.ld`（第 8.4 章给出完整版，这里只给出关键行）：

```ld
SECTIONS {
  . = 0x80000000;          /* 程序装载地址 = 内存映射起始 */
  .text : { *(.text*) }
  .data : { *(.data*) }
  .bss  : { *(.bss*) }
}
```

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：一生一芯课程文档——AM（Abstract Machine）讲义
- 出处 / Source：https://ysyx.oscc.cc/

### 背景 / Background
处理器设计课程的传统难点是"软件与硬件脱节"：学生写完 RTL 却跑不了像样的程序。AM 的思想是把"程序能依赖什么"固定成一份最小接口契约。

### 核心方法 / Key Ideas
TRM/IOE/CTE 三层抽象各自最小化：TRM 只有内存与停机；IOE 只约定"有什么设备、怎么读写"；CTE 只约定异常/中断入口。任何实现（模拟器、FPGA、ASIC）只要满足接口，上层程序零修改运行。

### 结论 / Conclusions
AM 把"跨平台"从操作系统层下沉到裸机层，是处理器教学与 SoC 工程之间的粘合剂：它让固件开发可以完全先于硬件完成。

### 对学习的启示 / Takeaways
接口即资产。定义好"软件与硬件的边界"，两边就能并行开发、独立测试——这也是第 8.4 章软硬件协同的全部前提。

## 练习 / Exercises

1. （基础）画出本章 SoC 的完整框图：CPU、RAM、UART、地址译码器、总线，标注各设备地址区间。
2. （进阶）在 `axil_regs.v` 上增加第 5 个寄存器 `reg4`（状态寄存器），并让 UART 每收满一个字节把它置 1、软件读后写 0 清除（写 1 清零模式，见 8.2 章）。
3. （进阶）把 `putch` 的忙等轮询改为中断驱动：需要给 SoC 增加什么硬件（见 3.5/8.2 章中断控制器）？固件侧中断处理函数如何写？
4. （思考）AM 的 IOE 接口为什么只约定"读写设备"而不约定"具体寄存器地址"？如果换一个 UART 型号，AM 层与固件层各要改多少？

## 参考资料 / References

1. 一生一芯 AM 讲义 — https://ysyx.oscc.cc/
2. ARM *AMBA AXI and ACE Protocol Specification*. （AXI-Lite 握手规则）
3. 本工具模块 08（SoC 设计）与模块 03-5（I/O 与中断）
