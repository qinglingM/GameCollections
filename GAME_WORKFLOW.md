# 新游戏开发流程
参考 [原仓库的 Codex 指引](https://github.com/furukawakeigame/KeiFurukawaFunnyCh/blob/main/AGENTS.md) 和 [make-game 流程](https://github.com/furukawakeigame/KeiFurukawaFunnyCh/blob/main/.claude/skills/make-game/SKILL.md)。此文件是 Little Orbit 的执行说明。
1. 企划。没有指定玩法时提出三种小型 3D 创意，说明乐趣、设备操作与时长，让负责人选择。2D 提案另行确认。
2. 规格。确认短标题、slug、输入、手感、核心循环、成功与失败、镜头、美术、声音和结果画面。确认后将规格写入 .claude/specs/。
3. 实现。每款游戏独立建目录。正常入口直接可玩，第一个输入可触发有效动作。使用相对路径，准备 512px 方形图标与 192px WebP。加返回、音量和语言切换、结果重玩与分享。广告和平台账户共用站点配置。
4. 确认。跑逻辑测试，检查 320×568、375×667、390×844、844×390、640×360、768×1024、1280×800、1920×1080、1280×450 的游玩与结算布局。检查点击、触摸与空格、连续输入、最佳成绩、推荐卡延迟、重玩与分享。无其他游戏时推荐位为空。发私有试玩链接，按反馈调整。
5. 发布。游戏加入 dist/index.html 的 .games 列表首位，同步 dist/sitemap.xml、SEO 和分享图。确认目标域名、受众及上线时间。先通过测试，再部署 dist/。可以使用私有试玩站；仓库提供手动触发的 GitHub Pages 工作流。
6. 宣传。负责人需要时，再准备 9:16 游戏实录、X 文案并确认发布时间。游戏内分享由玩家主动触发。
