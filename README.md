# Little Orbit · 小小游乐场
首发游戏《月石叠叠》已包含在 dist/games/moonpile/。整站无需构建、npm、数据库或登录。
## 运行
在 macOS 上双击 `Start-Little-Orbit.command`。启动后会自动打开 http://127.0.0.1:8791/。请保持启动窗口开启，按 Control+C 停止。

也可以在项目根目录执行 `python3 -m http.server 8791 --bind 127.0.0.1 --directory dist`。运行 `node scripts/check.cjs` 检查玩法与链接。Node 仅供开发检查。
## 维护
首页的 .games 列表按新到旧登记所有游戏。卡片保存 slug、类型、标题和简介。收藏、最近游玩、语言、音效和最高层数使用 little-orbit: 前缀存入当前浏览器。接入下一款请看 GAME_WORKFLOW.md。首页和游戏支持中英日韩泰，说明页为中英双语。
dist/ads-config.js 预留发布者账号、H5 启用标志与同意状态函数，均默认关闭。批准自己的账户和产品之后再配置，更新隐私说明、域名和 ads.txt。不要复用参考项目的广告或 GA 账号。目录到下款游戏的请求由 dist/ad.js 处理，仅由用户点击推荐卡触发。没有广告或没有候选游戏时不影响重玩。广告平台配置与真机投放未联调。GA、跨玩家排行榜、收入报表均未启用。
## 部署
dist/ 可直接部署到静态托管。迁移域名时将 dist/ 中的 https://little-orbit-playroom.beril1123.chatgpt.site/ 统一替换成正式站点根 URL（如部署到项目子目录，保留末尾斜线）。GitHub Pages 使用仓库中的手动发布工作流，Settings → Pages 选择 GitHub Actions 后运行。当前预览与参考作者的线上站点相互独立。
## 来源
参考仓库 furukawakeigame/KeiFurukawaFunnyCh 的开发阶段和静态目录约定。此项目的网页、游戏规则实现、配色、月石造型、缩略图与声音为本次独立制作。可选渲染器 Three.js r160 通过固定版本 CDN 加载。网络或 WebGL 不可用时自动采用内置的三维投影渲染。

浏览器回归页面为 scripts/viewport-check.html。开发时临时复制到 dist/qa-session.html，在本地 HTTP 站点中打开并点击 Run viewport checks。它通过同源 iframe 测试九种视口，固定摆动相位以验证叠过五层、失手结算和重玩，并检查游戏库。完成后移除临时副本。它使用测试浏览器的本地收藏、语言和历史数据，宜在单独的浏览器配置中运行。
