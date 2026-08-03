# 英语命题助手 - 后端 AI 方案

## 架构概览

```
小程序前端 ──→ 后端服务(Express) ──→ 大模型 API
                │
                ├── 接收功能ID + 用户输入
                ├── （可选）拼装/增强 Prompt
                ├── 转发到大模型
                ├── 支持流式/非流式
                └── 返回结果给小程序
```

小程序端已经内置了完整的 Prompt 模板（见 `miniprogram/config/features.js`），后端只需要透传给大模型即可。如果后续需要做 Prompt 统一管理、使用码校验、用量统计等，可以在后端扩展。

---

## 快速启动

```bash
cd backend
npm install

# 配置模型 API Key（以通义千问为例）
# 方式一：环境变量
export MODEL_API_KEY="sk-your-api-key"

# 方式二：直接修改 server.js 中的 MODEL_CONFIG.apiKey

# 启动
npm start
```

启动后服务运行在 `http://localhost:3000`。

在小程序「我的」页面点击「后端地址配置」，输入 `http://localhost:3000` 即可对接。

> ⚠️ 开发阶段微信开发者工具需开启「不校验合法域名」（已在 project.config.json 中配置 `urlCheck: false`）。正式上线需部署到 HTTPS 服务器并在小程序后台配置域名白名单。

---

## 模型接入建议

所有主流国产大模型都提供了 OpenAI 兼容接口，切换成本极低：

| 模型 | 提供商 | API 地址 | 推荐场景 | 价格 |
|------|--------|---------|---------|------|
| qwen-plus | 通义千问(阿里) | dashscope.aliyuncs.com | 通用，效果好 | ¥0.008/千token |
| glm-4-plus | 智谱AI | open.bigmodel.cn | 中文理解强 | ¥0.05/千token |
| deepseek-chat | DeepSeek | api.deepseek.com | 性价比最高 | ¥0.001/千token |
| ernie-4.0 | 文心一言(百度) | aip.baidubce.com | 生态集成 | ¥0.12/千token |
| doubao-pro | 豆包(字节) | ark.cn-beijing.volces.com | 响应快 | ¥0.005/千token |

**推荐方案**：
- **性价比优先**：DeepSeek（极便宜，效果不错）
- **效果优先**：通义千问 qwen-plus 或 智谱 glm-4-plus
- **已有云服务**：用对应云厂商的模型（阿里云→通义，腾讯云→混元，百度云→文心）

切换模型只需修改 `server.js` 中的 `MODEL_CONFIG`：
```js
const MODEL_CONFIG = {
  provider: 'deepseek',
  apiKey: 'your-key',
  model: 'deepseek-chat',
  baseUrl: 'https://api.deepseek.com/v1/chat/completions'
}
```

---

## API 接口文档

### 1. 健康检查
```
GET /api/health
```
响应：
```json
{ "status": "ok", "model": "qwen" }
```

### 2. 执行 AI 功能
```
POST /api/ai/execute
Content-Type: application/json
```

请求体：
```json
{
  "feature_id": "text-adapt",
  "prompt": "你是一位资深英语教材编辑...（完整 prompt）",
  "inputs": { "text": "...", "level": "高中" },
  "stream": false
}
```

**非流式响应**：
```json
{
  "result": "改编后文本...",
  "feature_id": "text-adapt"
}
```

**流式响应**（`stream: true`）：
```
data: {"chunk":"改"}

data: {"chunk":"编"}

data: {"chunk":"后"}

data: [DONE]
```

---

## 部署方案

### 方案 A：传统服务器部署（推荐）
- 购买云服务器（阿里云/腾讯云轻量级即可，2核4G足够）
- 安装 Node.js 18+
- 用 PM2 守护进程：`pm2 start server.js`
- 配置 Nginx 反向代理 + HTTPS 证书（可用 Let's Encrypt 免费证书）
- 在小程序后台配置域名白名单

### 方案 B：Serverless 部署
- **腾讯云函数 SCF**：将 server.js 逻辑拆为云函数，自动扩缩容
- **阿里云函数计算 FC**：同理
- 优点：无需维护服务器，按量付费
- 缺点：冷启动延迟，流式响应需特殊处理

### 方案 C：微信云开发（最省事）
- 直接用微信云函数，无需域名配置、无需服务器
- 在 `cloudfunctions/` 下创建云函数，调用大模型 API
- 小程序端用 `wx.cloud.callFunction` 调用
- **缺点**：云函数有超时限制（默认3秒，可调至60秒），长文本生成可能超时

---

## 后续扩展方向

1. **Prompt 后端化管理**：将 Prompt 模板从客户端迁到后端，方便统一更新迭代
2. **使用码 / 付费**：增加 `/api/verify-code` 接口，校验使用码有效性后再放行 AI 调用
3. **用量统计**：记录每次调用的 token 消耗，按用户/功能维度统计
4. **历史记录云端同步**：将本地历史同步到后端，支持多设备查看
5. **知识库增强（RAG）**：接入 IMA 知识库或自建向量库，让 AI 基于你的教学资料回答
6. **多模型路由**：不同功能路由到不同模型（如简单任务用便宜模型，复杂任务用强模型）
