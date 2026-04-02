const express = require('express');
const router = express.Router();
const { generateKey, listKeys, deleteKey, toggleKey } = require('../service/keyService');
const { addNode, updateNode, deleteNode, listNodes } = require('../service/nodeService');
const { queryLogs, getStats } = require('../service/logService');

function adminAuth(req, res, next) {
  const user = req.headers['x-admin-user'] || req.query.admin_user;
  const pass = req.headers['x-admin-pass'] || req.query.admin_pass;
  const config = require('../config');
  if (user === config.adminUser && pass === config.adminPass) {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
}

router.use(adminAuth);

// --- Nodes ---
router.get('/nodes', async (req, res) => {
  try { res.json(await listNodes()); } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/nodes', async (req, res) => {
  try {
    const { name, base_url, api_key, priority } = req.body;
    const id = await addNode(name, base_url, api_key, priority || 100);
    res.json({ id });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/nodes/:id', async (req, res) => {
  try {
    await updateNode(parseInt(req.params.id), req.body);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/nodes/:id', async (req, res) => {
  try {
    await deleteNode(parseInt(req.params.id));
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- Keys ---
router.get('/keys', async (req, res) => {
  try { res.json(await listKeys()); } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/keys', async (req, res) => {
  try {
    const { name, node_ids } = req.body;
    const key = await generateKey(name || '', node_ids || '');
    res.json({ key });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/keys/:key', async (req, res) => {
  try {
    await deleteKey(req.params.key);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/keys/:key/toggle', async (req, res) => {
  try {
    const { enabled } = req.body;
    await toggleKey(req.params.key, enabled);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- Logs ---
router.get('/logs', async (req, res) => {
  try {
    const { api_key, status_code, limit, offset } = req.query;
    const rows = await queryLogs({
      api_key,
      status_code: status_code ? parseInt(status_code) : undefined,
      limit: limit ? parseInt(limit) : 100,
      offset: offset ? parseInt(offset) : 0
    });
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- Stats ---
router.get('/stats', async (req, res) => {
  try { res.json(await getStats()); } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
