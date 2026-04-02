const express = require('express');
const router = express.Router();
const { proxyChat, proxyModels } = require('../service/proxyService');
const { getKey } = require('../service/keyService');

router.use(async (req, res, next) => {
  // 拦截所有 /v1 请求，先验证 key
  const authKey = req.headers['authorization']?.replace('Bearer ', '') ||
                  req.headers['x-api-key'];
  if (!authKey) {
    return res.status(401).json({ error: { message: 'Missing API key' } });
  }
  const keyRecord = await getKey(authKey);
  if (!keyRecord || !keyRecord.enabled) {
    return res.status(403).json({ error: { message: 'Invalid or disabled API key' } });
  }
  req.apiKey = authKey;
  next();
});

router.post('/chat/completions', async (req, res, next) => {
  try {
    const result = await proxyChat(req, res);

    if (result.isStream) {
      // 流式响应直接 pipe
      res.setHeader('Content-Type', 'text/event-stream');
      result.data.pipe(res);
    } else {
      res.status(result.status).json(result.data);
    }
  } catch (err) {
    console.error('[Proxy] Error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: { message: 'Proxy error' } });
    }
  }
});

router.get('/models', proxyModels);

module.exports = router;
