# LLM Relay

中转大模型 API 服务，支持 Key 路由、自动重试、日志写入 MySQL。

## 快速开始

### 1. 初始化数据库

```bash
mysql -u root -p < sql/init.sql
```

### 2. 安装依赖

```bash
npm install
```

### 3. 配置

复制 `.env.example` 为 `.env`，填入 MySQL 和管理员账号信息。

### 4. 启动

```bash
npm start
```

## 管理 API

基础路径：`/admin`，认证方式：HTTP Basic（`x-admin-user` / `x-admin-pass` header）

### 节点管理

```bash
# 添加节点
curl -X POST http://localhost:3000/admin/nodes \
  -H "x-admin-user: admin" -H "x-admin-pass: admin123" \
  -H "Content-Type: application/json" \
  -d '{"name":"OpenAI","base_url":"https://api.openai.com","api_key":"sk-xxx","priority":100}'

# 节点列表
curl http://localhost:3000/admin/nodes -H "x-admin-user: admin" -H "x-admin-pass: admin123"
```

### Key 管理

```bash
# 生成 Key（指定可用的节点 IDs）
curl -X POST http://localhost:3000/admin/keys \
  -H "x-admin-user: admin" -H "x-admin-pass: admin123" \
  -H "Content-Type: application/json" \
  -d '{"name":"my-key","node_ids":"1,2"}'

# 返回：{ "key": "rl_xxxxxxxx..." }
```

### 日志 & 统计

```bash
curl http://localhost:3000/admin/logs -H "x-admin-user: admin" -H "x-admin-pass: admin123"
curl http://localhost:3000/admin/stats -H "x-admin-user: admin" -H "x-admin-pass: admin123"
```

## 客户端调用

```bash
# 聊天补全（把 YOUR_KEY 换成生成的 key）
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-4","messages":[{"role":"user","content":"Hello"}]}'

# 流式
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-4","messages":[{"role":"user","content":"Hello"}],"stream":true}'
```

## 核心功能

- **Key 路由**：每个 Key 可绑定多个节点，自动按优先级切换
- **自动重试**：当 outputTokens=0 时，自动切换到下一个节点重试（最多 2 次）
- **日志记录**：所有请求异步写入 MySQL，包含延迟、Token 数、错误信息
- **流式支持**：SSE 流式响应完整透传
