// backend/server.js - AI 后端服务（Node.js + Express）
// 支持通过 .env 文件配置模型 API Key

require('dotenv').config()

const express = require('express')
const cors = require('cors')

const app = express()
const PORT = process.env.PORT || 3000

// 中间件
app.use(cors())
app.use(express.json({ limit: '10mb' }))

// ============ 模型接入配置 ============
// 方式一：直接调用国产大模型 API（推荐）
// 支持的模型：通义千问 / 智谱GLM / DeepSeek / 文心一言 / 豆包
// 这里以通义千问为例，其他模型替换 API 地址和格式即可

const MODEL_CONFIG = {
  provider: process.env.MODEL_PROVIDER || 'qwen',
  apiKey: process.env.MODEL_API_KEY || 'your-api-key-here',
  model: process.env.MODEL_NAME || 'qwen-plus',
  baseUrl: process.env.MODEL_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'
}

// 各模型的 API 地址参考：
// 通义千问: https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions (OpenAI 兼容格式)
// 智谱GLM: https://open.bigmodel.cn/api/paas/v4/chat/completions (OpenAI 兼容格式)
// DeepSeek: https://api.deepseek.com/v1/chat/completions (OpenAI 兼容格式)
// 文心一言: https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/...
// 豆包:    https://ark.cn-beijing.volces.com/api/v3/chat/completions (OpenAI 兼容格式)

// ============ 调用大模型 ============
async function callModel(prompt) {
  const body = {
    model: MODEL_CONFIG.model,
    messages: [
      {
        role: 'system',
        content: '你是一位专业的英语教学与命题专家，精通中国英语课程标准和SOLO分类评价理论。请用中文回答，内容专业、准确、实用。'
      },
      { role: 'user', content: prompt }
    ],
    temperature: 0.7,
    max_tokens: 4096,
    stream: false
  }

  const response = await fetch(MODEL_CONFIG.baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${MODEL_CONFIG.apiKey}`
    },
    body: JSON.stringify(body)
  })

  if (!response.ok) {
    const err = await response.text()
    throw new Error(`模型 API 调用失败: ${response.status} ${err}`)
  }

  const data = await response.json()
  return data.choices[0].message.content
}

// 流式调用（可选，用于提升体验）
async function callModelStream(prompt, onChunk) {
  const body = {
    model: MODEL_CONFIG.model,
    messages: [
      {
        role: 'system',
        content: '你是一位专业的英语教学与命题专家，精通中国英语课程标准和SOLO分类评价理论。请用中文回答，内容专业、准确、实用。'
      },
      { role: 'user', content: prompt }
    ],
    temperature: 0.7,
    max_tokens: 4096,
    stream: true
  }

  const response = await fetch(MODEL_CONFIG.baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${MODEL_CONFIG.apiKey}`
    },
    body: JSON.stringify(body)
  })

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop()
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        const json = line.slice(6).trim()
        if (json === '[DONE]') return
        try {
          const chunk = JSON.parse(json)
          const content = chunk.choices[0]?.delta?.content
          if (content) onChunk(content)
        } catch (e) { /* skip */ }
      }
    }
  }
}

// ============ API 接口 ============

// 根路径 - 友好的欢迎页面（方便验证后端是否在线）
app.get('/', (req, res) => {
  res.send(`
    <html><head><meta charset="utf-8"><title>英语命题助手 API</title>
    <style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f5f6f8}
    .box{text-align:center;padding:40px;background:#fff;border-radius:16px;box-shadow:0 2px 12px rgba(0,0,0,.1)}
    h1{color:#4a90d9} p{color:#8a8a8e;margin:8px 0}
    .ok{color:#34c759;font-weight:bold;font-size:20px}</style></head>
    <body><div class="box">
      <h1>📚 英语命题助手</h1>
      <p class="ok">✓ 后端服务在线</p>
      <p>模型：${MODEL_CONFIG.provider} / ${MODEL_CONFIG.model}</p>
      <p>API：<a href="/api/health">/api/health</a> | <a href="/api/ai/execute">/api/ai/execute</a></p>
      <p style="margin-top:16px;font-size:13px;color:#c0c4cc">在网页「我的」页面填入此地址即可使用</p>
    </div></body></html>
  `)
})

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', model: MODEL_CONFIG.provider })
})

// 执行 AI 功能
app.post('/api/ai/execute', async (req, res) => {
  try {
    const { feature_id, prompt, inputs, stream } = req.body

    if (!prompt) {
      return res.status(400).json({ message: '缺少 prompt 参数' })
    }

    console.log(`[AI] 功能: ${feature_id}, 输入:`, Object.keys(inputs || {}))

    if (stream) {
      // 流式响应
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection', 'keep-alive')

      await callModelStream(prompt, (chunk) => {
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`)
      })
      res.write('data: [DONE]\n\n')
      res.end()
    } else {
      // 普通响应
      const result = await callModel(prompt)
      res.json({ result, feature_id })
    }
  } catch (err) {
    console.error('[AI Error]', err.message)
    res.status(500).json({ message: err.message || 'AI 服务内部错误' })
  }
})

// ============ 启动服务 ============
app.listen(PORT, () => {
  console.log(`\n========================================`)
  console.log(`  英语命题助手 - AI 后端服务已启动`)
  console.log(`  地址: http://localhost:${PORT}`)
  console.log(`  模型: ${MODEL_CONFIG.provider} / ${MODEL_CONFIG.model}`)
  console.log(`  健康检查: http://localhost:${PORT}/api/health`)
  console.log(`========================================\n`)
  console.log(`在小程序「我的」页面配置后端地址为: http://localhost:${PORT}`)
  console.log(`（开发阶段可用，正式上线需部署到 HTTPS 服务器）\n`)
})
