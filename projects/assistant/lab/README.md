# Check the math · 动手验证计算结果

[Explore the 3D layouts](https://dongqiyu829.github.io/projects/assistant/lab/) · [Compare mixed-box layouts](https://dongqiyu829.github.io/projects/assistant/lab/#mixed) · [Try the braid examples](https://dongqiyu829.github.io/projects/assistant/lab/#knots) · [Assistant architecture](https://dongqiyu829.github.io/projects/assistant/)

This experiment connects my two numerical programs to the questions people can ask through my website. On 20 December 2026 I recorded solver outputs locally, independent of website availability. Each record contains only synthetic public inputs and numerical output. The browser can recheck the data without contacting the AI service.

## Run the checks

Open `index.html` with the adjacent scripts and stylesheet, or run the following from the repository root with Node.js. There are no package dependencies.

```sh
node projects/assistant/lab/verify.cjs
```

| Measurement | Result | What was compared |
| --- | ---: | --- |
| Distinct container shapes | 364 | All sorted integer triples from 5 to 16 inclusive |
| Valid placements attaining the exact count | 364 | C++ coordinates against a geometric check and an exact bound |
| Loose volume bounds | 321 | Whole-cube volume bound capped by stock, strictly above the optimum |
| Completely filled mixed loads | 9, 9, 84 of 84 | Two individual C++ policies and a browser subset DP on planar-cut instances |
| Distinct braid inputs | 72 | Every Laurent coefficient from Python against a JavaScript state sum |
| Smoothing states enumerated | 6,580 | Sum of 2 to the power of word length, once per input |
| Relations checked | 60 | Five variants compared with each of twelve starting words |

The test also includes negative controls for overlaps, out-of-bounds coordinates, malformed braid indices and one corrupted coefficient. The data files contain the C++ and Python outputs. The mixed-box DP runs fresh on the listed dimensions. Replaying the checks does not start either original program or load an AI model.

## Packing experiment

[Original C++ project](https://github.com/Dongqiyu829/3d-container-loading-optimization) · [Solver source used by the site](https://github.com/Dongqiyu829/3d-container-loading-optimization/blob/8fa40ed672990b001bff1a98b1fb020d90272305/Bin_packing_3D.cpp)

The local harness called the station's pinned C++ executable once per shape with the website’s `--machine-planar-inclusive` policy. Each case offered 24 identical cubes of side 5. It used the solver's numeric input protocol, with the first line `CONTAINER L W H`, then `BOX B0 G0 5 5 5 63` through `BOX B23 G0 5 5 5 63`, and a final `END`. Each box may be placed parallel to the axes. The original client checked the solver's full placement output. The published records retain the lower corners in returned order. Multiple optimal layouts can exist.

In `samples.js`, a packing record is `[[L,W,H], [[x,y,z], ...]]`. Sorting each triple avoids counting an axis permutation again. If the visitor changes the dimension order, the interface applies the same permutation to the coordinates. The independent checker verifies all boundaries and every pairwise intersection. Touching faces are allowed.

To prove the bound, assign each lower corner to the grid cell indexed by the three coordinates divided by 5 and rounded down. Two corners in one cell would be less than 5 apart on all three axes, forcing overlap. There are exactly floor(L/5) × floor(W/5) × floor(H/5) possible cells for allowable corners. The grid construction reaches this many positions. Cap the count at 24 because only 24 cubes are offered. Compare this to min(24, floor(LWH/125)). The proof permits real coordinates, although the sample records use integers.

This study concerns identical axis-aligned cubes. It makes no general optimality claim for mixed cargo, continuous rotations, weight limits or time-limited CP-SAT runs.

## Mixed boxes and subset dynamic programming

[Source and geometric checker](tilings.js) · [Recorded numerical inputs and C++ outputs](mixed.js)

The 10 × 9 × 8 bin has volume 720. Cut along its first axis at a, then cut the two parts on the second and third axes at b and c respectively. Use a = 2 through 8, b = 1 through 4 and c = 1 through 3. The 84 distinct stock lists each contain one box of each size below. These constructions admit exact tilings by design.

```text
A   a        b        8
B   a        9-b      8
C   10-a     9        c
D   10-a     9        8-c
```

I supplied the four dimensions in order, with IDs B0 to B3, groups G0 to G3 and orientation masks 63. The same C++ executable ran once per case under each of two policies. The station uses `--machine-planar-inclusive`. A separate offline run selected `--machine-geometry-first`. For the third solver, the browser receives just the bin dimensions and four box sizes. It has no access to the original cuts in the solve function.

Each record holds `[sizes, planarRows, geometryRows]`. Each placement row gives `[zeroBasedBoxID, x, y, z, length, width, height]` after rotation. The checker rejects repeated IDs, invalid rotations, overlapping interiors and protruding edges. Every filling result has a coordinate witness and reaches the bin-volume upper bound.

| Solver | Fully packed | Total packed volume out of 60,480 | Mean utilization |
| --- | ---: | ---: | ---: |
| Site greedy | 9/84 | 46,059 | 76.16% |
| Geometry first | 9/84 | 45,875 | 75.85% |
| Better volume of those two recorded runs per input | 9/84 | 46,059 | 76.16% |
| Subset DP | 84/84 | 60,480 | 100% |

The DP stores one placement for each feasible outer size of each subset of boxes. For every bipartition and every axis, it adds lengths along the joining axis and takes the larger size along the other two. States exceeding the bin are discarded. One witness is enough for a given subset and bounding size because all later joins treat the sublayout as a rectangular block. This is a slicing-layout algorithm. It can miss packings that require interlocking or non-slicing arrangements. No general comparison with the full desktop application or CP-SAT is implied.

The test script changes input order in all 24 ways for every case and also cycles dimensions. All 2,016 checks produced valid full tilings. Those are robustness checks on the same 84 cases, not additional instances. Case 32 uses (a,b,c) = (4,3,2). The site policy used 528 of 720 units and the DP used 720. The experiment leaves the deployed chat solver unchanged.

## Braid experiment

[Original Python project](https://github.com/Dongqiyu829/Calculator-of-Knots-and-Links) · [Temperley–Lieb implementation](https://github.com/Dongqiyu829/Calculator-of-Knots-and-Links/blob/cac0420934a0fa62e4f4d4119b9f2a22426ef1ca/src/invariants/temperley_lieb.py)

The pinned Python runner computed each reduced Jones polynomial in the project's q convention. A record is `[strandCount, signedWord, [[exponent, coefficient], ...]]`. Coefficients are integers in descending order of exponent, with zero entries omitted. Use the signed indices in the given order. Every sixth record starting at offset zero is a base example. Each group contains these six inputs, with n denoting the starting strand count, k = n − 1 and b the starting word.

1. The original word b.
2. The mirror obtained by reversing every sign without reversing the order.
3. The word b followed by k and −k.
4. The word −k, b, k.
5. The word b followed by n on n + 1 strands.
6. The word b followed by −n on n + 1 strands.

For each input, `checks.js` enumerates the two smoothings at every crossing. A disjoint-set structure counts components after all endpoints close. The expansion uses q raised to the sign of the crossing times the identity, minus the cup-cap smoothing. Each closed state with r loops contributes (q + q⁻¹) raised to r − 1. Finally multiply by q raised to −2 times the writhe. The implementation compares exact integer coefficients and checks the value at q = 1 against 2 raised to the number of link components minus one.

The mirror inverts q. Every other listed move preserves the normalized polynomial. Equal Jones polynomials alone do not prove that two knots are equivalent. Both implementations use the same mathematical convention. The browser's enumeration takes a different computational path from multiplying diagrams in the Python program. The interactive checker limits itself to at most ten crossings and five strands.

## Scope of the website measurements

Two public guest requests, one for eight cubes and one for the closure of B₂ [1,1,1], reached the laptop through the chat API. The website attributed them to the station. The client selected each calculator by rule. The numbers on the page are single successful POST timings, excluding preflight. One earlier preflight timed out. The observed 30.059-second recovery runs from detection of a heartbeat timeout to successful completion of a fresh website self-check. Network failure onset is unknown. These observations establish neither a service guarantee nor autonomous tool choice by Qwen.

## 中文简述

本次评测独立于访客聊天。装箱组核对了 364 种容器的实际坐标、边界、重叠和限定条件下的精确上界。混装组用直切构造 84 个四件样例，两种 C++ 贪心策略各有 9 个装满，浏览器子集动态规划全部装满。该样本族有利于可分割布局，不能外推到一般装箱。辫子组在网页中独立枚举 6,580 个平滑状态，逐项比对 Python 给出的 72 个约化 Jones 多项式，并检查 60 组变换关系。直接运行上面的 Node.js 命令即可复算记录。网页不需要配对、联网问答或模型下载。
