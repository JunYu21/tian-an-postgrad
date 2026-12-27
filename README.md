<img width="1275" height="704" alt="image" src="https://github.com/user-attachments/assets/98a5bca2-3b2f-466d-8aa9-7fb3e0fd5d2b" />


# 题岸 · 考研备考台

个人考研备考工作台：今日待办、多文档分屏学习、资料助手与资料后台。

- 前端：Vite + React（`src/client`）
- 后端：Cloudflare Worker（`src/worker.ts`，D1 存元数据 / 检索文字，KV 存上传文件分片、提取文字与 Word 预览）
- 静态资源：Worker Assets，构建产物在 `dist/`

## 一、本机使用：双击就用（已配置好）

- 双击桌面快捷方式 **「题岸（本地）」**（或项目根目录的 `题岸.bat`），同一个脚本负责启动和停止：
  - 服务未运行 → 后台静默启动本地服务，约 3~6 秒后自动打开浏览器 `http://127.0.0.1:8787`。没有黑窗口，也不用手动敲命令。
  - 服务已在运行 → 再双击一次即停止本地服务（只结束 node / workerd 进程，不影响其他程序）。
- **数据位置**：`.wrangler\state\`（本地 D1 + KV，首次启动自动建表并写入种子资料）。数据只存在这台电脑上，备份 / 迁移就是复制这个目录。
- 改了代码后：双击 `题岸.bat` 停止服务，再双击一次重新启动；脚本发现 `src/` 比构建产物新会自动重新构建。
- 手动等价命令：`npm install` → `npm run build` → `npm start`（即 `wrangler dev --port 8787 --ip 127.0.0.1`）。
- 注意：`npm run dev` 只是纯 vite 前端开发服务器，**没有 `/api` 后端**，不能用来完整体验应用。
- 本地模式完全离线可用。

## 二、项目结构

```
src/client/     前端页面与组件（React）
src/shared/     前后端共用类型、常量、种子数据
src/worker.ts   Worker 后端：/api/* 接口 + 分片上传 + 本地检索问答
public/         PWA 图标、manifest、service worker
dist/           构建产物（npm run build 生成，不入库）
.wrangler/      本地开发状态：state/ 是本地数据库与文件，dev.log 是最近一次启动日志
题岸.bat        本地服务一键开关：未运行时启动并打开浏览器，运行时停止（GBK 编码）
```
