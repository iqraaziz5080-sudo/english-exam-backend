# 后端部署指南

> 网页前端已上线（CloudStudio 沙箱），但要用真实 AI 必须部署后端。
> 后端必须是 **公网 HTTPS**（浏览器不允许从 HTTPS 页面调 HTTP 接口）。
>
> 以下两个方案任选其一。**先用方案 A 跑通看效果，想长期用再上方案 B。**

---

## 方案 A：cpolar 内网穿透（5 分钟，推荐先试）

**原理**：本机运行后端 → cpolar 把 localhost 暴露到公网 HTTPS → 填到网页里

### 步骤 1：配置 API Key

```bash
cd backend
cp .env.example .env
```

用记事本打开 `backend/.env`，把 `MODEL_API_KEY=sk-your-qwen-api-key` 改成你真实的 API Key，保存。

> 只需要改 `MODEL_API_KEY` 这一行，其他默认即可（默认用通义千问）。
> 如果你用的是 DeepSeek/智谱/豆包，把对应的注释行取消注释，把 qwen 那几行注释掉。

### 步骤 2：启动后端

```bash
cd backend
npm start
```

看到以下输出说明成功：
```
========================================
  英语命题助手 - AI 后端服务已启动
  地址: http://localhost:3000
  模型: qwen / qwen-plus
========================================
```

浏览器打开 `http://localhost:3000/api/health`，看到 `{"status":"ok","model":"qwen"}` 就对了。

> 这个窗口不要关，后端在运行。

### 步骤 3：下载 cpolar

去 https://www.cpolar.com/ 下载 Windows 版，安装后注册一个免费账号。

### 步骤 4：暴露到公网

打开 cpolar，在 Web UI 界面（浏览器访问 `http://localhost:9200`）：
1. 点击「隧道管理」→「创建隧道」
2. 隧道名称：`english-api`
3. 协议：`http`
4. 本地地址：`3000`
5. 端口类型：随机域名（免费版）
6. 点击「创建」

创建后点击「在线隧道列表」，找到这条隧道，复制公网地址（类似 `https://abc123.r2.cpolar.cn`）。

### 步骤 5：填到网页

打开网页版 → 「我的」→「后端地址配置」→ 填入 cpolar 的公网地址（**不要带末尾斜杠**）→ 保存。

搞定！现在网页版可以用真实 AI 了。

> **注意**：cpolar 免费版每次重启隧道 URL 会变，需要重新填。本机关机后端就断了。想长期用看方案 B。

---

## 方案 B：Gitee + Render（30 分钟，长期使用）

**原理**：代码传到 Gitee → Render 免费托管 → 自动 HTTPS → 永久公网地址

### 步骤 1：注册 Gitee

去 https://gitee.com 注册账号（可用邮箱/手机号）。

### 步骤 2：创建仓库

1. 登录 Gitee → 右上角 `+` →「新建仓库」
2. 仓库名称：`english-exam-backend`
3. 设为**公开**
4. 勾选「初始化仓库」
5. 点击「创建」

### 步骤 3：上传代码

在 Gitee 仓库页面点击「上传文件」，把 `backend/` 目录下的 **所有文件**（除了 `node_modules`）拖进去：
- `server.js`
- `package.json`
- `.env.example`（重命名为 `.env`，并填入你的真实 API Key）

> ⚠️ 上传前确保 `.env` 里的 `MODEL_API_KEY` 已填入真实 Key。

提交信息写「初始化后端代码」，点击「提交」。

### 步骤 4：注册 Render

去 https://render.com 注册账号（可用 Google 或邮箱）。

### 步骤 5：创建 Web Service

1. 登录 Render → Dashboard →「New +」→「Web Service」
2. 选择「Build and deploy from a Git repository」
3. 在「Public Git URL」处粘贴你的 Gitee 仓库地址（如 `https://gitee.com/你的用户名/english-exam-backend.git`）
4. 点击「Continue」

### 步骤 6：配置部署

| 配置项 | 填入值 |
|--------|--------|
| Name | `english-exam-api` |
| Region | Singapore（离中国最近）|
| Branch | `master` |
| Runtime | Node |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Instance Type | Free |

展开「Environment Variables」，添加：

| Key | Value |
|-----|-------|
| `MODEL_API_KEY` | 你的真实 API Key |
| `MODEL_PROVIDER` | qwen |
| `MODEL_NAME` | qwen-plus |
| `MODEL_BASE_URL` | `https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions` |

> 如果你用的是其他模型，对应修改 PROVIDER/NAME/BASE_URL。

点击「Create Web Service」，等待 2-3 分钟构建完成。

### 步骤 7：拿到公网地址

部署成功后，Render 会给你一个地址，类似：
```
https://english-exam-api.onrender.com
```

测试一下：浏览器打开 `https://english-exam-api.onrender.com/api/health`，看到 `{"status":"ok","model":"qwen"}` 就成功了。

### 步骤 8：填到网页

打开网页版 →「我的」→「后端地址配置」→ 填入 Render 地址（**不带末尾斜杠**）→ 保存。

搞定！永久可用。

> **Render 免费版限制**：15 分钟无请求会休眠，下次访问需要 30-60 秒冷启动。日常使用没问题，首次访问慢一点而已。

---

## 常见问题

**Q: 填了后端地址还是 "Failed to fetch"？**
- 检查地址是否带 `https://`
- 检查地址末尾不要带斜杠 `/`
- 检查后端是否在运行（方案 A）或是否已部署成功（方案 B）
- 浏览器按 F12 → Console 看具体错误信息

**Q: 报 "模型 API 调用失败"？**
- API Key 填错了，检查 `.env` 或 Render 环境变量
- 模型名不对，检查 `MODEL_NAME` 和 `MODEL_BASE_URL` 是否匹配

**Q: 想换模型怎么办？**
改 `.env`（方案 A）或 Render 环境变量（方案 B）里的 `MODEL_PROVIDER` / `MODEL_NAME` / `MODEL_BASE_URL`，参考 `.env.example` 里的注释。

**Q: 方案 A 的 cpolar 地址每次重启都变，能固定吗？**
cpolar 免费版不支持固定域名。需要固定的话用方案 B（Render）或升级 cpolar 付费版。
