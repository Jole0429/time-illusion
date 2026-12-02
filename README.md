# 时间错觉：谁更早？

纯前端历史年代鉴定小游戏 · 原生 TypeScript + Vite + 现代 CSS · 竖屏优先。

## 启动

推荐 Node.js 20.19+ / 22.12+（本次使用 Node 24）。

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

开发与预览地址以终端实际输出为准。Web 部署时只需发布 `dist/` 中的静态文件；相对资源路径已配置。常规构建入口 `dist/index.html` 需要 HTTP 服务。

如果是从压缩包解压出来的，直接双击项目根目录的 `play-offline.html` 即可试玩，不需要终端。源码仓库可在构建后执行 `node scripts/make-standalone.mjs play-offline.html` 重新生成。该文件内嵌题库、样式与脚本，不请求外部资源；本地文件的成绩存储是否跨打开保留由浏览器策略决定。

## 线上地址与重新发布

- 线上：<https://jole0429.github.io/time-illusion/>（仓库 `main` 存源码，`gh-pages` 存构建产物）
- 改完代码重新发布：`bash scripts/deploy-pages.sh`（自动 build、刷新单文件版、推送 gh-pages，约 1 分钟生效）


## 工程结构

```text
time-illusion-game/
├── index.html
├── package.json / package-lock.json
├── tsconfig.json / tsconfig.test.json
├── vite.config.ts
├── public/
│   ├── favicon.svg
│   └── audio/README.md
├── src/
│   ├── main.ts
│   ├── assets/styles.css
│   ├── config/
│   │   ├── gameRules.ts
│   │   └── adUnits.ts
│   ├── core/
│   │   ├── types.ts
│   │   ├── Algorithm.ts
│   │   ├── GameState.ts
│   │   └── Storage.ts
│   ├── data/events.json
│   ├── platform/
│   │   ├── AdService.ts
│   │   └── Bridge.ts
│   ├── ui/
│   │   ├── CardComponent.ts
│   │   ├── PosterGenerator.ts
│   │   ├── PresentationClock.ts
│   │   └── Views.ts
│   └── utils/SoundFX.ts
├── scripts/make-standalone.mjs
└── tests/
```

以用户最后给出的目录为准：events.json 即核心题库（早先称 database.json）；AdService 实现 AdAdapter 契约；Views/CardComponent 对应 Renderer；PosterGenerator 对应 CanvasPoster。

## 模块边界

- core 完全不依赖 DOM、浏览器、微信或抖音 API。时钟和随机源由入口注入，可做确定性单元测试。
- data 内置 150 条历史档案，含唯一 ID、名称、整数年份、分类、偏差标签、线索、揭秘文案；起源有争议时使用有明确锚点的事件（专利、开业、发表、首次公开展示等）。少数古代事件注明约数。
- main.ts 串联输入、渲染、持久化、广告回调和计时器。
- platform 负责 Web/tt/wx 探测和能力桥接。空广告位 ID 时不请求广告。
- ui 只渲染状态，动作经 main 路由给 GameState；海报生成独立。

## 配对规则

| 当前连胜 | 年份差 | 跨分类 | 偏差标签 |
|---|---|---|---|
| 0–3 | 100–500 | 不强制 | 随机 |
| 4–8 | 15–80 | 强制 | 与 A 不同的标签拥有 3 倍采样权重 |
| 9–15 | 5–20 | 强制 | 随机 |
| 16+ | 1–5 | 不强制 | 随机 |

答对后 B 变为下一轮 A；近 50 个已出现的事件 ID 不再作为新事件抽取。A 的承接并不算重新抽题。若当前 A 无匹配事件，则重新选一个满足全部规则且不在队列中的 A；如果全库也无法配对，正常结算，绝不悄悄扩大窗口或生成同年题。跨公元前/公元时计算年份差会跳过不存在的公元 0 年。

每日挑战使用本地日历的 YYYYMMDD 整数作为 Mulberry32 随机种子。相同代码版本、相同日期和相同答题/续关路径会得到相同序列。

## 状态机

IDLE → PLAYING → REVEALING → PLAYING / REVIVING / GAMEOVER。
每题 8 秒，采用单调时钟 deadline 计算，即使浏览器降频仍保证时间准确；答错或超时扣除生命，用户可阅读揭秘后继续。每题可查看一次免费年代提示，只在提示弹窗打开期间暂停答题时钟。连胜达到 3 且尚未续关时，答错或超时后可以选择一次续关，保留当前累计正确数（有续关的记录属于游戏成绩而非无失误严格连胜）；其他情况直接结算。结算报告显示造成失败的两张卡及其实际年份差；正常耗尽题目时不显示阵亡档案。

本地保存历史最佳、每日最佳、震动设置及未来专题解锁字段。音效由 Web Audio 合成，静音设定使用独立本地存储键，不改变原有存档结构。没有服务端排行、网络请求或个人信息收集。

## 小游戏接入注意事项

本版本完整支持 Web，并预留 tt/wx 适配层，但不是已经能直接提交到小游戏商店的原生包。

1. 正式商店版本需要小游戏项目配置、账户审核及相应 SDK 环境。
2. 现有 DOM 渲染器换成小游戏 Canvas 渲染器（原生小游戏环境通常不提供浏览器 DOM）；core/data 直接复用。保持 GameState API 不变。
3. Bridge.ts 已检测 window.tt / window.wx 及 globalThis 上的 API，提供存储、震动、分享及窗口高度入口。录像接口可新增于 Bridge，不应进入核心层。
4. AdService.ts 封装奖励视频和插屏；Web 仅使用可取消的 5 秒模拟弹窗。真实广告默认未配置，按平台规则完成合规评估后配置 adUnits.ts（正式审核前务必真机测试，包括用户取消、广告失败及回调）。
5. Canvas 海报为 Web 的 1080×1920 PNG；原生端应将生成与保存改为平台 Canvas/临时图片文件能力，处理保存权限提示。

## 题库编辑原则

直接维护 src/data/events.json。年份必须是非零整数，id 唯一，分类及偏差标签只能取类型定义中的枚举。添加事件时明确所指里程碑，避免把某项技术的首个专利、首次公开展示、正式上市混称为“发明”。

核查起点（用于后续题库逐条审校及平台联调）：

- 牛津大学官方历史：https://www.ox.ac.uk/about/organisation/history
- 抖音奖励视频关闭回调：https://developer.open-douyin.com/docs/resource/zh-CN/mini-app/develop/api/open-interface/ads/rewarded-video/onClose
- 微信小游戏官方文档：https://developers.weixin.qq.com/minigame/dev/

本项目的历史文案为游戏编辑稿，发布前建议逐条补充对应一手来源。
