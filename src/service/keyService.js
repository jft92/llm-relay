const { query } = require('../db');
const { v4: uuidv4 } = require('uuid');

async function generateKey(name, nodeIds) {
  const key = 'rl_' + uuidv4().replace(/-/g, '');
  await query(
    'INSERT INTO api_keys (api_key, name, node_ids) VALUES (?, ?, ?)',
    [key, name || '', nodeIds || '']
  );
  return key;
}

async function getKey(key) {
  const rows = await query('SELECT * FROM api_keys WHERE api_key = ?', [key]);
  return rows[0] || null;
}

async function listKeys() {
  return await query('SELECT * FROM api_keys ORDER BY created_at DESC');
}

async function deleteKey(key) {
  await query('DELETE FROM api_keys WHERE api_key = ?', [key]);
}

async function toggleKey(key, enabled) {
  await query('UPDATE api_keys SET enabled = ? WHERE api_key = ?', [enabled ? 1 : 0, key]);
}

module.exports = { generateKey, getKey, listKeys, deleteKey, toggleKey };
