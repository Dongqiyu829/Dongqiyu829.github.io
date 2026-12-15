# 按需讲解与自测

两个静态入口共用 `assets/guide-plus.js`。每次先返回本机检索结果或计算步骤。只在点击按钮时访问独立的 Cloudflare Worker，默认不联网生成，也不依赖登录。本地复制仅包含原回答与出处。生成草稿可能出错，原讲义始终可查。

## 边界与成本

- 输入固定为 `edition`、`key`、`lang`、`mode` 四个字段。标识对应某个公开段落或项目主题。Worker 拒绝其他字段、未发布内容、非本站浏览器来源和过期版本。页面不传问题、自己的数值、对话历史或凭据。所选条目会透露主题，网络请求会让 Cloudflare 看到来源 IP。
- 一个 SQLite Durable Object 先预留次数，再发起模型请求。IPv4 按出口地址，IPv6 按 /64，用带服务端密钥的每日摘要做计数。没有实名身份，同一网络可能共享额度，换网可能有单独额度。北京时间每天 8 点重置计数，下一次访问替换前一天的计数记录。命中缓存不占额度，达到 5 次后使用本地回答。已派发的失败请求也占一次。短时突发另有限制。
- 共享结果按资料版本、段落、语言、任务复用，最长 7 天。单条目同时最多生成一次，全局最多三次并发。出错后同条目暂缓 3 分钟。缓存只读公开材料生成的文本。页面内存可复用最近 12 项，清空或重载会移除它们。浏览器不会把草稿写入学习进度。
- 每日全站最多 96 次云端生成。单次提示最多 1220 个 UTF-8 字节，最多生成 220 tokens，关闭推理模式。模型和计费可查 [Gemma 4](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) 和 [Workers AI 价格](https://developers.cloudflare.com/workers-ai/platform/pricing/)。请求数上限不等同于账户账单上限，其他服务也可能使用同一账户的额度。
- 可选自有节点仅接收来自公开材料的固定填空任务，最多 30 次/日，一次只处理一项。节点只返回候选词序号，Worker 从原文取词。无配对或节点不在线时由云端处理。任务一旦派发，超时或答复无效直接回到本机，不重复扣第二次。浏览器不访问个人设备。
- `pause` 暂停在线讲解与自测，`resume` 恢复，`status` 只返回状态与汇总。站主可授权 20 分钟有效的设备指纹，或用 `enroll` 登记 24 小时有效的一次性随机邀请的 SHA-256。仅第一台注册成功的设备可用。邀请随注册原子消耗，之后只认设备自己的凭据。使用 `revoke` 可撤销。不要把邀请文件、私有下载地址、凭据或密钥放进静态网站、源码和日志。
- 已配对节点连接后可通过 `selfcheck` 请求一个固定的公开填空样例。站点验证回传的候选序号并标记本次连接，使用节点日预算，不影响网站访客的额度。录入配对成功不表示节点已在线，连接成功也不表示回环出题已通过。

## 发布与验收

1. 先更新公开资料版本。项目沿用 `assets/guide-data.json` 的 edition，课程沿用 manifest 的 release。运行 `node .github/course-qa/train.cjs`、`python .github/course-qa/build.py`，再以 `--check` 校验两者。版本或资料不同需重新部署 Worker，浏览器与服务不匹配时本机问答仍可用。
2. 运行测试。Worker 测试使用 Node 24、esbuild 和含 `convertV4MiniflareOptions` 的 Miniflare。浏览器测试复用课程 Playwright 启动器。本地 HTTP 根目录应为网站根目录。测试环境不需任何线上密钥。
3. 对已有 Worker 保留 `SERVER_KEY` 及 SQLite 迁移历史。新环境要单独配置高熵随机秘密。核对 `wrangler.jsonc` 的名称、AI 绑定、前端地址、两个页面 CSP 与 Worker 的生产来源。核对账户后从仓库根目录运行 `wrangler deploy --config .github/coach/wrangler.jsonc --keep-vars`。页面发布与 Worker 发布相互独立。

```sh
node --test .github/coach/worker.test.cjs
node .github/coach/browser.cjs http://127.0.0.1:8090/
node .github/coach/browser.cjs https://dongqiyu829.github.io/ --live
```

第二条使用真实浏览器并模拟服务响应，覆盖断网、限额、失败、重置和错配。最后一条才会请求生产服务，选用固定的公开逆序对例子，缓存未命中时消耗额度。生产验证不测试设备配对，不用模拟结果代替实机验收。
