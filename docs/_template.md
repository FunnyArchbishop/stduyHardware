---
module: "02"
module_title: "数字逻辑设计"
module_title_en: "Digital Logic Design"
chapter: "2.1"
title: "布尔代数与逻辑化简"
title_en: "Boolean Algebra & Logic Minimization"
tags: [布尔代数, 卡诺图, 逻辑化简]
level: 入门
weight: 10
---

# 2.1 布尔代数与逻辑化简 / Boolean Algebra & Logic Minimization

> 一句话中文导语：本章建立从"开关"到"逻辑表达式"的数学桥梁。
> One-sentence English lead: This chapter builds the mathematical bridge from switches to logic expressions.

## Abstract

One English paragraph (3–5 sentences) summarizing what this chapter teaches and why it matters on the road to chip design.

## 1. 中文小节标题 / Section Title in English

中文正文。关键术语首次出现时括号附英文，例如：真值表（truth table）。

写作要求（每一章必须满足）：
- 至少 4 个 `##` 二级小节；
- 正文中至少 2 处代码块或表格；
- 公式用行内代码如 `F = A·B + A·¬B`，或代码块书写；
- 内容用教材化语言循序渐进讲解，避免大段照搬他人教材原文。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 与门 | AND gate | 输出为所有输入的逻辑与 |

## 实例 / Examples

给出完整、可运行（或可直接仿真）的代码，标注文件路径与运行方式：

```verilog
// examples/02-digital-logic/adder/adder.v
module adder #(parameter WIDTH = 8) (...);
  ...
endmodule
```

运行方式：`iverilog -o sim.vvp tb.v adder.v && vvp sim.vvp`

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：……
- 作者 / Authors：……
- 发表 / Venue & Year：……

### 背景 / Background
### 核心方法 / Key Ideas
### 结论 / Conclusions
### 对学习的启示 / Takeaways

## 练习 / Exercises

1. （基础）……
2. （进阶）……
3. （思考）……

## 参考资料 / References

1. 书名或论文名 — 作者, 期刊/出版社, 年份. URL
