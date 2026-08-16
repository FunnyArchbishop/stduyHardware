# 附录 · 论文清单 / Paper List

本清单是全库"论文精读"的规范引用来源，按模块分组、按年代排序。建议按模块顺序精读；标注 ★ 的为必读经典。

## 模块 00 · 导论

1. ★ Moore, G. E. "Cramming More Components onto Integrated Circuits." *Electronics*, 1965.
2. ★ Dennard, R. H. et al. "Design of Ion-Implanted MOSFET's with Very Small Physical Dimensions." *IEEE JSSC*, 1974.
3. ★ Hennessy, J. L., & Patterson, D. A. "A New Golden Age for Computer Architecture." *CACM*, 2019.
4. ★ Asanović, K., & Patterson, D. A. "Instruction Sets Should Be Free: The Case for RISC-V." *UC Berkeley Tech Report UCB/EECS-2014-146*, 2014.

## 模块 01 · 电路基础

5. ★ Moore (1965)，见上。
6. ★ Dennard et al. (1974)，见上。
7. Bohr, M. "A 30 Year Retrospective on Dennard's MOSFET Scaling Paper." *IEEE Solid-State Circuits Society Newsletter*, 2009.

## 模块 02 · 数字逻辑

8. Harris, D. M., & Harris, S. L. *Digital Design and Computer Architecture*. Morgan Kaufmann. （教材）
9. Iwata, K. et al. "YASAC: Yet Another Simple Academic Computer and Teaching Methodology." *IEEE*, 2024. （数字设计教学法）
10. Kohavi, Z., & Jha, N. K. *Switching and Finite Automata Theory*. Cambridge University Press. （教材）

## 模块 03 · 计算机组成原理

11. ★ Goldberg, D. "What Every Computer Scientist Should Know About Floating-Point Arithmetic." *ACM Computing Surveys*, 1991.
12. ★ Amdahl, G. M. "Validity of the Single Processor Approach to Achieving Large Scale Computing Capabilities." *AFIPS*, 1967.
13. ★ Belady, L. A. "A Study of Replacement Algorithms for a Virtual-Storage Computer." *IBM Systems Journal*, 1966.
13b. ★ Amdahl, G. M., Blaauw, G. A., & Brooks, F. P. "Architecture of the IBM System/360." *IBM Journal of Research and Development*, 1964.
14. Hennessy, J. L., & Patterson, D. A. *Computer Organization and Design: The Hardware/Software Interface, RISC-V Edition*. Morgan Kaufmann. （教材）

## 模块 04 · 计算机体系结构

15. ★ Patterson, D. A., & Ditzel, D. R. "The Case for the Reduced Instruction Set Computer." *ISCA*, 1980.
16. ★ Tomasulo, R. M. "An Efficient Algorithm for Exploiting Multiple Arithmetic Units." *IBM Journal of R&D*, 1967.
17. ★ Smith, J. E., & Pleszkun, A. R. "Implementing Precise Interrupts in Pipelined Processors." *IEEE Trans. Computers*, 1988.
18. ★ Smith, J. E., & Sohi, G. S. "The Microarchitecture of Superscalar Processors." *Proc. IEEE*, 1995.
19. ★ Smith, A. J. "Cache Memories." *ACM Computing Surveys*, 1982.
20. ★ Lamport, L. "How to Make a Multiprocessor Computer That Correctly Executes Multiprocess Programs." *IEEE Trans. Computers*, 1979.
21. ★ Adve, S. V., & Gharachorloo, K. "Shared Memory Consistency Models: A Tutorial." *IEEE Computer*, 1996.
22. ★ Hill, M. D., & Marty, M. R. "Amdahl's Law in the Multicore Era." *IEEE Computer*, 2008.
23. ★ Dally, W. J., & Towles, B. "Route Packets, Not Wires: On-Chip Interconnection Networks." *DAC*, 2001.
24. ★ Gustafson, J. L. "Reevaluating Amdahl's Law." *CACM*, 1988.
25. ★ Williams, S., Waterman, A., & Patterson, D. "Roofline: An Insightful Visual Performance Model for Multicore Architectures." *CACM*, 2009.
26. Hennessy, J. L., & Patterson, D. A. *Computer Architecture: A Quantitative Approach, 6th ed.* Morgan Kaufmann. （教材）
27. Waterman, A. et al. *The RISC-V Instruction Set Manual, Volume I*. （规范）

## 模块 05 · HDL 与 FPGA

28. Trimberger, S. M. "Three Ages of FPGAs: A Retrospective on the First Thirty Years of FPGA Technology." *IEEE JSSC*, 2015.
29. Cummings, C. E. "Nonblocking Assignments in Verilog Synthesis, Coding Styles That Kill!" *SNUG*, 2000. （工程经典文章）
29b. Palnitkar, S. *Verilog HDL: A Guide to Digital Design and Synthesis, 2nd ed.* Prentice Hall. （教材）

## 模块 06 · 验证与测试

30. ★ Clarke, E. M., & Emerson, E. A. "Design and Synthesis of Synchronization Skeletons Using Branching Time Temporal Logic." *Logic of Programs*, 1981.
31. ★ Williams, M. J. Y., & Angell, J. B. "Enhancing Testability of Large-Scale Integrated Circuits via Test Points and Additional Logic." *IEEE Trans. Computers*, 1973.
32. Wile, B., Goss, J. C., & Roesner, W. *Comprehensive Functional Verification*. Elsevier, 2005. （教材）
33. Bergeron, J. *Writing Testbenches Using SystemVerilog*. Springer. （教材）
34. IEEE 1800-2017, *SystemVerilog Standard*; Accellera UVM 1.2 Reference. （规范）

## 模块 07 · 处理器设计实战（一生一芯式）

35. 一生一芯项目官方文档与讲义：https://ysyx.oscc.cc （教学资源）
36. Asanović & Patterson (2014)，见上；RISC-V 规范 (2019 后各版本)，见上。
37. Xu, Y. (许艺) et al. "Towards Developing High Performance RISC-V Processors Using Agile Methodology." *MICRO*, 2022. （香山）

## 模块 08 · SoC

38. ★ Benini, L., & De Micheli, G. "Networks on Chips: A New SoC Paradigm." *IEEE Computer*, 2002.
39. ARM *AMBA AXI and ACE Protocol Specification*; *AMBA AHB/APB Specifications*. （规范）

## 模块 09 · 物理设计与制造

40. ★ Brayton, R. K. et al. "MIS: A Multiple-Level Logic Optimization System." *IEEE TCAD*, 1987.
41. Kahng, A. B. et al. *VLSI Physical Design: From Graph Partitioning to Timing Closure*. Springer. （教材）
42. Weste, N. H. E., & Harris, D. M. *CMOS VLSI Design: A Circuits and Systems Perspective*. Pearson. （教材）
43. efabless OpenLane、OpenROAD 项目文档。（开源工具）
44. Moore (1965)、Dennard (1974)、Bohr (2009)，见上。

## 模块 10 · 领域专用架构与前沿

45. ★ Jouppi, N. P. et al. "In-Datacenter Performance Analysis of a Tensor Processing Unit." *ISCA*, 2017.
46. ★ Kung, H. T., & Leiserson, C. E. "Systolic Arrays (for VLSI)." *Sparse Matrix Proceedings*, 1979.
47. ★ Chen, Y.-H. et al. "Eyeriss: An Energy-Efficient Reconfigurable Accelerator for Deep Convolutional Neural Networks." *IEEE JSSC*, 2016.
48. ★ Lindholm, E. et al. "NVIDIA Tesla: A Unified Graphics and Computing Architecture." *IEEE Micro*, 2008.
49. ★ Chi, P. et al. "PRIME: A Novel Processing-in-Memory Architecture for Neural Network Computation in ReRAM-Based Main Memory." *ISCA*, 2016.
50. ★ Patterson, D. et al. "A Case for Intelligent RAM." *IEEE Micro*, 1997.
51. Xu et al. (2022) 香山敏捷设计，见上。
52. Hennessy & Patterson (2019) 黄金时代，见上。
