# 快乐成长日记 · 离线 + 私人云端同步版

这是原来的快乐成长日记离线网页 App 的完整、可独立部署项目。保留每日记录、旅行、三餐与饮水、运动、睡眠、阅读、AI 学习、工作 Remarks、体重、开销、保健品、日历、周／月／年统计及 JSON/CSV 备份。

**技术：原生 HTML/CSS/JavaScript + PWA + Cloudflare Workers（API 与静态资源）+ Cloudflare D1（SQLite）。** 不需要 React、Next.js 或额外服务器。可使用 GitHub 保存源代码，Cloudflare Workers 自动部署。此版本以单个私人日记为设计目标，不是公共多用户平台。

## 目录

- `public/` — 原有完整前端、图标、Web App manifest、Service Worker，以及新增的同步脚本。
- `src/worker.mjs` — Cloudflare Worker：验证私人同步密码，并读取／写入 D1。
- `migrations/0001_create_diary.sql` — 数据库建表 SQL。
- `wrangler.jsonc` — Worker 的配置与 D1 binding。
- `tests/` — 自动化测试（SQLite 模拟 D1 与前端同步场景）。
- `.gitignore` — 避免把本机密码、缓存和依赖上传到 GitHub。

## 推荐部署方式（Windows / Acer laptop）

需要 GitHub 帐号、Cloudflare 帐号及 Node.js 22 LTS 或 24 LTS。下载 Node.js 官网安装包：https://nodejs.org/ ，然后在 PowerShell 执行：

1. **解压 ZIP**，进入包含 `package.json` 的目录。安装依赖，并登录 Cloudflare。

   ```powershell
   npm install
   npx wrangler login
   ```

   浏览器会出现 Cloudflare 的登录授权，请自行登录你的 Cloudflare 帐号。

2. 创建一个 D1 数据库：

   ```powershell
   npx wrangler d1 create happy-life-journal-db
   ```

   Cloudflare 返回一个数据库 ID（UUID）。打开项目里的 `wrangler.jsonc`，将：

   ```text
   REPLACE_WITH_YOUR_D1_DATABASE_ID
   ```

   替换成该数据库 ID。不要将 `binding` 的 `DB` 改名。数据库 ID 本身不是密码。若你已在 Cloudflare 创建同名数据库，不要再创建一份，直接使用现有的数据库 ID。

3. 初始化数据库：

   ```powershell
   npm run db:remote
   ```

   依照提示确认迁移至**你自己的** D1 数据库。这会创建 `diary` 表，不会插入演示日记。

4. 部署 Worker：

   ```powershell
   npm run deploy
   ```

   记录终端返回的 `https://happy-life-journal.<你的子域名>.workers.dev`。网页在密钥未配置前仍可本机使用，但所有同步 API 都关闭。

5. 为私人数据库设置独立的同步密码。先用以下命令产生一个高强度随机密码，存进自己的密码管理器。

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   npx wrangler secret put SYNC_TOKEN
   ```

   在第二条命令的输入提示中粘贴刚产生的密码。**不要将密码写进 GitHub、README、wrangler.jsonc 或前端代码。** 也可以在 Cloudflare Worker 的 Settings → Variables and Secrets 里面添加类型为 Secret 的 `SYNC_TOKEN`（不要添加成普通明文变量）。

6. **上传至 GitHub**：在 GitHub 建立一个 Private repository，例如 `happy-life-journal`。把解压后的项目根目录里的文件与文件夹上传（包含 `.gitignore`），而不是上传 ZIP 作为唯一文件。不要上传 `node_modules`、`.dev.vars`、`.wrangler` 或个人日记备份。

   如果用 Git 命令（先安装 Git，进入项目根目录）：

   ```powershell
   git init
   git add .
   git commit -m "Initial happy life journal"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/happy-life-journal.git
   git push -u origin main
   ```

   将 YOUR_USERNAME 换成你的 GitHub 用户名。先在 GitHub 建立空 repo，不要重复初始化 README。

7. 连接 GitHub 自动部署：Cloudflare Dashboard → Workers & Pages → 选择刚部署的 `happy-life-journal` → Settings → Builds → Connect，选择 GitHub repository 和 main branch。项目根路径为 repo 根目录，Build command 可留空（无编译），Deploy command 为 `npx wrangler deploy`。Worker 的名字须与 `wrangler.jsonc` 的 `name` 一致。若控制台要求 build command，可以使用 `npm test` 或 `npm install`。未来 push 源码更新会触发部署。数据库迁移仍需单独执行；普通代码更新不需重新建数据库。

### 若偏好从 Cloudflare 网页直接创建

也可以先在 Cloudflare Dashboard 的 D1 SQL Database 建立 `happy-life-journal-db`，复制 ID 到配置。设置好数据库 ID 后把项目上传至 GitHub，再在 Workers & Pages → Create application → GitHub 导入 repo，Build command 留空，Deploy command 设为 `npx wrangler deploy`。

初次建表建议使用上面的 `npm run db:remote`。如果完全不使用终端，可在 D1 数据库的 Console 执行 `migrations/0001_create_diary.sql` 中的 SQL。最后记得在 Worker 中设置 Secret `SYNC_TOKEN`。若以后改为 CLI migrations，第一次执行此迁移也是安全的（CREATE TABLE IF NOT EXISTS）。

> 不要只用 GitHub Pages 静态托管此项目：GitHub Pages 不执行 `src/worker.mjs`，因此无法使用 D1 云端同步。使用 Cloudflare Workers 才能运行完整功能。

## 手机使用与旧记录迁移

1. 第一次用网络在 iPhone 的 Safari 打开自己的 workers.dev 网址。
2. Safari 分享 → Add to Home Screen（加入主画面）→ Open as Web App（打开为网页 App）→ Add。Android Chrome 也可以通过菜单安装或添加至主画面。
3. 从主画面打开，等待顶部「离线已就绪」。关闭网络测试是否仍能打开。
4. 旧版日记的网址与新 Cloudflare 网址不同，浏览器不会自动跨网址迁移记录：在旧版 App 的 设置 → 导出备份 JSON；到新版 App 的 设置 → 恢复备份 JSON。使用**实际保存过记录的同一主画面 App**导出，并保留原备份文件。
5. 新版 App 的 设置 → 私人云端同步，输入刚才创建的 SYNC_TOKEN，点击连接并同步。第一次成功后，会保存在这个设备，不必每次输入。
6. 断网仍可记录。联网且 App 打开时，会尝试自动同步；也可以立即同步。网页版关闭期间不承诺后台自动同步。

**若另一部手机也要使用**：在该手机安装同一 URL 的 App，然后使用同一私人同步密码。如果本机没有记录，会下载云端记录。如果本机和云端各有不同记录，会要求先备份再选择整份保留本机或云端；不会自动合并或无提示覆写。

## 数据及安全说明

- 只要不开启同步，日记继续在浏览器 localStorage 内储存，不会发送至服务器。
- 启用同步后，Worker 在同一 HTTPS 地址接收整个日记快照，用私人 Bearer token 授权。D1 仅有一个日记记录，包括当前 revision、JSON 数据及更新时间；不在静态网页公开任何日记数据。
- 同步冲突以 revision 原子条件更新防止静默覆写。此简单、单用户方案不做逐条多设备合并；如多个设备同时修改，需要人工选择。单次同步请求限 1.5 MB（多年大量文字记录可能需要将来迁移为逐条记录）。
- 同步密码保存在用户设备的 localStorage 内，方便下次使用；不要在公用手机或别人的浏览器输入密码。它并非多用户身份认证，不进行端到端加密；拥有账号的 Cloudflare 管理者可访问 D1。
- 密码泄漏时用 `npx wrangler secret put SYNC_TOKEN` 更换，再在手机断开连接并以新密码重新连接。此操作不删除 D1 日记。请保留导出 JSON，在清除浏览器资料、删除 App 或更换手机之前先备份。
- 原来 ChatGPT 托管的网站没有被修改。新项目使用你自己的 Cloudflare 账户。
- 数据库、Worker、GitHub 帐号的实际建立和部署由你完成，当前 ZIP 未包含任何账号、真实密码或个人日记。Cloudflare 使用额度和套餐费用以你帐号当时显示为准。

## 本地测试（无需 Cloudflare 帐号）

配置好 Database ID 后，设置本地开发密码：复制 `.dev.vars.example` 为 `.dev.vars`，修改为随机测试密钥，勿上传。

```powershell
npm test
npm run db:local
npm run dev
```

访问终端所提供的 localhost 地址。npm test 会测试 D1 SQL、权限校验、数据保存、离线到联网同步、新设备恢复及冲突处理（Node.js 内存 SQLite 模拟，不连接真实 Cloudflare 账户）。实际部署后，请用两台设备和暂时断网的方式确认。

## 官方资料

- D1 入门：https://developers.cloudflare.com/d1/get-started/
- Workers GitHub Builds：https://developers.cloudflare.com/workers/ci-cd/builds/
- Workers 静态资源配置：https://developers.cloudflare.com/workers/static-assets/binding/
- Secrets：https://developers.cloudflare.com/workers/wrangler/commands/workers/#secret
- D1 migrations：https://developers.cloudflare.com/d1/reference/migrations/
