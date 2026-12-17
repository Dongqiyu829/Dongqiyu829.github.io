/* English summaries are keyed to the same cited passages as the Chinese reader. */
(() => {
  "use strict";
  const en = {
    "a01/binary-cost":
      "After k comparisons, at most ⌊n/2ᵏ⌋ positions remain. For n≥1, ⌊log₂ n⌋+1 comparisons suffice. Iterative binary search uses O(1) extra space.",
    "a02/19":
      "Big O gives an upper bound, Ω a lower bound. A Θ bound needs both with the same growth rate. For example n is O(n²) but grows too slowly to be Θ(n²).",
    "a06/8":
      "Keep each item in its original half. A left item always had an earlier index than a right item. Sorting within each half preserves that fact and lets the merge count the cross pairs.",
    "a17/18":
      "With adjacency lists and a binary heap supporting decrease-key, Dijkstra takes O((V+E) log(V+1)) time. Scanning for the minimum instead takes O(V²+E).",
    "l12/36":
      "The least-squares prediction p=Xθ must be closest to y in the column space. If the residual y−p still had a component in that space, moving p along it would reduce the error. Therefore Xᵀ(y−p)=0.",
    "a01/13":
      "Binary search uses sorted order. If the middle value is too small, every value to its left is too small as well. One comparison can rule out half of the remaining positions.",
    "a01/23":
      "For lower_bound, everything before lo is below the target. Everything from hi onward reaches it. Both statements must survive every update.",
    "a01/25":
      "Each iteration shrinks the unresolved interval. When lo and hi meet, the invariant identifies the first valid position or the array length.",
    "a01/26":
      "Try [1,2] with target 3. On the interval [1,2), mid is 1. Setting lo = mid keeps the same interval forever. Since a[mid] is too small, advance to mid + 1.",
    "a01/29":
      "If a[mid] is already at least x, mid might be the first qualifying position. Set hi = mid. If it falls short, discard mid as well and set lo = mid + 1.",
    "a01/47":
      "lower_bound finds the first value ≥ x. upper_bound finds the first value > x. On a sorted array the difference in indices counts copies of x.",
    "a02/10":
      "Each unordered pair of positions is checked once. Add (n−1) + (n−2) + … + 1. Pairing that sum with its reverse gives n(n−1)/2 comparisons.",
    "a03/linear-work":
      "If the inner costs double from 1 up to M, their sum is 2M−1. For M ≤ n < 2M, the last term exceeds n/2 and the total is below 2n. These nested loops take Θ(n) work.",
    "a04/5":
      "Split the input in half. Sort each half recursively, then repeatedly take the smaller front value. A list of zero or one item is already sorted.",
    "a04/level-sum":
      "With n a power of two, each merge level writes n elements in total. There are log₂ n such levels. Their sum is Θ(n log n), and the same order holds with uneven last splits.",
    "a04/53":
      "A merge needs temporary storage for its output. In this implementation the peak auxiliary space is Θ(n). The stack is only Θ(log n) deep.",
    "a04/57":
      "If both heads are equal, take the left one first. It occurred earlier in the original array, so equal items keep their relative order.",
    "a05/master-cost":
      "At depth d in T(n)=aT(n/b)+f(n), there are aᵈ nodes doing f(n/bᵈ) local work each. Compare their product across levels, then include the leaves.",
    "a05/15":
      "For fixed integers a ≥ 1 and b ≥ 2 with n=bᵏ and constant leaf cost, the number of leaves is aᵏ = n^(log_b a). Compare the other work with this scale and check the theorem’s conditions.",
    "a06/3": "An inversion is a pair of indices i < j with a[i] > a[j]. Equal values contribute nothing.",
    "a06/12":
      "The halves are sorted. If the first remaining left value exceeds the first right value, every remaining left value exceeds it too. Add the number of remaining left items and take the right item.",
    "a06/14":
      "Only a strict decrease counts. At a tie, take the left item first and add zero. Every right item still waiting is at least that large.",
    "a07/select-rank":
      "Partition into values below, equal to and above a pivot. The requested rank selects one group. If you go right, subtract the sizes of the first two groups.",
    "a07/18":
      "Quickselect follows just the partition containing the desired rank. With uniform random pivots it takes expected Θ(n) time, though consistently extreme pivots can still cause quadratic work.",
    "a08/11":
      "A priority queue specifies operations such as insert and extract-min. A binary heap is one way to implement this interface.",
    "a09/11":
      "Union–Find maintains disjoint sets. Find follows parent pointers to the root. Path compression links visited nodes directly to that root for later queries.",
    "a10/12":
      "For the maximum number of non-overlapping intervals, repeatedly take the compatible one that ends first. This leaves as much time as possible for the rest.",
    "a11/shortest":
      "Take [0,4), [4,8) and [3,5). Choosing the shortest interval blocks both longer ones, although the longer two can coexist.",
    "a12/12":
      "Dynamic programming stores what the future needs from past decisions. On the staircase, one state can store the best cost of reaching a given step.",
    "a13/15":
      "Sort jobs by finish time. Compare skipping job j with taking it plus the best revenue up to its last compatible predecessor p(j).",
    "a14/13":
      "For the longest common subsequence, matching final characters extend the previous diagonal by one. Otherwise drop one final character and take the better result.",
    "a15/15":
      "On a directed acyclic graph, reverse the DFS finishing order. For every edge u → v, v finishes before u, so u appears earlier in the reversed list.",
    "a16/12":
      "Run DFS to record finishing times. On the graph with all edges reversed, start searches in decreasing order of those times. Each new search recovers one strongly connected component.",
    "a17/12":
      "Dijkstra assumes nonnegative weights. Start with distance zero at the source and infinity elsewhere. Repeatedly settle the smallest tentative distance, then relax its outgoing edges.",
    "a17/16":
      "With nonnegative weights, a shortest path cannot get cheaper after its first unsettled vertex. The minimum tentative distance is therefore safe to finalize.",
    "a17/19":
      "Even an acyclic graph can break Dijkstra. A later negative edge can improve a distance that the algorithm already finalized. Ruling out negative cycles alone is insufficient.",
    "a17/22":
      "Take s → a with cost 2, s → b with cost 5 and b → a with cost −4. Settling a at 2 misses the cheaper two-edge route costing 1.",
    "a17/edge-shift":
      "Adding 4 to every edge costs a k-edge path an extra 4k. A direct path costing 2 becomes 6, while a detour costing 5−4=1 becomes 9+0=9. Their order reverses.",
    "a18/11":
      "A minimum spanning tree connects all vertices in a connected undirected graph without cycles and minimizes total edge weight. Its paths need not minimize travel distance from one source.",
    "a19/12":
      "A residual edge lets you increase flow by the unused capacity. Its reverse lets you cancel up to the flow already sent, so later paths can repair earlier choices.",
    "a20/17":
      "With distinct keys and uniformly random pivots, quicksort has expected Θ(n log n) work. Repeatedly picking the smallest element leaves groups of size n−1, n−2, …, for Θ(n²) work.",
    "a20/11":
      "Quicksort partitions around a pivot and sorts both sides. One way to think about uniform random pivots is to give the distinct items a random priority order and use the earliest remaining item in each subproblem.",
    "a21/12":
      "Reduce a known NP-complete problem A to B in polynomial time, preserving yes and no answers. This proves B is NP-hard. To claim NP-completeness you must also show B is in NP.",
    "a22/10":
      "For a minimization problem a ρ-approximation gives a feasible answer costing at most ρ times the optimum on every valid instance.",
    "a23/10":
      "Linear programming optimizes a linear objective subject to linear constraints. Define the variables, units and ranges before translating each limit into a constraint.",
    "a24/13":
      "Connect the source to the left vertices, allowed pairs across the two sides, then the right vertices to the sink. Unit capacities let an integral maximum flow encode a maximum matching.",
    "l00/28":
      "A row 0=0 adds no restriction. First check for contradictions in the other rows. If none exist, free variables determine whether there are multiple solutions.",
    "l01/9": "A linear combination au + bv scales each vector by its coefficient and adds the results.",
    "l02/15":
      "A nonempty subset of a real vector space is a subspace if adding any two members and multiplying any member by a real scalar keep you inside it.",
    "l03/27":
      "Spanning means every target in the space is reachable. Independence means no redundant directions. A basis gives both, so every vector has unique coordinates.",
    "l04/13":
      "Entry (i,j) of AB is the dot product of row i of A and column j of B. Their lengths must agree, so the inner dimensions must match.",
    "l04/15":
      "AB applies B first, then A. Switching the order can move even the first basis vector to a different point. The lesson gives outputs (2,1) and (3,1).",
    "l04t/1":
      "The trace of a square matrix is the sum of its main diagonal entries. In a 2 × 2 matrix, add the upper left and lower right entries.",
    "l06/kernel":
      "The kernel (null space) of a linear map T is the set of inputs that map to zero. Project (x,y) onto (x,0). The output is zero exactly when x = 0, so the entire y-axis is the kernel.",
    "l06/11":
      "Rank is the dimension of the column space, the space of possible outputs. The null space collects all inputs x satisfying Ax = 0.",
    "l06/15":
      "A square matrix is invertible exactly when its null space contains only zero. If Ax = Ay, then A(x−y)=0, which forces x=y when there is no nonzero null vector.",
    "l07/9":
      "For a 2 × 2 matrix, the determinant gives the signed area of the transformed unit square. Its magnitude gives the area scale.",
    "l07/10":
      "Swapping the two columns reverses orientation, multiplying the determinant by −1 while preserving ordinary area.",
    "l07/11":
      "A negative determinant reverses orientation. For example, −3 means the unit square becomes a shape of area 3. A zero determinant collapses the area.",
    "l07/16":
      "For rows [a,b] and [c,d] the determinant is ad − bc. In two dimensions it is the signed area of the parallelogram spanned by the columns.",
    "l08/23":
      "Project u onto the line spanned by nonzero v. Write the closest point as αv. Making u−αv perpendicular to v gives α = (u·v)/(v·v).",
    "l08/30":
      "Two nonzero orthogonal vectors are independent. The converse fails. The vectors (2,1) and (1,2) are independent, yet their dot product is 4.",
    "l09/27":
      "A real inner product is symmetric and linear in each argument. A nonzero vector must have a strictly positive inner product with itself.",
    "l05/1":
      "A linear transformation preserves sums and scaling. For all vectors u,v and scalars c, T(u+v)=T(u)+T(v) and T(cu)=cT(u).",
    "k/94":
      "The same value of an invariant need not identify a link. For example the lesson’s second-derivative test gives the same value for the Whitehead link and the two-component unlink, yet the links are different.",
    "l07/inverse-formula":
      "For a 2 × 2 matrix with rows [a,b] and [c,d], check that ad − bc is nonzero. Then divide each entry of [[d,−b],[−c,a]] by ad − bc to find the inverse.",
    "l04/1":
      "A matrix is a rectangular table of numbers. Read the row count first, then the column count. For [[2,1],[1,2]] there are two of each. Its first column is (2,1).",
    "l10/real-roots":
      "A real matrix can have complex eigenvalues. A quarter turn [[0,−1],[1,0]] has characteristic equation λ²+1=0. No nonzero real vector stays on its original line.",
    "l10/16":
      "A negative eigenvalue reverses the direction of an eigenvector. The length scales by the absolute value, so −2 doubles the length and −1/2 halves it.",
    "l10/47":
      "A real symmetric matrix has real eigenvalues and an orthonormal eigenbasis. Negative eigenvalues are allowed. For instance, the diagonal matrix with entries 1 and −1 is symmetric.",
    "l11/28":
      "A real symmetric matrix [[a,b],[b,d]] is positive definite exactly when a > 0 and ad−b² > 0. The determinant alone does not fix the sign.",
    "l10/12":
      "A nonzero eigenvector satisfies Av = λv. The transformation scales it by the eigenvalue λ. A negative λ reverses direction and zero maps the vector to zero.",
    "l10/15":
      "The zero vector would satisfy Av = λv for every λ, so it cannot identify a special direction. A zero eigenvalue is allowed if some nonzero vector maps to zero.",
    "l10/21":
      "For Av = λv to have a nonzero vector, A−λI must be singular. Solve det(A−λI) = 0 for the eigenvalues.",
    "l11/14":
      "For a real symmetric matrix A, positive definiteness means xᵀAx > 0 for every nonzero x. At zero every quadratic form vanishes.",
    "l11/39":
      "Positive eigenvalues suffice for real symmetric matrices. For [[1,2],[0,1]], both eigenvalues are 1 but xᵀAx vanishes at the nonzero vector (1,−1).",
    "l12/6":
      "SVD finds orthonormal input and output directions such that Avᵢ = σᵢuᵢ. The σᵢ are nonnegative stretch factors. The two sets of directions can differ.",
    "l13/16":
      "A Jordan block is a scalar diagonal plus a nilpotent part N. In a block of size two, N² = 0. Larger blocks need not have this property.",
    "k/7":
      "A knot is a closed loop in space. You may stretch and bend it without cutting or passing it through itself. A simple circle represents the unknot.",
    "k/8": "A link consists of disjoint closed curves in space. Each closed curve is one component.",
    "k/11":
      "For two oriented components, sum the signs of the crossings between different components and divide by two.",
    "k/14":
      "A zero linking number does not guarantee a split link. Both the Whitehead link and two separated circles have linking number zero, but the Whitehead link is not split.",
    "k/38":
      "Different second derivatives at 1 rule out equality of the polynomials. Equal second derivatives alone cannot prove equality. Adding (x−1)³ preserves all the derivatives through order two at 1.",
    "k/88":
      "This simplified second-derivative test assumes an oriented two-component link with linking number zero in the lesson’s normalization. Check those conditions before using it.",
  };

  // Two sources require an actual comparison, even when both notes are available on their own.
  const comparisons = {
    "a01/47 a01/4": en["a01/47"],
    "a01/29 a01/19": en["a01/29"],
    "a04/5 a20/11":
      "Merge sort splits by position, sorts both halves, then merges. Quicksort partitions by value first, so the pivot’s rank determines the sizes of the two sides.",
    "a04/level-sum a20/17":
      "Merge sort halves the input and takes Θ(n log n) time. With distinct elements and uniform random pivots, quicksort takes Θ(n log n) in expectation. Consistently extreme pivots can cost Θ(n²).",
    "a07/18 a20/17":
      "With distinct values and uniform random pivots, Quickselect follows just one side and takes expected Θ(n) time. Quicksort processes both sides and takes expected Θ(n log n). Each can take Θ(n²) in the worst case.",
    "a13/profit a13/15":
      "In weighted scheduling, finishing first can block a more valuable job. Dynamic programming compares the best profit with the current job against the best profit without it.",
    "a18/12 a17/12":
      "Dijkstra compares whole path lengths from the source. Prim compares the cost of one edge joining the growing tree to a new vertex. Kruskal also compares individual edges, joining separate components.",
    "l02/12 l05/4":
      "A linear map must preserve addition and scaling. Sending zero to zero is only a first check. For T(x,y)=(x²,y), T(2,0)=(4,0) while 2T(1,0)=(2,0).",
    "l04t/1 l07/9":
      "In two dimensions, the trace adds the two diagonal entries. The determinant measures signed area. For the identity matrix, they are 2 and 1 respectively.",
    "l08/30 l08/29": en["l08/30"],
    "l11/39 l11/21": en["l11/39"],
    "l11/17 l10/15":
      "An eigenvalue of zero gives a nonzero v with Av=0. Then vᵀAv=0, ruling out both positive and negative definiteness.",
    "l12/6 l10/12":
      "Eigenvectors must stay on the same line, and an eigenvalue can be negative. Singular values measure nonnegative stretch factors. The corresponding output direction can change, even into a space of another dimension.",
  };
  function summary(result) {
    if (result.bridge) return comparisons[result.key + " " + result.more.key];
    return en[result.key];
  }

  // Preserve the exact values returned by the course calculators.
  function worked(example) {
    const { result, steps, ref } = example;
    const value = result
      .replace("没有实特征值，复根为 ", "No real eigenvalues. Complex roots: ")
      .replace("特征值为 ", "Eigenvalues: ")
      .replace(" 和 ", " and ")
      .replace("（重根）", " (repeated)")
      .replace("不可逆，秩为 ", "Singular, rank ")
      .replace("可逆，秩为 ", "Invertible, rank ")
      .replace("投影向量为 ", "Projection: ")
      .replace("行列式为 ", "Determinant: ")
      .replace("迹为 ", "Trace: ")
      .replaceAll(" 返回 ", " → ")
      .replace("，upper_bound", ", upper_bound")
      .replace("符号决定方向，绝对值决定长度倍数", "The sign gives the direction and the magnitude scales length")
      .replace(/^共有 (\d+) 个逆序对$/, (_, n) => n + " inversion" + (n === "1" ? "" : "s"))
      .replace(/^内层共执行 (\d+) 次$/, "$1 inner iterations")
      .replace("这个实对称矩阵是", "")
      .replace("零矩阵，同时半正定和半负定", "Zero matrix, both positive and negative semidefinite")
      .replace("半正定，但不满足严格正定", "Positive semidefinite, singular")
      .replace("半负定，但不满足严格负定", "Negative semidefinite, singular")
      .replace("正定", "Positive definite")
      .replace("负定", "Negative definite")
      .replace("不定", "Indefinite")
      .replace("这个数组不满足二分搜索的有序前提", "The array is not sorted")
      .replace("零向量不能指定直线方向", "The zero vector cannot define a line");
    const arithmetic = steps
      .filter((s) => /^(迹|行列式) =/.test(s))
      .map((s) => s.replace("行列式", "det").replace("迹", "tr").replace("。", ""));
    if (ref === "a01/29" || ref === "a01/47") {
      const indexes = [...result.matchAll(/返回 (\d+)/g)].map((m) => +m[1]);
      if (indexes.length === 2) {
        arithmetic.push(
          en["a01/47"],
          "Equal values occupy [" + indexes.join(", ") + "). Count = " + (indexes[1] - indexes[0]) + "."
        );
      } else {
        arithmetic.push(
          "Start at index zero. " + (ref === "a01/47" ? "Find the first value > x." : "Find the first value ≥ x.")
        );
        for (const step of steps.slice(1, -1))
          arithmetic.push(
            step
              .replaceAll("，", ", ")
              .replace("越过 mid, ", "skip mid, ")
              .replace("保留 mid 作为候选, ", "keep mid, ")
              .replace("。", ".")
          );
        arithmetic.push(
          "lo = hi = " +
            indexes[0] +
            (/返回数组长度/.test(steps.at(-1))
              ? ". No element qualifies. Return the array length."
              : ". This is the first qualifying index.")
        );
      }
    }
    if (ref === "a05/master-cost") {
      const ratio = steps[2].match(/(\d+\/\d+) ([<=>]) 1/);
      const base = steps[0].match(/n=(\d+)\^k/);
      if (ratio && base)
        arithmetic.push(
          "Assume n=" + base[1] + "^k and T(1)=Θ(1). " + en[ref],
          "The ratio of successive internal level costs is " +
            ratio[0] +
            ". " +
            (ratio[2] === "<"
              ? "The geometric sum is dominated by the root."
              : ratio[2] === ">"
                ? "Most of the work is near the leaves."
                : "All internal levels cost the same. Multiply by the depth k.")
        );
    }
    if (ref === "l10/12") {
      arithmetic.push("For a nonzero eigenvector, Av = λv and ‖Av‖ = |λ| ‖v‖.");
      for (const step of steps.slice(1)) {
        const label = step.split(" 时")[0];
        const [n, d = 1] = label.slice(2).split("/").map(Number);
        arithmetic.push(
          label +
            (n === 0
              ? " maps v to zero."
              : (n < 0 ? " reverses" : " preserves") +
                " the direction and " +
                (Math.abs(n) === d
                  ? "preserves the length."
                  : "scales the length by " + label.slice(2).replace(/^[+-]/, "") + "."))
        );
      }
    }
    if (ref === "l10/21")
      arithmetic.push(
        steps[2]
          .replace("令 det(A−λI)=0，即 ", "Solve ")
          .replace("。判别式为 ", ". Discriminant: ")
          .replace("，代入求根公式。", "")
      );
    if (ref === "l06/15" && steps[1].includes("逆矩阵为 "))
      arithmetic.push("Inverse: " + steps[1].split("逆矩阵为 ")[1].replace("。", ""));
    if (ref === "l07/16")
      arithmetic.push("Area of the transformed unit square: " + Math.abs(+result.split(" ").at(-1)));
    if (ref === "a06/12") {
      arithmetic.push("Use zero-based indices. Count pairs i < j only when a[i] > a[j].");
      const pairs = steps[0].match(/\(\d+, \d+\)/g);
      if (pairs) arithmetic.push("First qualifying pairs: " + pairs.join(", ") + ".");
      if (steps.length > 1) {
        const parts = steps[2].match(/跨区间共 (\d+) 对，加上两半内部的 (\d+) 对，得到 (\d+)/);
        if (parts)
          arithmetic.push(
            "Across the split: " + parts[1] + ". Inside both halves: " + parts[2] + ". Together: " + parts[3] + "."
          );
        arithmetic.push(en[ref]);
      }
    }
    if (ref === "l08/23") arithmetic.push(steps[0].slice(2).replace(/[，。]/g, "  "), en[ref]);
    if (ref === "l08/28") arithmetic.push("Choose a nonzero direction so the denominator v·v is positive.");
    if (ref === "l11/32")
      arithmetic.push(
        "For a symmetric 2 × 2 matrix, use the trace and determinant to check the sum and product of its two real eigenvalues."
      );
    if (ref === "a03/17")
      arithmetic.push(
        "Starting at 1, double after each round.",
        steps[1].split("。")[0].replace("第一次就不满足循环条件", "No iteration meets the loop condition")
      );
    if (!arithmetic.length && en[ref]) arithmetic.push(en[ref]);
    return { result: value, steps: arithmetic.length ? arithmetic : steps };
  }
  // Course titles and headings are supplied by the existing allowlisted reader.
  // Cache per reader so a new edition cannot inherit the previous edition’s anchors.
  const catalogs = new WeakMap();
  function lookup(reader, input) {
    const clean = (s) =>
      s
        .normalize("NFKC")
        .toLowerCase()
        .replace(/\s+/g, "")
        .replace(/[?!。]+$/, "");
    if (!catalogs.has(reader)) {
      const keys = new Map();
      for (const page of reader.pages.values()) keys.set(clean(page.title), page.id + "/" + page.start);
      for (const row of reader.items.values()) keys.set(clean(row.topic), row.key);
      catalogs.set(reader, keys);
    }
    return catalogs.get(reader).get(clean(input));
  }
  // Outside a named project, a close match in the notes can outweigh inherited
  // project context. Keep course labels or several distinct low-frequency terms.
  function prefer(reader, q, allowRanking = true) {
    if (lookup(reader, q)) return true;
    if (!allowRanking) return false;
    if (
      /项目|操作系统|验证|安装|布局|软件|计算器|程序|朝向|样本|装载|求解|辫子|r 矩阵|jones|配置|下载|界面|热启动|张量积|数据集|多项式.*算错/i.test(
        q
      )
    )
      return false;
    const top = reader.rank(q)[0];
    return !!top && (top.labelWeight >= 3 || (top.real >= 2 && top.score >= 16.5));
  }
  function ask(reader, input, previous) {
    const exact = lookup(reader, input);
    if (exact && reader.items.has(exact))
      return [{ key: exact, question: input, primary: reader.items.get(exact) }];
    const q = input
      .normalize("NFKC")
      .toLowerCase()
      .replace(
        /^(?:请|能否|可以)?(?:给我|帮我)?(?:介绍|看看|讲讲|讲解|打开|学|复习|回顾)(?:一下)?(?=(?:算法|线代|线性代数|第))/,
        ""
      )
      .replace(/第([零一二两三四五六七八九十]{1,3})(?=[课节讲])/, (match, s) => {
        const n = (c) => "零一二三四五六七八九".indexOf(c);
        if (!/^(?:[一二]?十[一二三四五六七八九]?|[零一二两三四五六七八九])$/.test(s)) return match;
        const [a, b] = s.replace("两", "二").split("十");
        return "第" + (b == null ? n(a) : 10 * (n(a) || 1) + n(b));
      });
    let request = input,
      key;
    const prior = previous?.primary?.page;
    if (
      prior &&
      q.length < 64 &&
      /^(?:i want to practice|where (?:can i |do i )?(?:learn|study|read|find|see)(?: about)? (?:it|this|more|the original|that)|which lesson(?: is this in)?|(?:这|那|这个|它|可以|我|能|应该|在|要|是){0,6}(?:第?哪(?:一)?[课节讲]|哪儿看|哪里学|在哪学|在哪一课|哪里讲|出处|原文|讲义|链接|练习|做题)(?:学|有|说|讲|的|里|可以学|练习|呢|啊|吗|看){0,4}|source|practice|exercises?)[?.!。]*$/.test(
        q
      )
    )
      return [{ ...previous, question: input, practiceOnly: true }];
    const numerical = /\[|λ\s*=|t\s*\(n\)\s*=|n\s*=\s*\d|\([-0-9]+,/.test(q);
    const single = !/[?？;；]\s*\S/.test(q);
    if (!numerical && single) {
      if (previous?.input?.includes("[[")) {
        const math = q
          .replace(
            /^(?:and |the |what about |what is |is it |is this |is that |the matrix |its |how about |what's |what about the |can you find |how do i get |这个矩阵的|是|那么?|上面那[个组]|再算|再求|它的|同一个矩阵|还有|能否|求|看看|刚才的|前面的|前面那个|用刚才的|用这个|矩阵|的|再)+/g,
            ""
          )
          .replace(
            /(?: please| of it| of that| of this matrix|一下|是多少|呢|怎么算|是啥|吗|如何|多少|[?!.。 ])+$/g,
            ""
          );
        const names = {
          eigenvalues: "特征值",
          eigenvalue: "特征值",
          determinant: "行列式",
          trace: "迹",
          rank: "秩",
          inverse: "逆矩阵",
          invertible: "可逆",
          det: "行列式",
          "positive definite": "正定",
          "positive semidefinite": "半正定",
        };
        if (Object.hasOwn(names, math)) request = names[math];
        else if (/^(行列式|迹|特征值|秩|可逆|求逆|逆矩阵|正定|半正定)$/.test(math)) request = math;
      }
      if (
        /(?:same (?:knot|link)|同痕|同一个结|相同的结|结相同|同一个链环)/.test(q) &&
        /(?:invariant|polynomial|不变量|多项式|二阶)/.test(q)
      )
        key = "k/94";
      else if (
        /what is (?:an? )?knot\b|什么是(?:平凡)?结[?。!]*$|(?:what is an? )?(?:trivial knot|unknot)|什么是纽结|平凡结是|^结是/.test(
          q
        )
      )
        key = "k/7";
      else if (/what is (?:an? )?link\b|什么是链环/.test(q)) key = "k/8";
      else if (/whitehead|(?:linking number|lk|缠绕数|链环数|连环数).*(?:split|separat|zero|0|零|分开)/.test(q))
        key = "k/14";
      else if (/linking number|缠绕数|连环数/.test(q)) key = "k/11";
      else if (/polynomial.*(?:same|equal)|(?:二阶|多项式).*(?:相等|一样)/.test(q)) key = "k/38";
      else if (
        /(?:shortest path|dijkstra|edge|边权|所有边).*(?:shift|same constant|add|increase|加相同)|add.*(?:weights?|edges?)/.test(
          q
        )
      )
        request = "给所有边加同一个常数";
      else if (
        /dijkstra.*(?:non[ -]?negative|非负)|why.*dijkstra.*work/.test(q) &&
        !/(?:^| )negative (?:edges?|weight)/.test(q)
      )
        key = "a17/16";
      else if (/(?:dijkstra|shortest path).*(?:negative|below zero)|(?:negative|below zero).*dijkstra/.test(q))
        request = "Dijkstra 负边";
      else if (/^(?:can i ask about|explain|tell me about) dijkstra[?.!]*$/.test(q)) key = "a17/12";
      else if (
        /dijkstra.*(?:example|反例|wrong|fail)/.test(q) ||
        (/反例|counterexample/.test(q) && prior === "a17")
      )
        key = "a17/22";
      else if (
        /(?:equal|ties|duplicates?|相同|相等|重复|一样)/.test(q) &&
        (/inversions?|逆序/.test(q) || prior === "a06") &&
        !/矩阵|matrix|eigen/.test(q)
      )
        request = "逆序对相等算吗";
      else if (/(?:merg|一次|加速).*(inversions?|逆序)|inversion.*(?:sort|merg)/.test(q))
        request = "如何用归并一次数多个逆序对";
      else if (
        /快排|快速排序|quick[ -]?sort/.test(q) &&
        /分治|分成两|两边.*递归|divide.and.conquer|partition around|sort both sides/.test(q) &&
        !/归并|选择|merg|select|区别|比较|时间|复杂度|complexity/.test(q)
      )
        key = "a20/11";
      else if (/quick[ -]?sort.*(?:time|work|n log n|nlogn|expected|worst)/.test(q) && !/merg|select/.test(q))
        key = "a20/17";
      else if (/quick[ -]?select.*(?:algorithm|work)/.test(q) && !/sort/.test(q)) key = "a07/select-rank";
      else if (/merg.*(?:stable|stability)/.test(q)) key = "a04/57";
      else if (/merg.*(?:space|memory)/.test(q)) key = "a04/53";
      else if (/merg.*(?:cost|time|log|level)/.test(q)) key = "a04/level-sum";
      else if (/recursi(?:on|ve) tree|recurrence tree/.test(q) && !/merg|inversion|归并/.test(q))
        key = "a05/master-cost";
      else if (/shortest (?:job|interval|activity)|最短.*(?:活动|区间)|贪心为什么不一定最优/.test(q))
        key = "a11/shortest";
      else if (/dijkstra.*(?:time complexity|running time)/.test(q)) key = "a17/18";
      else if (/binary search.*(?:time complexity|running time|space complexity|log n)/.test(q))
        key = "a01/binary-cost";
      else if (/binary search.*(?:sorted|sort\b)|二分.*(?:有序|排序)/.test(q)) key = "a01/13";
      else if (/binary search.*(?:loop|invariant)|二分.*(?:不会错过|凭什么|不漏)/.test(q)) key = "a01/23";
      else if (/^explain binary search[?!]*$/.test(q)) key = "a01/13";
      else if (
        /(?:zero vector|零向量|0向量).*(?:eigenvector|特征向量)|(?:eigenvector|特征向量).*(?:zero vector|零向量|0向量)|(?:为什么|为何)0不能[当是]特征向量/.test(
          q
        )
      )
        key = "l10/15";
      else if (
        /symmetric.*negative eigenvalue|对称矩阵.*负特征值/.test(q) &&
        !/正定|definite|nonnegative|非负/.test(q)
      )
        key = "l10/47";
      else if (/negative eigenval|负特征值/.test(q) && !/definite|正定|非负|nonnegative/.test(q)) key = "l10/16";
      else if (/^what is (?:a )?matrix[?!.]*$/.test(q)) key = "l04/1";
      else if (/negative determinant|determinant.*negative/.test(q)) key = "l07/11";
      else if (/(?:calculate|compute|find)(?: the| a)? determinant/.test(q) && !/trace/.test(q)) key = "l07/16";
      else if (/swap.*columns?|switch.*columns?/.test(q) && /determinant|area/.test(q)) key = "l07/10";
      else if (/positiv.*eigenvalue|eigenvalue.*positiv/.test(q) && /definite/.test(q))
        request = "特征值全正就正定吗";
      else if (/linearly independent.*orthogonal|orthogonal.*independent/.test(q)) key = "l08/30";
      else if (/matri.*(?:commute|order matter)|(?:commute|order matter).*matri/.test(q)) key = "l04/15";
      else if (/multiply.*matri|multiplication.*matri/.test(q)) key = "l04/13";
      else if (/^(?:why|why is that|how come|show me an example|example|explain more)[.?]*$/.test(q))
        request = "为什么";
      else if (
        /^(?:an? )?(?:comp\s*3711h?|算法(?:课程|课)?|线代|线性代数|linear algebra|algorithms?)?\s*(?:lesson|第)\s*\d{1,2}t?\s*(?:节|课|讲|[?.])*\s*$/i.test(
          q
        )
      ) {
        const code =
          (/线代|线性代数|linear algebra/.test(q) ? "l" : "a") +
          q.match(/(?:lesson|第)\s*(\d{1,2}t?)/)[1].replace(/^(\d)(t?)$/, "0$1$2");
        if (reader.pages.has(code)) key = code + "/" + reader.pages.get(code).start;
        else return [{ question: input }];
      }
    }
    if (key && reader.items.has(key)) return [{ key, question: input, primary: reader.items.get(key) }];
    // Preserve arithmetic symbols including superscripts, and leave multi-part requests to the reader.
    const results = reader.ask(request, { previous });
    if (numerical)
      for (const row of results)
        if (row.help) {
          row.needsInput = true;
          row.englishHelp =
            "Check the input and request one operation at a time. Try eigenvalues of [[2,1],[1,2]], or inversions in [2,2,1].";
        }
    return results;
  }
  const api = { en, ask, worked, summary, lookup, prefer };
  if (typeof module !== "undefined") module.exports = api;
  else window.guideCourses = api;
})();
