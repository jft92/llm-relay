const axios = require('axios');
const { getKey } = require('./keyService');
const { getNodesByIds } = require('./nodeService');
const { addLog } = require('./logService');

const MAX_RETRIES = 2;

async function proxyChat(req, res) {
  const authKey = req.headers['authorization']?.replace('Bearer ', '') ||
                  req.headers['x-api-key'];

  if (!authKey) {
    return res.status(401).json({ error: { message: 'Missing API key' } });
  }

  const keyRecord = await getKey(authKey);
  if (!keyRecord || !keyRecord.enabled) {
    return res.status(403).json({ error: { message: 'Invalid or disabled API key' } });
  }

  const nodeIds = keyRecord.node_ids
    ? keyRecord.node_ids.split(',').map(s => parseInt(s.trim())).filter(Boolean)
    : [];

  if (nodeIds.length === 0) {
    return res.status(500).json({ error: { message: 'No nodes configured for this key' } });
  }

  const nodes = await getNodesByIds(nodeIds);
  if (nodes.length === 0) {
    return res.status(500).json({ error: { message: 'No available nodes' } });
  }

  const { body, isStream } = await buildRequestBody(req);

  let lastError = null;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const node = nodes[attempt % nodes.length];
    const startTime = Date.now();

    try {
      const result = await callNode(node, body, isStream, req.headers);

      const latency = Date.now() - startTime;
      const { prompt_tokens = 0, completion_tokens = 0, total_tokens = 0 } = result.usage || {};

      // 检测 outputTokens 是否为 0
      if (!isStream && completion_tokens === 0 && attempt < MAX_RETRIES) {
        console.log(`[Proxy] Node ${node.id} returned 0 tokens, retrying...`);
        continue;
      }

      // 异步写日志
      addLog({
        api_key: authKey,
        node_id: node.id,
        model: body.model || '',
        prompt_tokens,
        completion_tokens,
        total_tokens,
        latency_ms: latency,
        status_code: 200,
        error_msg: ''
      });

      return result; // { status, data, isStream }
    } catch (err) {
      lastError = err;
      console.error(`[Proxy] Node ${node.id} failed (attempt ${attempt + 1}):`, err.message);
    }
  }

  // 所有节点都失败了
  const errorMsg = lastError?.message || 'All nodes failed';
  addLog({
    api_key: authKey,
    node_id: nodes[0].id,
    model: body.model || '',
    prompt_tokens: 0, completion_tokens: 0, total_tokens: 0,
    latency_ms: 0,
    status_code: 502,
    error_msg: errorMsg
  });

  return { status: 502, data: { error: { message: errorMsg } }, isStream: false };
}

async function callNode(node, body, isStream, headers) {
  const url = `${node.base_url.replace(/\/$/, '')}/v1/chat/completions`;
  const headersSent = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${node.api_key}`,
    'User-Agent': 'LLM-Relay/1.0'
  };

  if (isStream) {
    headersSent['Accept'] = 'text/event-stream';
  }

  const response = await axios.post(url, body, {
    headers: headersSent,
    responseType: isStream ? 'stream' : 'json',
    timeout: 120000,
    validateStatus: () => true
  });

  if (response.status !== 200) {
    const text = isStream ? '' : (response.data?.error?.message || `HTTP ${response.status}`);
    throw new Error(text);
  }

  return { status: 200, data: response.data, isStream };
}

function buildRequestBody(req) {
  const body = req.body || {};
  const isStream = body.stream === true;
  return { body, isStream };
}

async function proxyModels(req, res) {
  // 简化：直接返回通用模型列表
  res.json({
    object: 'list',
    data: [
      { id: 'gpt-4', object: 'model', created: 1687882411, owned_by: 'openai' },
      { id: 'gpt-3.5-turbo', object: 'model', created: 1677610602, owned_by: 'openai' }
    ]
  });
}

module.exports = { proxyChat, proxyModels };
