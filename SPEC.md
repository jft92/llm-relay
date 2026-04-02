# LLM Relay — 中转大模型 API 转发服务

## 1. 项目概述

**项目名称：** LLM Relay
**类型：** Node.js 后端服务（Express）
**核心功能：** 将客户端请求中转到各大 LLM API 提供商（OpenAI 兼容格式），支持 Key 路由、自定义节点、日志记录、错误自动重试。
**目标用户：** 需要通过中转访问大模型 API 的开发者

---

## 2. 功能列表

### 2.1 Key 管理
- 生成唯一 API Key（支持指定路由节点）
- 每个 Key 可绑定多个路由节点（负载均衡/自动切换）
- Key 的启用/禁用管理
- Key 列表查询

### 2.2 路由节点管理
- 添加/编辑/删除 LLM API 节点（URL + API Key）
- 支持 OpenAI 兼容格式（`/v1/chat/completions`）
- 节点可用性检测（主动探活）

### 2.3 请求中转
- 接收客户端请求（携带 API Key）
- 根据 Key 路由到对应节点
- 透传 body，代理响应流（流式输出）
- 自动重试机制：检测响应中 outputTokens=0 或无有效内容时，自动切换到备用节点重试

### 2.4 日志记录（写入 MySQL）
- 记录每次请求：Key、节点、耗时、状态码、Token 数量、错误信息
- 存储到 MySQL 数据库
- 支持按时间、Key、状态查询日志

### 2.5 Web 管理界面
- 查看 Key 列表
- 查看节点列表
- 查看请求日志
- 简单的监控面板（QPS、成功率）

---

## 3. 技术栈

- **Runtime：** Node.js
- **框架：** Express
- **数据库：** MySQL
- **ORM：** mysql2（原生 SQL，轻量）
- **认证：** API Key 放在 `Authorization: Bearer <key>` 或 `X-API-Key` header

---

## 4. 数据库设计

### 表：nodes（节点）
```sql
CREATE TABLE nodes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(64) NOT NULL COMMENT '节点名称',
  base_url VARCHAR(512) NOT NULL COMMENT 'API Base URL',
  api_key VARCHAR(256) NOT NULL COMMENT 'API Key',
  enabled TINYINT(1) DEFAULT 1 COMMENT '是否启用',
  priority INT DEFAULT 100 COMMENT '优先级，越小越优先',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### 表：keys（API Keys）
```sql
CREATE TABLE api_keys (
  id INT AUTO_INCREMENT PRIMARY KEY,
  key VARCHAR(64) UNIQUE NOT NULL COMMENT 'API Key',
  name VARCHAR(128) DEFAULT '' COMMENT 'Key 名称/备注',
  node_ids VARCHAR(512) DEFAULT '' COMMENT '逗号分隔的节点ID列表',
  enabled TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### 表：logs（请求日志）
```sql
CREATE TABLE request_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  api_key VARCHAR(64) NOT NULL,
  node_id INT DEFAULT NULL,
  model VARCHAR(128) DEFAULT '',
  prompt_tokens INT DEFAULT 0,
  completion_tokens INT DEFAULT 0,
  total_tokens INT DEFAULT 0,
  latency_ms INT DEFAULT 0,
  status_code INT DEFAULT 0,
  error_msg TEXT DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_api_key (api_key),
  INDEX idx_created_at (created_at),
  INDEX idx_status_code (status_code)
);
```

---

## 5. API 设计

### 管理 API（可选，带简单 auth）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /admin/nodes | 节点列表 |
| POST | /admin/nodes | 添加节点 |
| PUT | /admin/nodes/:id | 更新节点 |
| DELETE | /admin/nodes/:id | 删除节点 |
| GET | /admin/keys | Key 列表 |
| POST | /admin/keys | 生成 Key |
| DELETE | /admin/keys/:key | 删除 Key |
| GET | /admin/logs | 日志列表 |
| GET | /admin/stats | 监控统计 |

### 中转 API（供客户端调用）

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /v1/chat/completions | 聊天补全（流式/非流式） |
| GET | /v1/models | 模型列表（透传） |

---

## 6. 核心逻辑

### 路由选择
1. 根据请求中的 API Key 找到对应的 `node_ids`
2. 按 `priority` 排序，依次尝试调用
3. 若调用失败或 outputTokens=0，切换下一个节点重试
4. 最多重试 2 次

### outputTokens=0 检测
- 非流式：解析响应 JSON，检测 `usage.completion_tokens === 0`
- 流式（ SSE）：检测是否在合理 token 数内无有效 content 返回

### 日志写入
- 异步写入 MySQL，不阻塞响应
- 批量写入优化（每 100 条或每 5 秒 flush 一次）

---

## 7. 项目结构

```
llm-relay/
├── SPEC.md
├── package.json
├── src/
│   ├── index.js          # 入口，HTTP Server
│   ├── config.js         # 数据库/应用配置
│   ├── db.js             # MySQL 连接
│   ├── route/
│   │   ├── admin.js      # 管理 API
│   │   └── proxy.js      # 中转 API
│   ├── service/
│   │   ├── keyService.js    # Key 管理
│   │   ├── nodeService.js   # 节点管理
│   │   ├── proxyService.js  # 中转逻辑 + 重试
│   │   └── logService.js    # 日志写入
│   └── util/
│       └── tokenCounter.js  # token 估算
├── sql/
│   └── init.sql          # 建表语句
└── README.md
```

---

## 8. 验收标准

1. ✅ 能通过 admin API 创建节点和生成 key
2. ✅ 携带正确 key 的请求能正确代理到目标 LLM API 并返回结果
3. ✅ 流式响应能完整透传
4. ✅ 当 outputTokens=0 时自动重试到备用节点
5. ✅ 所有请求日志正确写入 MySQL
6. ✅ admin 界面能查看节点、key、日志
