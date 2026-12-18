# ascii-pond

基于 **Next.js 16 + React 19 + TypeScript** 构建的个人交互网站，包含 Canvas 2D ASCII 锦鲤池塘、中英文切换、明暗主题、带章节目录的视频演示页、3D 旋转项目卡片，以及可选的口令保护访问监控面板。

> 视觉风格与池塘交互灵感来自 [daoho.dev](https://www.daoho.dev/)，本仓库为独立重构的 Next.js / TypeScript 实现。

## 快速开始

需要 Node.js 22+ 与 npm：

```bash
npm ci
npm run dev
```

打开 `http://127.0.0.1:8082/` 即可预览。

生产构建与启动：

```bash
npm run typecheck
npm run build
npm start
```

## 个人化配置（本地私有覆盖）

为了在开源仓库中避免泄露个人隐私（邮箱、备案号、自定义头像、视频 ID 与私密素材），所有个人信息均通过 `.gitignore` 隔离：

1. 将 [`site-config.example.json`](./site-config.example.json) 复制为 `.local/site-config.json`，按需填写你的站点名称、简介、联系方式、项目封面与演示视频配置。
2. 将私有图片/Logo/封面放入 `public/private/`，并在 `.local/site-config.json` 中以 `/private/...` 路径引用。
3. 未创建 `.local/site-config.json` 时，项目会自动使用干净的开源默认占位内容直接运行。

如需在本地已有私有配置的情况下验证开源公开版构建：

```powershell
$env:PUBLIC_BUILD="1"; npm run build
```

## 可选：隐藏访问监控页（`/monitor`）

在部署环境中设置 `MONITOR_SECRET`（至少 6 位口令）与持久化目录 `MONITOR_DATA_DIR` 后，即可启用口令保护的 `/monitor` 页面，记录页面停留时长、滚动阅读深度与视频播放进度。未配置 `MONITOR_SECRET` 时，`/monitor` 默认返回 `404`。

## 目录结构

```text
src/app/                 Next.js App Router 页面、API 路由与样式
src/components/          导航、主题、锦鲤池塘、演示播放器、关于页与监控面板组件
src/content/             默认站点文案、技术栈与占位数据
src/lib/                 Canvas 锦鲤引擎、元数据、配置加载与监控存储
public/                  公共字体、UI 图标与默认静态资源
public/private/          Git 忽略的个人私有素材目录
.local/                  Git 忽略的个人配置与本地部署参数
site-config.example.json .local/site-config.json 的配置示例模板
```

`src/app/reference.css` 与 `src/app/site.css` 均为手写纯 CSS（未使用 Tailwind 编译器）。
