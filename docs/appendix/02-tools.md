# 附录 · 工具速查 / Tools Reference

本库实例代码所依赖的开源工具链速查。安装建议：优先使用包管理器（`apt` / `brew` / `winget` / `choco`），Windows 用户推荐 WSL2。

## 仿真与验证 / Simulation & Verification

```bash
# Icarus Verilog —— 编译并运行 Verilog 仿真
iverilog -o sim.vvp -s tb_top tb_top.v design.v   # 编译（-s 指定顶层）
vvp sim.vvp                                        # 运行
# 导出波形并在 GTKWave 查看
iverilog -o sim.vvp -s tb_top tb_top.v design.v && vvp sim.vvp
gtkwave wave.vcd &

# Verilator —— 高性能 Verilog/SystemVerilog 仿真（一生一芯同款）
verilator --binary -Wall --trace -cc top.v --exe sim_main.cpp
make -C obj_dir -f Vtop.mk && ./obj_dir/Vtop
```

## 综合与形式化 / Synthesis & Formal

```bash
# Yosys —— 开源综合，读 RTL 输出门级网表
yosys -p "read_verilog top.v; synth -top top; write_verilog top_syn.v; stat"

# Yosys 形式化等价检查（配合 sby）
sby -f task.sby
```

## FPGA 开发 / FPGA Development

| 工具 | 厂商 | 说明 |
| --- | --- | --- |
| Vivado / Vitis | AMD(Xilinx) | 主流 FPGA 集成开发环境 |
| Quartus Prime | Intel(Altera) | 另一主流 FPGA IDE |
| iverilog + Yosys + nextpnr + Project IceStorm | 开源社区 | Lattice iCE40 全开源 FPGA 流程 |

## 物理设计与开源流片 / Physical Design & Open Tape-out

```bash
# OpenLane —— 开源 RTL2GDS 流程（SkyWater 130nm PDK）
# 在 OpenLane 根目录：
make mount                     # 进入容器
./flow.tcl -design openlane/designs/picorv32a -tag first_run

# 查看报告与版图
ls designs/picorv32a/runs/first_run/reports/
klayout designs/picorv32a/runs/first_run/results/final/gds/picorv32a.gds
```

相关资源：[OpenLane](https://github.com/The-OpenROAD-Project/OpenLane)、[OpenROAD](https://github.com/The-OpenROAD-Project/OpenROAD)、[SkyWater PDK](https://github.com/google/skywater-pdk)、[TinyTapeout](https://tinytapeout.com/)（低成本真实流片体验）。

## 电路仿真 / Circuit Simulation

```bash
# ngspice —— SPICE 电路仿真
ngspice inv.sp
# 常见交互命令： run / plot v(out) / print all
```

## RISC-V 软件工具链 / RISC-V Toolchain

```bash
# riscv64-unknown-elf-gcc —— 交叉编译
riscv64-unknown-elf-gcc -march=rv32im -mabi=ilp32 -O2 -o hello hello.c
riscv64-unknown-elf-objdump -d hello | less       # 反汇编
# Spike 指令集模拟器
spike --isa=rv32im pk hello
```

## 常用命令速记 / Quick Cheat

| 目的 | 命令 |
| --- | --- |
| 看波形 | `gtkwave wave.vcd` |
| 数网表单元 | `yosys -p "read_verilog a.v; stat"` |
| 反汇编 ELF | `riscv64-unknown-elf-objdump -d x.elf` |
| 看 Git 提交差异 | `git diff --stat` |
| 语法检查 Verilog | `iverilog -tnull a.v` 或 `verilator --lint-only a.v` |
