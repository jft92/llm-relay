const express = require('express');
const config = require('./config');
const { close: closeDb } = require('./db');
const { startFlush, stopFlush } = require('./service/logService');
const adminRouter = require('./route/admin');
const proxyRouter = require('./route/proxy');

const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(express.text({ limit: '10mb' }));

// 健康检查
app.get('/health', (req, res) => res.json({ ok: true }));

// 管理 API
app.use('/admin', adminRouter);

// 中转 API（需要 API Key）
app.use('/v1', proxyRouter);

// 启动
const server = app.listen(config.port, () => {
  console.log(`[LLM Relay] running on http://0.0.0.0:${config.port}`);
  console.log(`[LLM Relay] admin: ${config.adminUser}/${config.adminPass}`);
  startFlush();
});

// 优雅关闭
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

function shutdown() {
  console.log('[LLM Relay] shutting down...');
  stopFlush();
  server.close(async () => {
    await closeDb();
    console.log('[LLM Relay] bye');
    process.exit(0);
  });
}
