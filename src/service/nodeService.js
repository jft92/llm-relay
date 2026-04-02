const { query } = require('../db');

async function addNode(name, baseUrl, apiKey, priority = 100) {
  const result = await query(
    'INSERT INTO nodes (name, base_url, api_key, priority) VALUES (?, ?, ?, ?)',
    [name, baseUrl, apiKey, priority]
  );
  return result.insertId;
}

async function updateNode(id, fields) {
  const allowed = ['name', 'base_url', 'api_key', 'enabled', 'priority'];
  const sets = [];
  const values = [];
  for (const [k, v] of Object.entries(fields)) {
    if (allowed.includes(k)) {
      sets.push(`${k} = ?`);
      values.push(v);
    }
  }
  if (sets.length === 0) return;
  values.push(id);
  await query(`UPDATE nodes SET ${sets.join(', ')} WHERE id = ?`, values);
}

async function deleteNode(id) {
  await query('DELETE FROM nodes WHERE id = ?', [id]);
}

async function listNodes() {
  return await query('SELECT * FROM nodes ORDER BY priority ASC, id ASC');
}

async function getNodeById(id) {
  const rows = await query('SELECT * FROM nodes WHERE id = ? AND enabled = 1', [id]);
  return rows[0] || null;
}

async function getNodesByIds(ids) {
  if (!ids || ids.length === 0) return [];
  const placeholders = ids.map(() => '?').join(',');
  return await query(
    `SELECT * FROM nodes WHERE id IN (${placeholders}) AND enabled = 1 ORDER BY priority ASC`,
    ids
  );
}

module.exports = { addNode, updateNode, deleteNode, listNodes, getNodeById, getNodesByIds };
