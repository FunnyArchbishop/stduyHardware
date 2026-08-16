---
module: "03"
module_title: "计算机组成原理"
module_title_en: "Computer Organization"
chapter: "3.4"
title: "存储器层次结构"
title_en: "Memory Hierarchy"
tags: [缓存, 局部性, 虚拟内存, TLB]
level: 基础
weight: 40
---

# 3.4 存储器层次结构 / Memory Hierarchy

> 一句话中文导语：本章用"快而小 + 慢而大"的层层堆叠，弥合 CPU 与内存之间的速度鸿沟。
> One-sentence English lead: This chapter bridges the speed gap between the CPU and memory by stacking fast-but-small storage atop slow-but-large storage.

## Abstract

No single memory technology is simultaneously fast, large, and cheap, so real systems build a hierarchy from registers and caches down to DRAM and disk. This chapter contrasts SRAM, DRAM, Flash, SSD, and HDD, then explains how locality of reference lets a small cache deliver most accesses at near-register speed. It covers cache organization (direct-mapped, set-associative, fully-associative) with tag/index/offset address splitting, replacement and write policies, and the AMAT performance formula. Virtual memory—paging, page tables, TLB, and page faults—extends the same idea to address spaces, and the Belady anomaly shows that "more cache" is not always better.

## 1. 存储技术对比 / Storage Technology Comparison

存储器层次结构的根基是一个铁律：**越快则越小、越贵**。各层技术对比：

| 技术 | 延迟量级 | 容量量级 | 单位成本 | 特点 |
| --- | --- | --- | --- | --- |
| SRAM | ~1 ns | KB–MB | 极高 | 高速缓存，6 管/单元，无需刷新 |
| DRAM | ~50 ns | GB | 中 | 主存，1 管 + 电容，需周期刷新 |
| Flash/SSD | ~100 µs | GB–TB | 低 | 非易失，按块擦写，寿命有限 |
| HDD | ~10 ms | TB | 极低 | 机械寻道，顺序快、随机慢 |

从寄存器（CPU 内部、亚纳秒）到磁盘，延迟可差 6~7 个数量级。存储器层次结构（memory hierarchy）的思路是：**把最常用的数据放在离 CPU 最近、最快的层**，用较慢的大层兜底。

## 2. 局部性原理 / Principle of Locality

缓存之所以有效，全赖程序的**局部性（locality）**：

- **时间局部性（temporal locality）**：刚访问过的数据/指令，短期内很可能再次访问（如循环体、局部变量）。
- **空间局部性（spatial locality）**：刚访问过的地址附近，很可能马上被访问（如顺序执行的指令、数组遍历）。

缓存把内存按**块（block / cache line）**搬运：一次未命中会把整块（含相邻地址）装入，从而同时利用两种局部性。

## 3. 缓存组织结构 / Cache Organization

缓存地址被划分为三段：

```
地址 = | 标记 tag | 组索引 index | 块内偏移 offset |
```

- **offset**：块内字节偏移，位宽 `log2(块大小)`。
- **index**：选择缓存中的哪个**组（set）**，位宽 `log2(组数)`。
- **tag**：剩余高位，用于判断组内的块是不是目标数据。

三种映射方式：

- **直接映射（direct-mapped）**：每组仅 1 行，`组数 = 行数`。硬件最简，但同组地址会互相"踩踏"（冲突未命中）。
- **全相联（fully-associative）**：整块缓存只有 1 组，`组数 = 1`，任何块可放任何行，需对所有行的 tag 并行比较。命中率最高、硬件最贵。
- **N 路组相联（N-way set-associative）**：每组 N 行，`组数 = 行数 / N`，是前两者的折中，也是工程主流（如 8 路、16 路）。

命中时先由 index 选组，再把 tag 与该组各路的 tag 比较；相等且有效位为 1 则命中。

## 4. 替换与写策略 / Replacement & Write Policies

**替换策略（replacement policy）**：组内无空位时决定牺牲谁。

- **LRU（Least Recently Used）**：换掉最久未用的，命中率通常最高，但需记录访问次序。
- **FIFO**：换掉最早装入的，实现简单。
- **随机（random）**：随机替换，实现最简、不易被构造出最坏序列。

**写策略（write policy）**：处理"写入缓存后主存如何一致"。

- **写穿透（write-through）**：同时写缓存与主存，一致性好、写代价高。
- **写回（write-back）**：只写缓存并置**脏位（dirty bit）**，被替换时才写回主存，写代价低但一致性复杂。
- **写分配（write-allocate）**：写未命中时先把块装入缓存再写（常与 write-back 搭配）；**非写分配（no-write-allocate）**则直接写主存（常与 write-through 搭配）。

## 5. 缓存性能公式 / Cache Performance (AMAT)

衡量缓存优劣的核心指标是**平均访存时间（Average Memory Access Time, AMAT）**：

```
AMAT = 命中时间 + 未命中率 × 未命中代价
     = hit_time + miss_rate × miss_penalty
```

注意这是一个**可乘性公式**：即便未命中率从 10% 降到 9%，若 miss_penalty 很大（如 100 周期），也能省下约 1 个周期；反之，优化 hit_time 对所有访问都直接生效。多级缓存则逐层嵌套：`AMAT = hit_L1 + miss_L1 × (hit_L2 + miss_L2 × miss_penalty_L2)`。此公式是评估"加一级缓存、加大块、提高相联度"等设计决策的量化标尺。

## 6. 虚拟内存 / Virtual Memory

**虚拟内存（virtual memory）**把程序使用的**虚拟地址（VA）**翻译为**物理地址（PA）**，带来三大好处：进程隔离、地址空间大于物理内存（借助磁盘换页）、简化装载。

- **分页（paging）**：地址空间切成固定大小的**页（page）**，物理内存切成同样大小的**页框（frame）**。
- **页表（page table）**：以虚拟页号（VPN）为索引，查得物理页号（PPN）与权限/有效位。
- **TLB（Translation Lookaside Buffer）**：页表项的高速缓存，缓存最近用过的 VA→PA 映射，避免每次访存都查内存页表。
- **缺页（page fault）**：访问的页不在物理内存时触发异常，由操作系统把页从磁盘换入（可能还要淘汰旧页）。

虚拟内存与缓存共享同一个思想：**用小而快的结构缓存大而慢结构的活跃子集**，差别在于缺失代价（缺页 ~毫秒级）与替换决策者（硬件 vs 操作系统）。

## 7. Belady 异常 / Belady's Anomaly

直觉上"缓存/页框越多，缺失越少"，但这对**部分替换策略并不成立**：使用 FIFO 时，增加页框数反而可能导致**更多**缺页——这就是 **Belady 异常（Belady's anomaly）**。经典序列 `1,2,3,4,1,2,5,1,2,3,4,5` 在 FIFO 下：3 个页框缺页 9 次，4 个页框却缺页 10 次。LRU 与 OPT（最优替换）这类"栈式（stack）"算法不会出现该异常。它提醒我们：替换策略的优劣不能想当然，须以实际访问序列度量。

## 核心术语 / Key Terms

| 中文 | English | 说明 |
| --- | --- | --- |
| 存储器层次结构 | Memory hierarchy | 快小贵与慢大廉的层层堆叠 |
| 局部性 | Locality | 程序访问集中性的时间/空间规律 |
| 缓存块 | Cache line / block | 缓存与主存间搬运的最小单位 |
| 直接映射 | Direct-mapped cache | 每组一行的缓存组织 |
| 组相联 | Set-associative cache | 每组 N 行的缓存组织 |
| 替换策略 | Replacement policy | 组满时选择牺牲块的规则 |
| 写回 | Write-back | 只写缓存、脏块替换时写回 |
| 平均访存时间 | AMAT | hit_time + miss_rate × miss_penalty |
| 页表 | Page table | VPN→PPN 的映射表 |
| TLB | Translation Lookaside Buffer | 页表项的高速缓存 |
| Belady 异常 | Belady's anomaly | 增页框反而增缺页的现象 |

## 实例 / Examples

下面是一个可配置组相联度与替换策略的 Python 缓存模拟器，附带 Belady 异常演示：

```python
#!/usr/bin/env python3
# examples/03-organization/memory/cache_sim.py
"""可配置缓存模拟器 + Belady 异常演示。"""

class Cache:
    def __init__(self, capacity=64, block_size=4, associativity=1,
                 replacement='LRU'):
        self.block_size = block_size
        self.associativity = associativity
        self.num_sets = capacity // (block_size * associativity)
        self.offset_bits = (block_size - 1).bit_length()
        self.index_bits = (self.num_sets - 1).bit_length() if self.num_sets > 1 else 0
        # 每组 associativity 个 entry：valid/tag/stamp
        self.sets = [
            [{'valid': False, 'tag': 0, 'stamp': 0} for _ in range(associativity)]
            for _ in range(self.num_sets)
        ]
        self.replacement = replacement
        self.tick = 0
        self.hits = 0
        self.misses = 0

    def _split(self, addr):
        offset = addr & ((1 << self.offset_bits) - 1)
        index = (addr >> self.offset_bits) & ((1 << self.index_bits) - 1) \
                if self.index_bits else 0
        tag = addr >> (self.offset_bits + self.index_bits)
        return tag, index

    def access(self, addr):
        self.tick += 1
        tag, index = self._split(addr)
        ways = self.sets[index]
        for w in ways:
            if w['valid'] and w['tag'] == tag:
                self.hits += 1
                if self.replacement == 'LRU':
                    w['stamp'] = self.tick   # LRU：记录最近访问时刻
                return 'H'
        self.misses += 1
        victim = self._select_victim(ways)
        victim['valid'] = True
        victim['tag'] = tag
        victim['stamp'] = self.tick         # 装入时刻（FIFO/LRU 通用）
        return 'M'

    def _select_victim(self, ways):
        if self.replacement == 'RANDOM':
            import random
            return random.choice(ways)
        # LRU 与 FIFO 都选 stamp 最小者：
        # LRU 的 stamp=最近访问，FIFO 的 stamp=装入顺序
        return min(ways, key=lambda w: w['stamp'])

    @property
    def hit_rate(self):
        return self.hits / (self.hits + self.misses)


def fifo_page_faults(refs, frames):
    """FIFO 页面替换的缺页次数（用于演示 Belady 异常）。"""
    queue, faults = [], 0
    for r in refs:
        if r not in queue:
            faults += 1
            if len(queue) == frames:
                queue.pop(0)        # 淘汰最早装入
            queue.append(r)
    return faults


if __name__ == '__main__':
    # 步长 64B（=缓存总容量 64B），使 0 与 64 映射到同一组：
    # 直接映射(assoc=1)互相踩踏，2 路及以上可同时容纳，命中率显著提升
    seq = [0, 64, 0, 64, 0, 64]
    for assoc in (1, 2, 4):
        c = Cache(capacity=64, block_size=4, associativity=assoc, replacement='LRU')
        for a in seq:
            c.access(a)
        print(f"assoc={assoc}: hits={c.hits} misses={c.misses} "
              f"hit_rate={c.hit_rate:.2%}")

    refs = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5]
    for frames in (3, 4):
        print(f"FIFO 页框数={frames}: 缺页 {fifo_page_faults(refs, frames)} 次")
```

运行方式：`python3 examples/03-organization/memory/cache_sim.py`

## 论文精读 / Paper Study

### 论文信息 / About
- 标题 / Title：A Study of Replacement Algorithms for a Virtual-Storage Computer
- 作者 / Authors：László A. Belady
- 发表 / Venue & Year：*IBM Systems Journal*, 1966

### 背景 / Background
虚拟存储时代来临后，"主存满了该淘汰哪一页"成为决定系统性能的关键。当时业界普遍凭直觉认为"给更多主存（页框）总不会更差"，Belady 用系统实验揭示这未必成立。

### 核心方法 / Key Ideas
论文在 IBM 的虚拟存储系统上，对随机、FIFO、LRU 等多种替换算法做大规模地址流实验，以缺页率为指标比较。最具影响的是发现 **FIFO 存在"分配更多页框反而缺页更多"的反直觉现象**（后人称 Belady 异常），并刻画了不会出现该现象的"栈式"替换算法族。

### 结论 / Conclusions
替换算法的优劣必须用真实访存序列衡量，而非直觉；增加资源并不单调改善性能。研究奠定了替换算法评估的实证方法论，也为后来"最优替换（OPT）"作为理论上界提供了参照。

### 对学习的启示 / Takeaways
学本章缓存时，务必亲手用模拟器复现 Belady 异常：同一序列在 FIFO 下 3 帧优于 4 帧。它告诉我们：评估缓存/页框的收益要看具体工作负载与替换策略，AMAT 与命中率都要结合序列实测，而非只看容量数字。

## 练习 / Exercises

1. （基础）设缓存容量 1 KB、块大小 16 B、4 路组相联，地址 32 位。写出 offset、index、tag 各自的位数。
2. （进阶）某程序 miss_rate=10%、hit_time=2 周期、miss_penalty=100 周期，求 AMAT；若把 miss_rate 降到 5%，AMAT 变为多少？说明哪个改进更划算。
3. （进阶）用本章模拟器把替换策略换成 FIFO，复现 Belady 异常的序列，并解释为什么 LRU 不会出现该异常。
4. （思考）write-back 相比 write-through 省下了什么？多核系统里 write-back 会引入什么新问题（联系缓存一致性）？

## 参考资料 / References

1. Belady, L. A. "A Study of Replacement Algorithms for a Virtual-Storage Computer." *IBM Systems Journal*, 1966.
2. Smith, A. J. "Cache Memories." *ACM Computing Surveys*, 1982.
3. Hennessy, J. L., & Patterson, D. A. *Computer Architecture: A Quantitative Approach, 6th ed.* Morgan Kaufmann.（教材，第 2 章与附录 B）
