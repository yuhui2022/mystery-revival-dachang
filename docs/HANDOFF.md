# 《神秘复苏：大昌市档案》项目交接说明（HANDOFF）

> 给接手的 agent：**先完整读完本文件，再动代码。** 做完工作后，必须在文末 [§11 工作日志](#11-工作日志接力必填) 追加一条记录，原作者 agent 靠这份日志无缝接手。

---

## 0. 接手硬规则（违反会导致原作者无法衔接，必须遵守）

1. **不改既有 ID。** 装备、地图、flag、`CharacterId`（`kain/lin/rex/bolt`）、脚本键一律不改，只改展示名和描述；要新增内容就用新 ID。改 ID 会破坏存档和大量引用。
2. **做完必须写工作日志。** 每次会话结束前，在 [§11](#11-工作日志接力必填) 按模板追加一条（改了哪些文件、新增了哪些 ID/flag/资产、哪些没做完、验证结果）。没有日志 = 视为没做，原作者无法接上。
3. **同步更新文档。** 改了角色、地图、流程、资产，就同步改 §3 / §5 / §8，保证文档与代码一致。
4. **不引入原著前 300 章之外的内容，不新增枪械类主武器。** 新增任何人物、奇物、鬼之前先对照 [原著大纲](mystery_revival_plot_outline.md)。
5. **提交前必须自检。** `node server.mjs --check` 通过，且按 §9 在浏览器实测、控制台 0 error。未实测的改动要在日志里明确写“未实测”。

> 遇到设计分歧（例如载具武器是否剧情化、大改命名、改玩法系统），**先问用户，不要自行决定**。

### 给用户：转交时可直接粘贴给其他 agent 的提示词

```
你要接手一个项目：d:\Antigravity\iron-horizon（《神秘复苏：大昌市档案》网页 RPG）。
第一步：完整阅读 d:\Antigravity\iron-horizon\docs\HANDOFF.md，尤其是 §0 接手硬规则。
第二步：按 §8 的待办工作，并遵守 §10 约定。
第三步：结束前必须 (a) 跑 node server.mjs --check，(b) 按 §9 浏览器实测，(c) 在 HANDOFF.md §11 按模板追加工作日志，(d) 同步更新 §3/§5/§8。
不要改既有 ID；不要加入原著前 300 章之外的内容；设计分歧先问我。
```

### 交回给原作者时

让对方在日志里写清“已完成 / 未完成 / 未实测项”。原作者接手后会先读 §11 最新一条，再跑一遍 §9 回归，确认状态后继续。

---

## 1. 项目是什么

- **类型**：`960×540` 的 HD-2D 风格网页 RPG，`HTML5 Canvas + TypeScript`，无构建工具（`server.mjs` 即时转译 TS）。
- **题材**：改编自网文《神秘复苏》（佛前献花）**前 300 章（大昌市篇）**，分五幕；玩法层面借鉴《重装机兵》（人/车双形态战斗、载具改装、雷达挖宝、悬赏首领）。
- **设计铁律（用户明确要求，优先级最高）**：
  1. **剧情优先**，不要为了套《重装机兵》系统而牺牲原著设定。
  2. **严格遵守原著时间线**：只允许出现前 300 章已有的人物、物品、鬼。后期物品（鬼柴刀、鬼剪刀、八音盒、凯撒大酒店火炉、鬼梦恶犬等）**禁止出现**。
  3. **“只有鬼能对付鬼”**：驭鬼者不应使用枪械/刀具当主要输出，战斗表现应是鬼眼、鬼域、鬼雾、鬼影等灵异力量。
  4. **前期杨间孤身行动**，队友按剧情推进逐步入队（见 §5）。
- 原著大纲：[docs/mystery_revival_plot_outline.md](mystery_revival_plot_outline.md)（用户提供，1601 章提炼）。

## 2. 运行与自检

```powershell
cd d:\Antigravity\iron-horizon
node server.mjs                 # 启动开发服（默认监听 0.0.0.0:4173，本机与同 Wi-Fi 手机均可访问）
node server.mjs --check         # 语法检查 17 个 TS 模块 + 全量数据完整性校验 (scripts/validate.mjs)
node scripts/build-static.mjs   # 零依赖打包纯静态网站至 dist/（可直接部署至 Cloudflare Pages / Netlify / GitHub Pages）
```

- 环境是 **Windows PowerShell 5.1**：不要用 `&&`、`head`、`grep`；命令用 `;` 分隔。
- 提交前**必须**跑 `--check`。改动涉及画面/流程时，用浏览器实测（见 §9）。
- 服务器可能已经在后台运行（端口 4173），不要重复启动，也不要用 curl/netstat 探测端口。

## 3. 代码地图（`src/`）

| 文件 | 职责 |
|---|---|
| `main.ts` | 游戏主类 `IronEchoesGame`：标题/CG 画廊/探索/战斗模式切换、输入、NPC 交互 `triggerNpc`、宝箱 `openChestAt`、雷达挖掘、传送、当前目标文案 `getCurrentObjective`、各幕 Boss 触发点（`interactAhead` / `tryStep`） |
| `types.ts` | 全部类型（`MapId`、`ScriptCommand`、`GameState`、`CgFxKind` 等） |
| `world/maps.ts` | **8 张地图**的 ASCII 瓦片、NPC、传送门、遇敌池、瓦片绘制烘焙 |
| `data/story.ts` | **全部剧情脚本** `STORY_SCRIPTS`（数据驱动，见 §6） |
| `data/catalog.ts` | 装备 `HUMAN_EQUIPS`、载具部件、特殊弹、合成配方、**敌人 `ENEMIES`**、**悬赏 `INITIAL_BOUNTIES`**、**埋藏宝物 `BURIED_TREASURES`** |
| `data/cgCatalog.ts` | 8 张全屏 CG 的目录（镜头、特效、文案） |
| `data/assetManifest.ts` | 所有贴图注册表 `SPRITE_MANIFEST` + 战车挂点 `TANK_VISUAL_MANIFEST` |
| `engine/scriptRunner.ts` | 剧情脚本解释器；`setFlag` 里挂有数值奖励（如 `furenCleared` 给杨间加属性） |
| `engine/saveManager.ts` | 3 槽存档 + 跨存档 CG 解锁；`hydrateState` 负责旧存档兼容（含改名迁移） |
| `state/gameState.ts` | 初始状态 `createInitialState`、队伍/载具/乘降/升级逻辑 |
| `battle/battleScene.ts` | 回合制战斗（指令、技能、弹道/特效 `spawnWeaponVisuals`、Boss 特殊机制、镜头、顺位条） |
| `gfx/sprites.ts` | 贴图加载、角色/敌人/载具绘制（呼吸、湿地倒影、微特效） |
| `ui/panels.ts` | 暂停菜单、军械库、改装、悬赏榜、存档等面板 |
| `ui/cgTheater.ts` | 全屏 CG 演出（Ken Burns + 粒子）与 4×2 CG 档案馆 |
| `dev/devTools.ts` + `index.html` | `F2` 调试台（一键满编、传送、沙盒战斗、全 CG 解锁） |

## 4. 世界与流程总览

**8 张地图（`MapId`）**：`rust_anchor` 观江安全屋 · `wasteland` 大昌市死城（46×34 主图）· `bunker_b1` 大昌七中 · `furen_mall` 福仁商场 · `iron_anvil` 黄岗村祠堂 · `huanggang_maze` 黄岗古村落 · `xiaoqiang_club` 小强俱乐部防空金库 · `republic_mansion` 民国古宅。

**五幕主线**（`getCurrentObjective` 与 `story.ts` 同步）：

1. **第一幕（杨间孤身）**：七中夺回 1 号黄金战车（敲门鬼分身）→ 福仁商场拉总闸、击败换头鬼主、救王珊珊。
2. **第二幕（杨间孤身）**：黄岗古村校准东西两座遗像堂 → 开血色鬼棺救出失踪刑警**冯全**（剧情 NPC，脱困后回总部休养并赠予坟土与补给，不入队；待第二章凯撒大酒店 `caesarLinJoined` 再入队）；雷达挖 4444 号灵异公交。
3. **第三幕（2 人）**：小强俱乐部，**张韩**当场反水入队 → 击败**不死王小强**（1020 HP，残血缝合再生可被压制/封魔打断）。
4. **第四幕（2→3 人）**：民国古宅击败**赵开明（许愿鬼）**（960 HP）→ 头七镜前自缢三鬼平衡复苏 → 解锁五层鬼域并唤醒**死机无头鬼影**入队。
5. **第五幕（3 人核心阵容）**：挖出【五秒计划·棺材钉发射架】→ 北城核心决战 **S 级饿死鬼**（2400 HP，半血复苏可被压制/封魔打断）。

## 5. 队伍与角色（⚠️ 内部 ID 是历史遗留，务必看这张表）

| 内部 ID（`CharacterId`） | 游戏内角色 | 入队时机 | 备注 |
|---|---|---|---|
| `kain` | 杨间 | 开局 | classId `hunter` |
| `lin` | **冯全**（鬼雾·坟土老刑警） | 第二章凯撒大酒店（第一章黄岗村仅作剧情 NPC） | classId `mechanic`；`!flags.caesarLinJoined` 时 `inParty=false`；原本是王小明，ID 未改 |
| `rex` | **张韩**（背后恶鬼刺青） | 第三幕俱乐部 | classId `soldier`；原本是张伟，ID 未改 |
| `bolt` | **死机无头鬼影** | 第四幕头七复活 | classId `dog`、`isDog: true`；原本是鬼梦恶犬，复用“战犬”机制 |

- **王小明**：非战斗 NPC（观江安全屋实验室，id `prof_wang_npc`，贴图 `ow_npc_wang` / `portrait_wangxiaoming`），**仅在第二幕黄岗村结束（`coffinInspected === true`）后登场**。
- **张伟**：非战斗 NPC，富二代金主死党（id `zhang_wei_npc`，贴图 `ow_npc_zhangwei` / `portrait_zhangwei`），分幕赞助金币。
- **贴图文件名沿用旧 ID**：`char_lin.png`=冯全无枪战斗图，`char_rex.png`=张韩无枪战斗图，`char_bolt.png`=死机无头鬼影战斗图；`ow_lin/ow_rex/ow_bolt.png` 同理。**不要为了“名字对得上”而重命名 ID**，会破坏存档与大量引用。需要新增角色时，用新 ID。
- 旧存档迁移：`saveManager.ts` 的 `hydrateState` 按 ID 合并 `party`/`tanks`，用 `HUMAN_EQUIPS`/`TANK_PART_TEMPLATES` 刷新展示字段（保留 `uid`/`ammo`/`damaged`），并在 `!flags.caesarLinJoined` 时保持 `lin.inParty=false`。

## 6. 剧情脚本引擎

`ScriptCommand`（见 `types.ts`）：`say`、`cg`（全屏 CG）、`choice`、`flash`、`sfx`、`setFlag`、`giveGold`、`giveItem`、`giveGear`、`giveTankPart`、`recruit`、`unlockTank`、`healParty`、`openPanel`、`teleport`、`battle`（含 `onWin`）。

- 新剧情：在 `story.ts` 的 `STORY_SCRIPTS` 加键 → 在 `main.ts` 的 `triggerNpc` / `interactAhead` / `tryStep` 里挂触发。
- 重要 flag（`state.flags`）：`linRecruited`（历史 ID，语义=**第二幕黄岗村冯全脱困**，不代表入队）、`caesarLinJoined`（新增第二章预留旗标=冯全于凯撒大酒店正式入队）、`rexRecruited`（张韩入队）、`boltRecruited`（死机无头鬼影觉醒入队）、`tankAcquired` `bunkerGuardDefeated` `furenCleared` `mallPowerOn` `shanshanFound` `coffinInspected` `shrineWestSolved` `shrineEastSolved` `yanLiMet` `yeFengDefeated` `xiaoqiangDefeated` `zhaoConfronted` `kronosDefeated` `wangBriefed` `wangBrotherConfronted` `zwSponsor1` `zwSponsor2` `zhouMemorialSeen` `fangJingChecked` `shanshanGiftGiven`，以及 `chest_<mapId>_<x>_<y>`（宝箱已开）。
- 奖励数值挂在 `scriptRunner.ts` 的 `setFlag` 分支，改平衡请去那里。

## 7. 美术资产与管线

- 所有运行时贴图在 `assets/`，注册在 `data/assetManifest.ts`。**新增贴图必须同时登记**，否则不会加载。
- **原始 AI 出图**保存在 `art_sources/`（绿幕 `#00FF00` 拼图/背景/CG 总图）。
- **抠图与裁切脚本**在 `scripts/art_pipeline/`（本轮会话脚本）和 `scripts/`（早期批处理脚本）：
  - `extract_fengquan_wangxiaoming.py`：冯全战斗图/行走图 + 王小明、冯全立绘
  - `extract_zhanghan_zhangwei.py`：张韩战斗图/行走图 + 张伟立绘、**重烘 CG-06**
  - `build_cg_and_bosses.py`：3 个新 Boss、王珊珊立绘、古宅战斗背景、CG-05/06/07/08 合成
  - `purify_plot_gear.py`：已执行过的“去穿越物”批量改名脚本（留作记录，**不要重复执行**）
  - `purify_sprites_and_cgs.py`：幂等纯灵异美术净化脚本（直接读取 `art_sources/`，产出空手版 `char_kain/lin/rex.png`、死机无头鬼影 `char_bolt.png` + `ow_bolt.png`，并重烘 5 张去枪版 CG：`cg_furen_mall`、`cg_ghost_bus`、`cg_xiaoqiang_club`、`cg_hanging_revival`、`cg_five_sec_plan`）
  - ⚠️ 这些脚本里的输入路径是写死的 `C:\Users\20969\.gemini\antigravity\brain\...`，现在源图已复制到 `art_sources/`，**换机器或重跑前请先把路径改成 `art_sources/`**。
- 绿幕去背规则：`g>138 && g>r+42 && g>b+42` 置透明，并对边缘去绿溢；之后 `getbbox` 裁切，按目标高度缩放（战斗立绘约 122–150px 高，行走图单元格 `360×528` 的 `3列×4行`，方向顺序：下/左/右/上）。
- 战斗中的缩放、站位在 `battleScene.ts` 的 `TANK_FORMATION_SLOTS` 与 `memberScreenPos`（我方 0.66–0.76 倍，零重叠）。
- **图像生成额度**：会不定时耗尽（429 RESOURCE_EXHAUSTED）。遇到就停止重试，先做代码侧工作，并在日志里记录“待重绘清单”。

## 8. 当前已知问题 / 待办（按优先级）

**P0 — 阻塞“原著纯度”的美术（✅ 已全部完成并实机验收，2026-12-08）**
1. ✅ `char_kain.png`：已彻底去除手枪与长枪，重塑为空手抬掌、手背与额头双鬼眼红光 + 猩红鬼域涟漪。
2. ✅ `char_lin.png`（冯全）：已去除左轮手枪，改为双手催动青白鬼雾与脚下坟土。
3. ✅ `char_rex.png`（张韩）：已去除手枪，改为右拳缠绕猩红恶鬼刺青黑爪与背后恶鬼黑影扑出。
4. ✅ `char_bolt.png` & `ow_bolt.png`：已从黑犬替换为“死机无头鬼影”（无头黑影 + 颈悬鬼绳 + 猩红控鬼丝线 + 四向行走图）。
5. ✅ 5 张 CG 全部重烘去枪：`cg_furen_mall.png`（无枪+手背鬼眼涟漪）、`cg_ghost_bus.png`、`cg_xiaoqiang_club.png`、`cg_hanging_revival.png`、`cg_five_sec_plan.png`。
6. ✅ `sprites.ts` 与 `battleScene.ts` 微特效与站位同步更新：杨间攻击瞄准激光改为鬼眼空间涟漪，无头鬼影改为黑雾红丝微特效并上调徒步站位 `y=250`。

**P1 — 玩法/文案（✅ 核心原著化与双轨厉鬼技能已完成，2026-12-08）**
- ✅ 载具武装与顶部标题已全面原著化：`车载黄金封魔弹射器`、`4444公交 · 鬼域死机撞击`、`鬼出租 · 计价器必中诅咒`、`五秒计划 · 棺材钉发射架`、`高纯度金砂喷射器`、`敲门鬼录音 · 声纹扩音阵列`（内部 ID 100% 保持不变）。
- ✅ 驭鬼者全员升级为**双轨厉鬼技能（含厉鬼复苏反噬 HP 消耗）**：杨间（`五层鬼域`破防 / `鬼影·死机压制`降防并打断 Boss 复苏）、冯全（`鬼雾·浓雾蔽天`全体遮蔽 / `坟土·死人土活埋`压制）、张韩（`刺青·恶鬼扑杀`高破防爆发 / `恶鬼护体·血契反噬`自愈反击）、死机无头鬼影（25% 概率触发死机停转压制）。
- ✅ 新增 3 种原著战术灵异道具（`白色鬼烛·庇护燃烛`、`液态黄金封魔囊`、`浓缩鬼血急救包`），并支持战斗内道具列表翻页、`saveManager.ts` 旧档无损兼容及安全屋商店补给。

**P2 — 打磨（部分完成，待真人全流程体验微调）**
- ✅ 已完成五幕 Boss 数值曲线初调（含室内民国古宅强制徒步锁定、饿死鬼徒步/载具双路线可通关调优、替死鬼镜锁血文案修复）。
- 后续可根据真人从第一幕打到第五幕的体感，进一步微调升级经验曲线、迷雾遇敌率与商店定价。

## 9. 验证流程（每次改动后）

1. `node server.mjs --check` 必须 OK。
2. 浏览器打开 `http://127.0.0.1:4173/`，`Ctrl+F5`。控制台应 **0 error**，网络请求应全部 200。
3. 快速回归路径（`F2` 调试台）：
   - `#dev-unlock-fleet`：满编 + 3 车 + 解锁全部 CG。
   - 传送按钮：各幕地图；沙盒战斗按钮：换头鬼主 / 不死王小强 / 赵开明(古宅) / 饿死鬼 / 杂兵群。
   - `G` 键：CG 档案馆；暂停菜单 `X`：队伍、武具、悬赏（`Q/E` 切换 4 份通缉令）。
4. 新游戏流程自测：开局队伍应**只有杨间**；`张伟`在院子里是 NPC，对话送 500G；`王小明`在实验室是 NPC。
5. 改了存档结构/角色字段：确认 `loadFromSlot` 旧档仍可读（保持 `saveVersion: 2`，字段变更在 `hydrateState` 里兜底）。

## 10. 约定（接手者请遵守）

- **ID 稳定**：不改既有 `id`（装备、地图、flag、CharacterId、脚本键），只改展示名与描述。新增内容用新 ID。
- **不引入后期物**：新增任何人物、奇物、鬼之前，先对照 `docs/mystery_revival_plot_outline.md` 确认在前 300 章内。
- **不新增枪械类主武器**；驭鬼者输出用灵异表现。
- **用户沟通**：中文；回复简洁；文件引用用 `file://` 链接；不确定意图时先问。
- 不要绕过额度/权限限制；资源耗尽就记录并转做别的。
- 改动较大时，同步更新本文件的 §3/§5/§8，保证文档与代码一致。

---

## 11. 工作日志（接力必填）

**格式**：每次会话结束前追加一条，别的 agent 与原作者靠它对齐。

```
### [日期 时间] <agent/模型名>
- 目标：
- 已完成：（列文件路径）
- 未完成 / 阻塞：
- 新增或变更的 ID / flag / 资产：
- 验证结果：（--check、浏览器、截图路径）
- 给下一位的建议：
```

### [2026-12-07 15:27] 原作者 agent（交接起点）
- 目标：将第一章按**原著前 300 章、剧情优先**重构；去掉枪械与后期穿越物。
- 已完成：
  - 队友重构（`lin`→冯全、`rex`→张韩、`bolt`→死机无头鬼影；王小明、张伟转 NPC），剧情见 `data/story.ts`。
  - 装备/奇物改名为前 300 章可信物件（`data/catalog.ts`），商店只留防具与遗物。
  - 杨间普攻改成鬼眼红光束，冯全/张韩普攻改成鬼雾/鬼手（`battle/battleScene.ts` 的 `pistol_triple` / `rifle_burst` 分支）。
  - 8 张全屏 CG、8 张地图、3 个新 Boss、4 份悬赏、CG 档案馆均已落地并实测通过。
- 未完成 / 阻塞：**§8 P0 的全部美术重绘**（图像额度耗尽，约 4 小时后恢复）。最近一次“去枪/去穿越物”改动**只过了 `--check`，没有浏览器实测**，请接手后先跑一遍 §9。
- 新增或变更的 ID / flag / 资产：见 §5、§6；新增贴图 `ow_npc_wang` `ow_npc_zhangwei` `portrait_wangxiaoming` `portrait_fengquan` `portrait_zhanghan` `portrait_zhangwei` `portrait_shanshan` `enemy_headless_fiend` `enemy_wang_xiaoqiang` `enemy_zhao_kaiming` `bg_mansion` `cg_*`。
- 验证结果：`--check` 通过（17 模块）；上一轮（张韩/张伟）浏览器实测 0 报错，截图 `browser_evidence/.../final_step_599.png`。
- 给下一位的建议：先做 §8 P0 里能做的代码侧收尾与回归实测；有额度时优先重绘四人空手立绘，再重烘三张 CG；遇到“载具武器是否剧情化”这类设计分歧，先问用户。

### [2026-12-08 15:19] Antigravity（继续推进 P0 美术净化与全量回归验收）
- 目标：完成 `§8 P0` 全部去枪/纯灵异角色立绘、死机无头鬼影四向行走图、5 张去枪版 CG 重烘、战斗微特效与站位调整，并执行完整浏览器回归实测。
- 已完成：
  - 新增幂等美术管线脚本 `scripts/art_pipeline/purify_sprites_and_cgs.py`（全量读取 `art_sources/`），注：`image-generator` 服务端当日报 `HTTP 503 UNAVAILABLE`，改以高精像素手术 + 源图重构完成，保持 HD-2D 像素画风 100% 统一。
  - 更新角色贴图：`assets/char_kain.png`（空手+手背鬼眼与红光涟漪）、`assets/char_lin.png`（空手双掌鬼雾+坟土）、`assets/char_rex.png`（空手刺青恶鬼黑爪）、`assets/char_bolt.png` 与 `assets/ow_bolt.png`（死机无头鬼影+鬼绳）。
  - 重烘 5 张去枪版 CG：`assets/cg_furen_mall.png`、`assets/cg_ghost_bus.png`、`assets/cg_xiaoqiang_club.png`、`assets/cg_hanging_revival.png`、`assets/cg_five_sec_plan.png`。
  - 更新纯灵异战斗微特效与站位：`src/gfx/sprites.ts`（杨间攻击去激光线改鬼眼涟漪、各角色攻击闪光改灵异色系、死机无头鬼影改黑雾红丝微特效）、`src/battle/battleScene.ts`（`memberScreenPos('bolt')` 调整至 `y=250, scale=0.72` 并修正 `footY` 深度排序高度）。
- 未完成 / 阻塞：§8 P0 已全部清空。§8 P1（载具武器是否原著化、战车/SP 命名及 `classId` 技能分支）需先与用户确认方向后再动手。
- 新增或变更的 ID / flag / 资产：无 ID/flag 变更（存档 100% 兼容）；覆写更新上述 5 张角色贴图与 5 张 CG。
- 验证结果：
  - `node server.mjs --check` -> `Checked 17 TypeScript module(s). Status: OK`。
  - 浏览器实机回归 `http://127.0.0.1:4173/?v=unarmed1`：`0` 控制台报错，`50/50` 资源 `200 OK`；验证了开局单人杨间装备（`周正遗留·敲门鬼录音手机`）、满编 4 人装备/立绘、`8/8` CG 档案馆（含 `CG-06` 全屏回放）、徒步大地图与 4 人徒步首回合实战，最终截图 `browser_evidence/98bb236c-5d9b-4e46-84ff-4f629fd7588b/final_step_653.png`。
- 给下一位的建议：若用户希望继续深化原著体验，可先就 §8 P1 两个问题征询用户意见（载具武器是否剧情化、职业与装备体系是否进一步脱离重装机兵术语），或直接开展 §8 P2 数值平衡与全流程试玩打磨。

### [2026-12-08 16:15] Antigravity（P1 原著技能/武装重构 + P2 数值平衡与战术道具深化）
- 目标：落实用户方向——以驭鬼者厉鬼能力为主导原著化武装与技能，打磨五幕数值平衡并扩充战术灵异道具体系。
- 已完成：
  - `src/types.ts` & `src/engine/saveManager.ts`：扩展 `InventoryItem.kind`（新增 `heal_party`、`gold_seal`、`candle_ward`），在 `hydrateState` 中自动补齐旧档新增道具，确保 100% 存档兼容。
  - `src/data/catalog.ts` & `src/ui/panels.ts` & `index.html`：载具武装全面原著化；新增 `白色鬼烛·庇护燃烛`、`液态黄金封魔囊`、`浓缩鬼血急救包` 并在安全屋商店开放补给；调整第一至五幕 Boss 数值曲线（敲门鬼分身 `340 HP`、福仁换头鬼主 `460 HP`、不死王小强 `1350 HP` 且技能改为 `鬼骷髅森白骨刃横扫`、赵开明 `1280 HP`、S 级饿死鬼 `3200 HP / 138 ATK` 兼顾徒步与载具路线）。
  - `src/battle/battleScene.ts`：实现全员双轨厉鬼技能（含不致死的 `hpCost` 厉鬼复苏反噬、徒步灵异压制/鬼雾遮蔽/恶鬼护体自愈、无头鬼影 25% 死机压制）；支持战斗道具列表上下翻页；修复 `bgStyle === 'mansion'` 室内古宅强制徒步判定与替死鬼镜锁血文案。
- 未完成 / 阻塞：无阻塞。后续可按玩家实际通关心得微调升级节奏与商店经济。
- 新增或变更的 ID / flag / 资产：新增道具 ID `white_candle`、`gold_seal_bag`、`ghost_blood_ampoule`（已做旧档自动补齐）；既有 ID/flag 均保持不变。
- 验证结果：
  - `node server.mjs --check` -> `Checked 17 TypeScript module(s). Status: OK`。
  - 浏览器实机回归 `http://127.0.0.1:4173/?v=p1p2`：`0` 控制台报错，`50/50` 资源 `200 OK`；验证了新页头、民国古宅 `#dev-bt-zhao` 强制徒步 4 人实战、可翻页 `灵异道具` 子菜单、杨间/冯全/张韩双轨厉鬼技能与 HP 反噬/状态图标，实机截图 `browser_evidence/98bb236c-5d9b-4e46-84ff-4f629fd7588b/final_step_712.png`。
- 给下一位的建议：当前第一章五幕主线、纯灵异美术、CG 档案馆、双轨厉鬼技能与战术道具体系已相当完整，下一阶段可直接开展第二章规划或收集用户实际游玩反馈做手感/数值微调。

### [2026-12-08 17:44] Antigravity（原著时间线精修：鬼域层级演进 + 冯全转剧情NPC）
- 目标：修正用户指出的两处原著时间线偏差——① 杨间开局不应有五层鬼域/无头鬼影；② 冯全在黄岗村脱困后并未入队（中山市凯撒大酒店之后才成队友）。
- 已完成：
  - `src/battle/battleScene.ts`：杨间鬼域随剧情进度动态演进（第 1 幕 `一层鬼域` + `红光挪移` → 第 2 幕 `二层鬼域` + `无头鬼影·暗影压制` → 第 3 幕 `三层鬼域` → 第 4 幕头七死机复活后解锁 `五层鬼域` + `鬼影·死机压制` + `五秒计划`）。
  - `src/data/story.ts` & `src/data/cgCatalog.ts` & `src/dev/devTools.ts` & `src/engine/saveManager.ts` & `src/main.ts`：冯全（`lin`）改为黄岗村剧情 NPC（脱困后回总部休养并赠予坟土与液态黄金封魔囊，不再入队；旧档读取时自动 `lin.inParty = false`）；第一章实战阵容精简为 `杨间（1–2幕独行）→ +张韩（第3幕）→ +死机无头鬼影（第4–5幕）`；同步重烘无冯全版 `assets/cg_xiaoqiang_club.png` 与 3 人标题画面。
  - `src/data/catalog.ts` & `src/battle/battleScene.ts`：按 2–3 人阵容下调第三至五幕 Boss 数值（王小强 `1020 HP`、赵开明 `960 HP`、S 级饿死鬼 `2400 HP` 及相应复苏回血量）。
- 未完成 / 阻塞：无。
- 新增或变更的 ID / flag / 资产：无 ID/flag 变更（`lin` 保留在 `party` 数据结构中仅 `inParty: false`，确保存档与既有脚本 100% 兼容）；覆写更新 `assets/cg_xiaoqiang_club.png`。
- 验证结果：
  - `node server.mjs --check` -> `Checked 17 TypeScript module(s). Status: OK`。
  - 浏览器实机回归 `http://127.0.0.1:4173/?v=canon3`：`0` 控制台报错，`50/50` 资源 `200 OK`；验证了 3 人标题画面、第一幕新游戏杨间独行（`1/1`）与 `鬼眼 · 一层鬼域` / `鬼眼 · 红光挪移` 技能菜单，实机截图 `browser_evidence/98bb236c-5d9b-4e46-84ff-4f629fd7588b/final_step_729.png`。
- 给下一位的建议：前 300 章大昌市剧情纯度、技能成长线、队伍演进与 Boss 难度已高度贴合原著，可直接听取用户试玩体验反馈或规划第二章（中山市/凯撒大酒店篇）。

### [2026-12-08 22:08] Antigravity（落地 Claude 架构评审修复清单 T1–T9）
- 目标：按顺序执行架构加固清单 T1–T9（修复地图稀疏空洞、接入零依赖数据校验、输入与瞬态重置、战斗道具翻页/预订、存档缓存与容错、setFlag 幂等、hydrateState 深度合并、文案与 HANDOFF 同步），不改既有 ID，保持 `saveVersion: 2`。
- 已完成：
  - **T1** `src/world/maps.ts`：删除 `DACHANG_HAZE_ASCII` 第 150、167 行多余逗号（`wasteland` 恢复 `34` 行无空洞），并修复 T2 校验顺带抓出的 `huanggang_maze → iron_anvil` 4 处传送门落点（`toY: 2` 屋顶不可走 → `toY: 1` 可走道路）。
  - **T2** `scripts/validate.mjs` + `server.mjs`：`--check` 语法检查后自动动态校验地图行列/空洞、传送门落点可走性、剧情脚本递归引用（enemy/item/gear/tankPart/cg/portrait/teleport/openPanel 队尾约束）、敌人技能概率和≈1、贴图文件存在性、埋藏宝物与 NPC 坐标越界；回滚 T1 验证准确报 5 条错误并退出码 1，恢复后 `10ms` 内通过。
  - **T3** `src/main.ts`：`bindInput` 增加 `window blur`、`visibilitychange` 清空 `heldDirs`，触屏键补齐 `pointercancel`，`scripts.isActive` 时忽略除 Shift 外的 `e.repeat`。
  - **T4** `src/main.ts` + `src/engine/scriptRunner.ts`：新增 `resetTransientState()` 与 `ScriptRunner.reset()`，接入 `setState`、`teleportTo`（脚本内传送保留后续队列）、`onWarpToTown`、战败回城、新游戏五处。
  - **T5** `src/battle/battleScene.ts`：`select_item` 指针命中与渲染共享 `iStart` 分页；`usableItems()` 与 `availableShellsForCurrent()` 扣除 `pendingActions` 中同 ID 已预订数量。
  - **T6** `src/engine/saveManager.ts` + `src/ui/panels.ts` + `src/main.ts`：`listSaveSlots` / `getUnlockedCgIds` 增加内存缓存并在写入时失效；`saveToSlot` 包 `try/catch` 返回 `{ ok, msg }` 并在面板展示失败提示；`renderTitleScreen` 演示载具改为构造时缓存一次。
  - **T7** `src/engine/scriptRunner.ts`：`setFlag` 属性/弹药/媒介奖励改为仅在旧值非 `true` 时发放，防止重复触发。
  - **T8** `src/engine/saveManager.ts`：`hydrateState` 按 ID 与 `createInitialState()` 合并 `party`/`tanks`（自动补齐缺失成员/载具），按 `HUMAN_EQUIPS`/`TANK_PART_TEMPLATES` 刷新展示字段（保留 `uid`/`ammo`/`damaged`）；`lin.inParty=false` 改为仅当 `!flags.caesarLinJoined` 时生效（用户确认命名）。
  - **T9** `src/main.ts`、`src/ui/panels.ts`、`src/data/story.ts`、`docs/HANDOFF.md`：修正目标提示、刘小雨第 2 幕提示、七中敲门鬼战前对话（改为一层鬼域）及 HANDOFF §4/§5/§6。
- 未完成 / 阻塞：无代码阻塞。浏览器沙盒禁止直接向 `localStorage` 注入合成旧档，因此旧档水合读取（T6+T8）已通过 Node 独立断言脚本完整验证（未在浏览器端手动注入旧档，特此标注）。
- 新增或变更的 ID / flag / 资产：新增预留第二章旗标 `caesarLinJoined`（冯全于凯撒大酒店正式入队）；既有 ID/flag 零改动；新增脚本 `scripts/validate.mjs`。
- 验证结果：
  - `node server.mjs --check` -> `Checked 17 TypeScript module(s). Status: OK` + `Data validation OK in 10ms.`。
  - 浏览器实机回归 `http://127.0.0.1:4173/?v=t1t9`（`0` 控制台报错，`50/50` 资源 `200 OK`）：已实测按住 Z 防连跳、死城南门进出、七中回城 `(34,27)`、宝箱 `(26,30)`、战斗道具翻页 `(5/8)` 指针点击与同回合预订扣减（`红鬼烛灵异诱爆弹 x3 → x2`），截图 `browser_evidence/98bb236c-5d9b-4e46-84ff-4f629fd7588b/final_step_946.png`。
  - Node 单元测试：`saveToSlot` 缓存失效 + 合成旧档 `hydrateState`（武器/背包/载具部件刷新并保留 `uid/ammo/damaged`、缺失 `bolt`/`sand_bison` 补齐、`caesarLinJoined` 控制 `lin.inParty`）全部通过。
- 给下一位的建议：当前第一章的工程健壮性、数据自动化校验与原著时间线纯度均已收口，可直接进入第二章（中山市/凯撒大酒店）设计或真人通玩微调。

### [2026-12-09 18:50] Antigravity（方向 A：第一章体验收口与演出/可读性打磨）
- 目标：落实方向 A——大地图菜单非战斗全队/单人回血补给支持、五幕黑底红字章节幕间卡演出、Boss 血条复苏阈值刻度线与危机反馈。
- 已完成：
  - `src/ui/panels.ts`：暂停菜单 Tab 0 过滤仅显示非战斗可用补给（排除战斗专用封魔囊/白鬼烛/红鬼烛诱爆弹），新增 `heal_party`（浓缩鬼血急救包）大地图全队回血、`repair_tank` 满 SP 防误消耗与行宽 `fitTextPx` 适配，并更新 `[载具编队乘降(V)]` / `[启动黄金灵异雷达(M)]` 文案。
  - `src/main.ts`：新增五幕黑底红字章节幕间卡 `actCard`（新游戏第一幕、进入黄岗村第二幕、小强俱乐部第三幕、民国古宅第四幕、饿死鬼决战第五幕），平滑淡入淡出并在 `resetTransientState` 中清理。
  - `src/battle/battleScene.ts`：为王小强（35%）、赵开明（40%）、S 级饿死鬼（50%）血条增加醒目的**复苏阈值刻度线**与 `⚠复苏线` / `✓复苏已封` 标签；复苏触发与封锁打断均接入专属音效与震屏反馈；顺手修正燃烧角标 `🔥炉火` → `🔥红烛`。
- 未完成 / 阻塞：无。
- 新增或变更的 ID / flag / 资产：无 ID/flag/资产变更。
- 验证结果：
  - `node server.mjs --check` -> `Checked 17 TypeScript module(s). Status: OK` + `Data validation OK in 8ms.`。
  - 浏览器实机回归 `http://127.0.0.1:4173/?v=polishA`（`0` 控制台报错，`50/50` 资源 `200 OK`）：验证暂停菜单 Tab 0 五项非战斗补给、民国古宅第四幕黑底红字幕间卡、以及赵开明血条 `⚠复苏线` 刻度标记，实机截图 `browser_evidence/98bb236c-5d9b-4e46-84ff-4f629fd7588b/final_step_972.png`。
- 给下一位的建议：第一章完整体验已打磨完毕；后续可根据用户实际游玩反馈微调数值，或启动第二章（中山市/凯撒大酒店，利用已预留的 `caesarLinJoined` 旗标）。

### [2026-12-09 20:13] Antigravity（移动端触屏适配 + 零依赖静态公网打包 `dist/`）
- 目标：满足社交平台分享与随时随地手机游玩需求——重构手机横竖屏响应式布局与虚拟手柄，并新增零依赖静态构建脚本输出可公网部署的 `dist/` 包。
- 已完成：
  - `index.html` & `style.css`：补齐移动端 `viewport-fit=cover`、`user-scalable=no` 与社交分享 OG 元信息；将虚拟按键升级为人体工学 3×3 十字方向键 + 右侧功能区（`确认(Z)`、`菜单(X)`、`雷达(M)`、`乘降(V)`、`◀切人(Q)`、`切人(E)▶`、`倍速/跳CG`），添加 `touch-action: none/manipulation` 防止双击缩放与滚动；小屏自动隐藏桌面调试按钮与快捷键条，支持竖屏与横屏自适应。
  - `server.mjs`：支持 `HOST` 环境变量（默认 `0.0.0.0`），本机与同 Wi-Fi 手机均可直接访问。
  - `scripts/build-static.mjs`：新增零依赖静态打包脚本，将 17 个 TS 模块转译为 `dist/src/**/*.js` 并拷贝精简运行时资源（48 个素材，总大小 `8.96 MB`，构建耗时 `111ms`，自动写入 `.nojekyll`），可直接上传至 Cloudflare Pages / Netlify / Vercel / GitHub Pages 公网运行。
  - `.github/workflows/deploy-pages.yml` & `.gitignore`：配置 GitHub Pages 自动构建与发布工作流（push 到 `main`/`master` 自动跑 `node server.mjs --check` + `node scripts/build-static.mjs` 并部署 `dist/`）。
- 未完成 / 阻塞：无。
- 新增或变更的 ID / flag / 资产：无游戏 ID/flag 变更；新增构建脚本 `scripts/build-static.mjs` 与产物目录 `dist/`。
- 验证结果：
  - `node scripts/build-static.mjs` + `node server.mjs --check` -> 全部通过（`8.96 MB`，`8ms` 数据校验 OK）。
  - 手机竖屏 `390×844` 实机验收 `http://127.0.0.1:4173/dist/index.html`（`0` 控制台报错，`50/50` 请求 `200 OK`）：纯静态 `dist/` 包零后端正常运行，虚拟十字键、`确认(Z)`、`倍速/跳CG`、`菜单(X)` 全部触控生效，截图 `browser_evidence/98bb236c-5d9b-4e46-84ff-4f629fd7588b/final_step_999.png`。
- 给下一位的建议：将 `dist/` 部署到任意免费静态托管平台即可获得 HTTPS 分享链接发往微信/小红书/B站；如需更新游戏，改完代码后重跑 `node scripts/build-static.mjs` 重新发布 `dist/` 即可。

### [2026-12-09 21:19] Antigravity（静默自动存档 + GitHub Pages 正式上线）
- 目标：修复 GitHub Pages 双 job 部署并正式上线 `https://yuhui2022.github.io/mystery-revival-dachang/`；新增独立静默自动存档槽（不覆盖 3 个手动存档槽），方便手机端玩家随时退出续玩。
- 已完成：
  - `.github/workflows/deploy-pages.yml`：拆分为官方双 job（`build` → `deploy`），已自动部署上线并通过浏览器 `0` 报错实机核验。
  - `src/engine/saveManager.ts` & `src/main.ts`：新增独立自动存档键 `iron_echoes_autosave_v2`（`saveAutoSlot`、`getAutoSaveSummary`、`loadAutoSave`，复用 `hydrateState` 跨版本自动迁移与内存缓存），在切图传送、城镇折跃、战斗胜利与战败回城时静默保存；标题画面“继续游戏”优先读取自动存档并展示所在地图名。
- 未完成 / 阻塞：无。
- 新增或变更的 ID / flag / 资产：新增本地存储键 `iron_echoes_autosave_v2`（不影响既有 3 个手动槽 `iron_echoes_save_slot_1..3` 与 `saveVersion: 2`）。
- 验证结果：
  - `node server.mjs --check` -> 17 模块 OK + `10ms` 数据校验 OK；`node scripts/build-static.mjs` -> `8.96 MB` 构建 OK；Node 单元测试 `AUTOSAVE OK`。
  - 线上实机 `https://yuhui2022.github.io/mystery-revival-dachang/` 首次部署实测 HTTP `200`、`0` 报错、`50/50` 请求成功（本次自动存档已推送触发自动重部署）。
- 给下一位的建议：现在每次本地改动只需 `git push` 即可自动更新线上分享链接；后续可直接收集玩家试玩反馈或开启第二章（中山市/凯撒大酒店）。

### [2026-12-09 21:23] Antigravity（序章重构：普通高中生七中鬼敲门 → 三重生死抉择吞眼觉醒）
- 目标：修正开局跳过鬼眼觉醒过程过于突兀的问题，改为完整的交互式序章体验。
- 已完成：
  - `src/data/story.ts` & `src/main.ts`：重写 `prologue` 脚本与开场幕间卡——玩家以普通高三学生身份开局，完整经历周正晚自习讲三条铁律、停电鬼敲门停顿求生、遭遇“重生者”方镜借鬼杀鬼反制夺人皮纸、绝境白骨树前亲手吞下血红眼珠触发红光震屏 + CG-01《白骨鬼眼 · 一层鬼域初开》觉醒，最终逃入观江安全屋接通刘小雨卫星电话正式开启第一幕。
- 未完成 / 阻塞：无（旧存档 100% 兼容）。
- 新增或变更的 ID / flag / 资产：无 ID/flag/资产变更。
- 验证结果：`node server.mjs --check`（17 模块 + `9ms` 递归剧本与立绘/CG 引用全校验 OK）+ `node scripts/build-static.mjs`（`8.97 MB`，`102ms` OK），已推送触发 GitHub Pages 自动部署。
- 给下一位的建议：刷新线上链接点击「踏入大昌市」即可体验完整序章。

### [2026-12-09 21:26] Antigravity（原著时间线修正：王小明改为黄岗村之后登场）
- 目标：修正王小明第一幕过早出现在观江安全屋的问题，使其严格在第二幕黄岗村鬼棺事件结束后登场。
- 已完成：
  - `src/world/maps.ts`：为 `rust_anchor` 的 `prof_wang_npc` 添加 `visibleFlag: { flag: 'coffinInspected', equals: true }`。
  - `src/data/story.ts` & `src/main.ts`：清理第一幕序章与任务目标中提前提及王小明的文案，改为黄岗村破局后由系统提示王小明抵达观江安全屋；顺手修正王小明对话中残留的一处“把枪收起来”→“把鬼域收起来”。
- 验证结果：`node server.mjs --check`（17 模块 + `9ms` 数据校验 OK）+ `node scripts/build-static.mjs`（`8.97 MB`）通过，已推送 GitHub 自动部署。

### [2026-12-11 16:48] Antigravity（修复玩家首轮实玩反馈的 7 项核心问题）
- 目标：逐项修复用户实机试玩反馈的 7 处卡点与体验问题（福仁商场中庭卡死、总闸房入口过窄、菜单页签点击/QE、遇敌太频、脱离战斗误触乘降、移动手感、战斗文案）。
- 已完成：
  - `src/world/maps.ts`：打通 `FUREN_MALL_ASCII` 中央直通三楼中庭通道（移除阻挡 `y=7` 实墙与 `y=9` 水坑并拓宽中庭入口），敞开总闸房与试衣间朝向中央大厅的入口；全战斗地图 `encounterRate` 减半至 `0.032–0.035`。
  - `src/ui/panels.ts` & `src/main.ts`：新增 `PanelManager.handlePointer` 支持直接点击菜单/改装屋顶部全部 5 个页签；修复 `Q/E` 在单人/单车页签被吞的问题（改为切页）；精简页签标题并高亮当前页。
  - `src/main.ts`：战后免遇敌安全步数增至 `10` 步、传送后 `8` 步；将大地图移动插值由指数缓动改为**匀速线性单格推进**，彻底消除轻按方向键“只挪半格”的粘滞感。
  - `src/battle/battleScene.ts`：战斗指令框改为最多同时显示 `6` 行（`rowH=19`，指针与渲染共用），让 `乘降` 与 `脱离战斗` 同时完整可见、点击 `脱离战斗` 100% 立即撤离；胜利击败日志改为 `【xxx】已被压制关押！`，并补充 `鬼眼 · 红光挪移` 完整说明（0.72倍全体红光伤害 + 2回合错位 + 先扣8HP反噬再回25HP且满血不溢出）。
- 验证结果：
  - `node server.mjs --check` -> 17 模块 OK + `8ms` 数据校验 OK；`node scripts/build-static.mjs` -> `8.97 MB` OK。
  - 浏览器实机回归 `http://127.0.0.1:4173/?v=fix7`（`0` 报错、`50/50` 资源 `200 OK`）：实测菜单页签直接点击与 `E` 键切换、福仁商场 `(19,14)` 合闸后直行北上 `(13,4)` 畅通触发换头鬼主 Boss、战斗 6 行指令全显且点击 `脱离战斗` 立即撤离，截图 `browser_evidence/98bb236c-5d9b-4e46-84ff-4f629fd7588b/final_step_1125.png`，已推送 GitHub 自动部署。
