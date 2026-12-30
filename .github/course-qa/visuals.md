# Learning Studio 互动实验验收

[实验索引](../../learn/experiments.html)按课程、课号、关键词检索，链接直接进入讲义。实验用原有课程页面和相对路径，学生的答题和播放状态只存在当前页面内。算法第 08B 是第 08 课的补充阅读。线代复习、工程选读和所有新实验都不参与完成计数。

## 改一个实验

1. 实验正文放在唯一的 `[data-studio]` 容器中。`[data-stage]` 保持空白，供脚本挂载。手算题、提示、解析使用静态 HTML，关闭脚本仍能读。保留原课的锚点、页末导航、完成按钮和已保存的进度键。
2. 先加载 `learn/algorithms/assets/visual.js`，再加载本课模型。两者均用 `defer` 保持执行顺序。模型中的 `knobs` 声明预设和步长，`run` 返回图、公式、说明和可验证的帧数据。`predict` 根据相同参数产生预测问题、答案、提示、理由和揭示帧。修改参数后上一题的答案和推演应清空。
3. 课堂计算的代价与画图用的快照分开分析。测试可枚举小输入，避免把演示直接当成上界证明。添加实验时一并更新索引、案例计数、测试中的独立参考算法及纸笔题答案。
4. 在仓库根目录更新算法页脚本版本、课程问答的引用段落与检索。这两个生成器也有只读检查模式。

```sh
node learn/algorithms/scripts/prepare-site.cjs
python -B .github/course-qa/build.py
node learn/algorithms/scripts/prepare-site.cjs --check
python -B .github/course-qa/build.py --check
node --test .github/course-qa/check.cjs .github/course-qa/visual-math.test.cjs
```

## 浏览器

与站内其他课程测试相同，使用已安装的 Node、Playwright 和 Edge。可通过 `COURSE_BROWSER_CHANNEL=chrome` 切换浏览器。下面以 4289 为例，服务地址应指向含 `learn/` 的站点根目录。并发跑四个视口时应使用足够大的连接队列，脚本或样式请求失败会计入问题。

```sh
node .github/course-qa/visual-layout.cjs
node .github/course-qa/visual-browser.cjs
node .github/course-qa/visual-browser.cjs http://127.0.0.1:4289/
node .github/course-qa/visual-navigation.cjs http://127.0.0.1:4289/
```

- `visual-layout.cjs` 加载真实实验样式，逐组生成所有静态帧，量取 SVG 边界、文字与节点宽度、标签之间重叠。可在命令末尾加 JSON 输出路径。
- `visual-browser.cjs` 无地址时直接读取 HTML 文件，在浏览器中核对控件、坐标点选、触屏滚动、帧内容、键盘、预测、重试与讲解。默认四门课各有一个定时播放检查，其余多帧实验检查播放与暂停。设置环境变量 `STUDIO_TIMERS=all` 可以等待每个多帧演示实际推进。也可设置 `STUDIO_KEY=^erase$` 或 `STUDIO_WIDTHS=390,320` 定位问题。
- `visual-navigation.cjs` 从首页开始，点击所有目录入口，核对实验锚点、固定导航遮挡、核心进度和无脚本纸笔版。两项浏览器脚本均可在 URL 后加 JSON 输出路径。浏览器自动化使用独立上下文，触屏为模拟输入。
- 发布前再检查 `learn/algorithms/scripts/check-site.cjs`、原课程测试、`browser.cjs`、`reading-browser.cjs` 和首页的 `guide-browser.cjs`。涉及本地网络测试时显式指定本地 URL。
- 安装 Playwright 的 WebKit 后，设置 `STUDIO_ENGINE=webkit` 重跑 `visual-browser.cjs`，核对轻触后坐标确实变化。页面滑动测试通过 Chromium 的触控协议执行，滑过图形时参数应保持原值。另用 `node .github/course-qa/progress-browser.cjs http://127.0.0.1:4289/` 在本地延迟脚本，检查完成按钮从不可用到可用的过程。
