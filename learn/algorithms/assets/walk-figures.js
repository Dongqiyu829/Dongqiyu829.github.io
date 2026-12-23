// Small, deterministic figures for the worked examples. Each step also has a text equivalent.
// No student strings enter this renderer. The controls pass only a bounded index or a number.
(() => {
  "use strict";
  const sequence = n => Array.from({ length: n }, (_, i) => i);
  const cell = (value, style = "") => `<td class="${style}">${value}</td>`;
  const ribbon = (label, values, bright = [], warm = []) =>
    `<div class="walk-ribbon"><span>${label}</span><div>` +
    values.map((v, i) => `<b class="${warm.includes(i) ? "try" : bright.includes(i) ? "used" : ""}">${v}</b>`).join("") + "</div></div>";
  const diagram = (body, caption) => ({ body, caption });
  const tabulate = (heads, rows) => `<table><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>` +
    rows.map(([title, ...items]) => `<tr><th scope="row">${title}</th>${items.join("")}</tr>`).join("") + "</tbody></table>";
  const svg = (height, content) => `<svg viewBox="0 0 348 ${height}" aria-hidden="true" focusable="false">${content}</svg>`;
  const label = (x, y, text, cls = "") => `<text x="${x}" y="${y}" class="${cls}">${text}</text>`;
  const line = (x1, y1, x2, y2, cls = "") =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;

  // Edges end at the circle rather than at the node centre. Explicit arrowheads
  // also work when several printed snapshots of a graph are on the same page.
  function graph(nodes, edges, options = {}) {
    const { selected = "", active = "", names = {}, notes = {}, directed = true, height = 188 } = options;
    const strokes = [], weights = [];
    for (const [edge, state = "", weight, dx = 0, dy = 0] of edges) {
      const [a, b] = edge;
      const [x, y] = nodes[a], [u, v] = nodes[b];
      const angle = Math.atan2(v - y, u - x);
      const length = Math.hypot(v - y, u - x);
      const ends = directed || state === "back";
      strokes.push(`<g class="edge ${state}" transform="translate(${x} ${y}) rotate(${angle * 180 / Math.PI})">
        ${line(20, 0, length - (ends ? 28 : 20), 0)}
        ${ends ? `<path d="M${length - 21},0 l-${length < 85 ? 8 : 11},-6 v12 z"/>` : ""}
      </g>`);
      if (weight != null) weights.push(label((x + u) / 2 + dx, (y + v) / 2 + dy, weight, "weight " + state));
    }
    const dots = Object.entries(nodes).map(([id, [x, y]]) => {
      const state = active.includes(id) ? "try" : selected.includes(id) ? "used" : "";
      return `<g class="dot ${state}"><circle cx="${x}" cy="${y}" r="19"/>` +
        label(x, y, names[id] ?? id) + (notes[id] == null ? "" : label(x, y + 36, notes[id], "note")) + "</g>";
    });
    return svg(height, [...strokes, ...weights, ...dots].join(""));
  }

  function partition(step) {
    const raw = [7, 4, 1, 9, 4, 2, 3];
    if (!step) return diagram(ribbon("七张卡", raw, [], [1]), "抽到一个 4。另一个 4 该去哪里？");
    if (step <= 2) {
      const groups = [raw.filter(n => n < 4), raw.filter(n => n === 4), raw.filter(n => n > 4)];
      return diagram(groups.map((g, i) => ribbon(["小于 4", "等于 4", "大于 4"][i], g,
        i === 2 && step === 2 ? [0, 1] : [], i === 1 ? [0, 1] : [])).join(""),
        step === 1 ? "先看各组有几张。第 6 名会在哪一组？" : "前两组占了 3+2 个名次。保留右组，找第 1 小。");
    }
    return diagram(step === 3 ? ribbon("第 1 小", [7, 9], [0], [1]) : ribbon("留下", [7], [0]),
      step === 3 ? "改用 9 分区，只有 7 在它的左边。" : "原来的第 6 小，就是最后这张 7。");
  }

  function heap(step) {
    const values = [[2,5,3,9,8,7], [7,5,3,9,8], [3,5,7,9,8], [3,5,7,9,8,1], [1,5,3,9,8,7]][step];
    const points = [[174,24],[90,100],[258,100],[40,176],[140,176],[208,176]];
    const nodes = Object.fromEntries(values.map((_, i) => [i, points[i]]));
    const edges = values.slice(1).map((_, i) => [String(Math.floor(i/2)) + (i+1)]);
    return diagram(graph(nodes, edges, {
      selected: ["0", "2", "02", "2", "025"][step], active: ["5", "0", "", "5", ""][step],
      directed: false, height: 232, names: values, notes: sequence(values.length).map(i => "["+i+"]")
    }), ["圆内是值，下方是数组下标。取走 2 后，用末尾的 7 补位。",
      "根 7 违反堆序。把 3 提到根，才能同时不大于 5 和 7。",
      "7 现在是叶子。5 排在 7 左边并非堆的要求。",
      "新值 1 在下标 5。沿着下标 5、2、0 检查父子关系。",
      "这三格的值发生变化。下标沿树向上走，数组无需整体重排。"][step]);
  }

  function union(step) {
    const parents = ["ABCDE", "AACCE", "AAACE", "AAAAE", "AAAAA"][step];
    const roads = ["", "AB CD", "AB BC CD", "AB BC CD", "AB BC CD DE"][step].split(" ");
    const nodes = Object.fromEntries([..."ABCDE"].map((v,i) => [v, [34 + i * 70, 31]]));
    const edges = ["AB","BC","CD","DE"].filter(e => roads.includes(e)).map(e => [e,"used"]);
    return diagram(graph(nodes, edges, {height:65, directed:false}) +
      tabulate(["城市", ..."ABCDE"], [["上级", ...[...parents].map((x,i) => cell(x, step && parents[i] !== ["ABCDE","AACCE","AAACE","AAAAE"][step-1][i] ? "try" : ""))]]),
      ["图画实际道路，表记查询时的上级。最初每个点都指向自己。",
       "两条路连接两对点。表中 B 查 A，D 查 C。",
       "接 BC 时，改的是 C 的上级。现在从 D 查到 A 要走两步。",
       "道路图与上一步相同。D 的上级从 C 改成 A，但没有新路 AD。",
       "新路是 DE。E 查表时可以直接找到 A。"][step]);
  }

  function schedule(data, end, kept, rejected, caption) {
    const unit = 276 / end;
    const grid = sequence(end+1).map(i => line(46+i*unit, 34, 46+i*unit, 34+data.length*31,"grid") +
      label(46+i*unit, 16, i, "note")).join("");
    const bars = data.map(([name, start, stop], i) => {
      const x=46+start*unit, y=49+31*i, w=unit*(stop-start);
      const state = kept.includes(name) ? "used" : rejected.includes(name) ? "try" : "";
      return label(19, y, name) + `<g class="bar ${state}">
        <rect x="${x}" y="${y-9}" width="${w}" height="18" rx="4"/>
        <circle cx="${x}" cy="${y}" r="4"/><circle cx="${x+w}" cy="${y}" r="4" class="end"/>
      </g>`;
    }).join("");
    return diagram(svg(44+data.length*31, grid+bars), caption);
  }
  function stair(step) {
    const cost = [0,4,1,2,6,1], best = [0,4,1,3,7,4];
    const current = Math.min(5,step+1);
    const row = (data, isBest) => data.map((x,i) => {
      const cls = step===5 ? ([0,2,3,5].includes(i) ? "used" : "") :
        i === current ? "try" : (isBest && i < current && i >= current-2 ? "used" : "");
      return cell(isBest && i>current ? "·" : x, cls);
    });
    return diagram(tabulate(["级",0,1,2,3,4,5], [["落脚",...row(cost,false)],["累计",...row(best,true)]]),
      step === 5 ? "沿前驱倒着找，选中第 0、2、3、5 级。只把这些格的落脚费相加。" :
        step ? "用前两格的较小累计值，加上本级落脚费。橙色是正在填的列。" : "起点免费。第 1 级的累计值直接取落脚费，圆点表示还没算。");
  }
  function weighted(step) {
    const selected = ["","A","AB","C","CD","CD"][step];
    const chart = schedule([["A",0,2],["B",2,4],["C",0,4],["D",4,6]],6,selected,"",
      selected ? "当前最优日程选 "+[...selected].join("、")+"。各行用同一条时间轴。" : "还没考虑任何活动。空前缀的收益为 0。");
    chart.body += tabulate(["前缀","空","A","B","C","D"],[
      ["收益",cell("—"),cell(2),cell(2),cell(7),cell(3)],
      ["F", ...[0,2,4,7,10].map((x,i) => cell(i>step?"·":x, i===step?"try":""))]
    ]);
    return chart;
  }
  function stringTables(x, y) {
    const L = [], E = [];
    for (let i=0; i<=x.length; i++) {
      L.push([]); E.push([]);
      for (let j=0; j<=y.length; j++) {
        const same = x[i-1]===y[j-1];
        L[i][j]=!i||!j ? 0 : same ? L[i-1][j-1]+1 : Math.max(L[i-1][j],L[i][j-1]);
        E[i][j]=!i||!j ? i+j : Math.min(E[i-1][j]+1,E[i][j-1]+1,E[i-1][j-1]+Number(!same));
      }
    }
    return {L,E};
  }

  function stringTrace(step) {
    const {L, E}=stringTables("CAT","CUT");
    const r = Math.min(3,step-1);
    const matrix = (name, rows) => tabulate([name,"空","C","CU","CUT"], rows.map((row,i) =>
      [["空","C","CA","CAT"][i], ...row.map((value,j) => {
        const show=step>0 && (j===0 || i<=r);
        let cls="";
        if (i===r && j===r) cls="try";
        else if (r>0 && (r===2 || name==="E") && ((i===r-1&&j===r)||(i===r&&j===r-1))) cls="used";
        else if (r>0 && (r!==2 || name==="E") && i===r-1 && j===r-1) cls="used";
        return cell(show ? value : "·",cls);
      })]));
    return diagram('<div class="walk-tables">'+matrix("L",L)+matrix("E",E)+'</div>',
      ["横向读 Y，纵向读 X。「空」是长度为 0 的前缀，圆点表示未填。",
       "第一行和第一列是边界。空串变成 CUT 要插入 3 次，公共长度却是 0。",
       "看 C 与 C。青色格提供候选，橙色格是这一轮重点。L 取左上加 1，E 可免费保留 C。",
       "看 CA 与 CU。L 看上和左，取 max(1,1)。E 也看左上，取 min(1+1,1+1,0+1)。",
       "看 CAT 与 CUT。L 的左上加 1，E 的左上加 0，两个末尾 T 的作用不同。",
       "右下角给出两题的答案。留下 CT 得 2，替换 A 得 1。"][step]);
  }

  const diamond = {A:[38,92], B:[170,32], C:[170,152], D:[308,92]};
  function dfs(step) {
    const selected=["","D","BD","BCD","ABCD"][step];
    const active=["AB","AB","A","A",""][step];
    const exits=["","D","DB","DBC","DBCA"][step];
    const edges=["AB","AC","CB","BD"].map(e =>
      [e, (e==="CB" && step===3) ? "back" :
        (e==="AB" || (e==="BD" && step>=1) || (e==="AC" && step>=3)) ? "used" : ""]);
    return diagram(graph(diamond, edges, {selected, active}) +
      ribbon("调用中",active ? [...active] : ["空"],[],sequence(active.length)) +
      ribbon("退出表",exits ? [...exits] : ["空"],sequence(exits.length)),
      ["橙色点还在调用中，完成的点会进入下方的退出表。",
       "D 退出，但 B 还没退出。刚走过的边是 B→D。",
       "B 已完成，轮到 A 考虑另一个邻居 C。",
       "虚线 C→B 指向已经退出的 B。这一次不构成环。",
       "从右往左读退出表，验证每条箭头都从较早的任务指向较晚的任务。"][step]);
  }

  function components(step) {
    const positions={A:[22,34], B:[98,34], C:[174,34], D:[250,34], E:[326,34]};
    // Two-way arrows with two heads are rendered as one shaft per direction.
    const bridges=step<2 ? ["BC","DE"] : ["CB","ED"];
    return diagram(graph(positions,[["AB","used"],["BA","used"],["CD","used"],["DC","used"],
      ...bridges.map(edge=>[edge, "back"])], {height:86,selected:["","","AB","ABCD","ABCDE"][step],
      notes:step===1 ? {A:10,B:9,C:8,D:7,E:6} : {} }),
      ["原图。双箭头可以往返，虚线是两条单向边。第一遍沿 A 到 E 走到底。",
       "原图。点下方为退出时刻，先退出 E，最后退出 A。",
       "反图。只把箭头反向，跨组时只能向左。从 A 只能新访问 A、B。",
       "反图。C 能去的 B 已分组，停在边界。本次只新增 C、D。",
       "反图。D 已分组，E 单独一组。"][step]);
  }

  const weightedEdges = [["sa",4,0,-14],["sb",1,0,14],["ba",2,20,0],["at",1,0,-14],["bt",6,0,14]];
  function shortest(step, w=2, variable=false) {
    const cost=Math.min(4,1+w);
    const via = w<3;
    const records=[[0,"∞","∞","∞"],[0,4,1,"∞"],[0,cost,1,7],[0,cost,1,cost+1],[0,cost,1,cost+1]];
    const path = ["","sa sb",via?"sb ba bt":"sa sb bt",via?"sb ba at":"sa sb at",via?"sb ba at":"sa at"][step];
    const edges=weightedEdges.map(([e,n,x,y])=>[e,path.split(" ").includes(e)?"used":
      variable && (e==="ba" || e==="sb") && w===3 ? "back":"",e==="ba"?w:n,x,y]);
    const selected=["","s","sb","sba","sbat"][step];
    const nodes={s:diamond.A,a:diamond.B,b:diamond.C,t:diamond.D};
    return diagram(graph(nodes,edges,{selected}) + tabulate(["点","s","a","b","t"],[
      ["距离",...records[step].map((n,i) => cell(n,selected.includes("sabt"[i])?"used":""))]]),
      variable ? (w===3?"到 a 可以直走，也可以沿虚线经 b，两条路都花 4。最后共用 a→t。":"加粗边是一条最短路。") :
        ["边旁写的是走这一步的代价，表里写的是从 s 出发的总路长。",
         "实心点已定案。加粗边记录目前的来路，a 与 b 都还可能变化。",
         "从 b 到 a 比直接到 a 便宜。到 t 虽有了候选 7，仍然不能停。",
         "经 a 更新 t 的来路。只有 t 还没定案。",
         "实心点都已定案。加粗边只保留从 s 到 t 的最短路。"][step]);
  }

  function spanning(step) {
    const selected = ["AB","AB BC","AB BC CD","CD AB","CD AB BC"][step].split(" ");
    const nodes = {A:[45,95], B:[174,30], C:[174,160], D:[303,95]};
    const edges=[["AB",2,0,-15],["AC",5,0,15],["BC",4,19,0],["CD",1,0,15],["BD",6,0,-15]].map(([e,n,dx,dy])=>
      [e,selected.includes(e)?"used":"",n,dx,dy]);
    return diagram(graph(nodes,edges,{height:192,selected:selected.join(""),directed:false}),
      ["Prim 从 A 出发。加粗的是已选的 AB。CD 虽然便宜，暂时接不上。",
       "Prim 再接 BC，当前树里有 A、B、C。",
       "Prim 选 CD，全部接通。总成本 7。",
       "另起一轮 Kruskal。先接 CD 再接 AB，图上是两棵独立的树。",
       "Kruskal 用 BC 连起两组。选边顺序变了，总成本仍为 7。"][step]);
  }

  function flow(step, matching=false) {
    // a,b are on the left, x,y on the right. The capstone reuses the same graph
    // with different labels. Orange dashes ALWAYS mean "cancel ax", never a real pipe.
    const nodes={s:[29,94],a:[121,35],b:[121,153],x:[227,35],y:[227,153],t:[319,94]};
    const names=matching ? {a:"x",b:"y",x:"u",y:"v"} : {};
    const state=matching?[0,1,2,4][step]:step;
    const routes=[[],["sa","ax","xt"],["sb","bx","ay","yt"],["sa","ay","yt","sb","bx","xt"]];
    const edges=["sa","sb","ax","ay","bx","xt","yt"].map(e =>
      e==="ax" && state===2 ? ["xa","back"] : [e,routes[Math.min(3,state)].includes(e)?"used":""]);
    const desc = matching ?
      ["空心点间的箭头是允许的方向，每个位置只能占用一次。",
       "加粗边送了 1。中间的 x→u 用掉一位同学和一个任务。",
       "只看本次的调整路线。沿虚线 u→x 撤回 x→u，其他加粗边各增加 1。",
       "读真实流的中间两条加粗边，得到 x—v、y—u。"] :
      ["细箭头是原边，每条容量 1。中间两条斜边相交处没有顶点。",
       "加粗边各送 1。x→t 满了。现在 b 只能去 x，接下来怎么调整？",
       "只画本次增广的动作。沿 s→b→x，虚线 x→a 撤回 1，再走 a→y→t。其余原边不变。",
       "回到原图。加粗边流量为 1，细边为 0。看 a→x 的变化，x→t 没有重复累加。",
       "沿加粗边分别追踪两条路。s 的两个出口都已占用，达到上界。"];
    return diagram(graph(nodes,edges,{names}),desc[step]);
  }

  function linear(step) {
    const x = a => 62+38*a, y = b => 265-38*b;
    let chart = "";
    for (let i=0;i<=6;i++) {
      chart += line(x(0),y(i),x(6),y(i),"grid")+line(x(i),y(0),x(i),y(6),"grid");
      if(i<=5)chart+=label(x(i),y(0)+18,i,"note");
      if(i>0)chart+=label(x(0)-18,y(i),i,"note");
    }
    chart += line(x(0),y(0),x(6),y(0))+line(x(0),y(0),x(0),y(6))+
      label(x(6),y(0)+18,"x")+label(x(0),y(6)-20,"y");
    if (step>0) {
      chart+=`<polygon class="region" points="${[[0,0],[4,0],[2,2],[0,4]].map(([a,b])=>x(a)+","+y(b)).join(" ")}"/>`;
      chart+=line(x(0),y(4),x(4),y(0),"used")+line(x(0),y(6),x(3),y(0),"used");
    }
    if(step===3)chart+=line(x(0),y(5),x(10/3),y(0),"back");
    if(step>=2)chart+=`<circle cx="${x(2)}" cy="${y(2)}" r="6" class="focus-point"/>`+label(x(2)+39,y(2)-10,"(2,2)");
    return diagram(svg(300,chart),
      ["先标出两个产量，横轴甲，纵轴乙。只考虑第一象限和坐标轴。",
       "两条线分别经过纵轴上的 4 和 6。阴影连同边界满足全部限制。",
       "交点 (2,2) 恰好用完两项资源。代入目标得到 10。",
       "虚线是利润等于 10 的所有点。可行域碰到它，却不能越过它。"][step]);
  }

  function picture(n,i) {
    switch (n) {
      case 7: return partition(i);
      case 8: return heap(i);
      case 9: return union(i);
      case 10: return schedule([["A",0,6],["B",1,3],["C",2,5],["D",3,5],["E",5,7]],7,
        ["","B","BD","BDE","BDE"][i],["","","C","CA","CA"][i],
        ["同一水平位置代表同一时刻。实心端点算占用，空心端点不占。",
         "选 B。它在时刻 3 结束，房间可以立即交给下一场。",
         "跳过 C，选择 D。B 的空心端与 D 的实心端都在 3，不冲突。",
         "A 与已经排好的日程冲突，E 能接上。实色条是选中的活动。",
         "只读实色条 B、D、E，首尾相接的三场恰好可行。"][i]);
      case 11: return schedule([["A",0,4],["B",4,8],...(i?[["X",3,5]]:[])],8,
        i===1?"X":"AB",i===1?"AB":i?"X":"",
        ["A 和 B 恰好在时刻 4 交接，空心端不占用。",
         "如果先选实色的 X，上下两场都会受影响。",
         "看 X 跨过时刻 4 的左右两段。只压住一侧还不够。",
         "实色的 A、B 一起能办两场，换成 X 只剩一场。",
         "若把 A 换成 X，B 还没等到 X 结束就必须开始。"][i]);
      case 12: return stair(i);
      case 13: return weighted(i);
      case 14: return stringTrace(i);
      case 15: return dfs(i);
      case 16: return components(i);
      case 17: return shortest(i);
      case 18: return spanning(i);
      case 19: return flow(i);
      case 20: return diagram(ribbon("有序名次",[1,2,3,4,5],[1,3],[[4],[0],[1],[2]][i]),
        ["橙色为这次主元 5。关注的 2 和 4 都在它左侧。",
         "主元 1 也在两端之外。接下来比较两种不同的选择。",
         "分支一选到端点 2。它必须与同组的 4 比较。",
         "分支二改选中间的 3。两端从此分家。"][i]);
      case 21: return diagram(graph({a:[40,38],b:[130,38],c:[218,38],d:[308,38]},
        [["ab",i===2?"used":""],["bc"],["cd",i===2?"used":""]],
        {height:80,directed:false,selected:i===0?"ac":i===1?"bd":"",active:i===3?"ac":""}),
        ["先选 a、c。没有边把这两个实心点直接连在一起。",
         "改选 b、d。每条边都碰到至少一个实心点。",
         "两条加粗边没有公共端点。一个顶点不可能同时盖住它们。",
         "橙色两点是独立集，空心两点是覆盖。取补集可从任一方得到另一方。"][i]);
      case 22: return i<2 ? diagram(graph({a:[64,36],c:[175,36],b:[285,36],d:[175,108]},
        [["ca",i===0?"used":""],["cb"],["cd"]],{height:140,directed:false,selected:i===0?"ca":"c"}),
        i===0?"算法同时选中 c 和 a。每条边都已经有一个端点入选。":"只选中心 c 已经足够，空集却不行。") :
        diagram(tabulate(["元素",1,2,3,4,5,6],
          [[1,2,3,4],[1,2,5],[3,4,6]].map((nums,j) =>
            ["ABC"[j],...sequence(6).map(k=>nums.includes(k+1)?cell("✓",(i===2)===(j===0)?"used":""):cell("·"))])),
        i===2?"第 1 行一次盖 4 个，但第 5、6 列要分别补。":"只看第 2、3 行，六列全有勾。B 与 C 足够。");
      case 23: return linear(i);
      case 24: return flow(i,true);
    }
  }

  function render(host, view) {
    host.innerHTML = view.body;
    const caption=document.createElement("figcaption");
    caption.textContent=view.caption;
    host.append(caption);
  }

  // These are deliberately separate from the fixed example. A new slider setting
  // must never change a diagram while leaving the adjacent handwritten step stale.
  function variable(kind,value) {
    if (kind==="distance") return shortest(4,value,true);
    if (kind==="profit") return diagram(
      ribbon("A+B 与 C",["4 元",value+" 元"],value>=4 ? (value===4?[0,1]:[1]) : [0]),
      "实色是接 D 前的最佳选择。D 可以接在任一方案之后。");
    if (kind==="compare") return diagram(ribbon("候选主元",sequence(value).map(x=>x+1),[0,value-1]),
      "实色是两个端点。最先成为主元的若是其中之一，这对数就会直接比较。");
    if (kind==="rank") return diagram(ribbon("名次",[1,2,3,4,5,6,7],
      value<=3?[0,1,2]:value<=5?[3,4]:[5,6],[value-1]),
      "橙色是目标名次。小于 4 占前三名，等于 4 占两名，其余是右组。");
  }

  if (typeof document === "undefined") {
    if (typeof module !== "undefined") module.exports = {picture,variable,stringTables};
  } else {
    window.CourseWalk = {picture, variable, render};
  }
})();
