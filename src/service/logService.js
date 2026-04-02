const { query } = require('../db');

const BUFFER_SIZE = 100;
const FLUSH_INTERVAL_MS = 5000;

const buffer = [];
let flushTimer = null;

function addLog(entry) {
  buffer.push(entry);
  if (buffer.length >= BUFFER_SIZE) flush();
}

async function flush() {
  if (buffer.length === 0) return;
  const logs = buffer.splice(0, buffer.length);
  const values = logs.map(l => [
    l.api_key, l.node_id, l.model, l.prompt_tokens,
    l.completion_tokens, l.total_tokens, l.latency_ms,
    l.status_code, l.error_msg
  ]);
  try {
    await query(
      `INSERT INTO request_logs (api_key, node_id, model, prompt_tokens,
       completion_tokens, total_tokens, latency_ms, status_code, error_msg)
       VALUES ${values.map(() => '(?,?,?,?,?,?,?,?,?)').join(',')}`,
      values.flat()
    );
  } catch (err) {
    console.error('[LogService] flush error:', err.message);
  }
}

function startFlush() {
  flushTimer = setInterval(flush, FLUSH_INTERVAL_MS);
}

function stopFlush() {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  flush();
}

async function queryLogs({ api_key, status_code, limit = 100, offset = 0 }) {
  let sql = 'SELECT * FROM request_logs WHERE 1=1';
  const params = [];
  if (api_key) { sql += ' AND api_key = ?'; params.push(api_key); }
  if (status_code) { sql += ' AND status_code = ?'; params.push(status_code); }
  sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);
  return await query(sql, params);
}

async function getStats() {
  const total = await query('SELECT COUNT(*) as c FROM request_logs')[0].c;
  const errors = await query('SELECT COUNT(*) as c FROM request_logs WHERE status_code >= 400')[0].c;
  const today = await query(
    "SELECT COUNT(*) as c FROM request_logs WHERE DATE(created_at) = CURDATE()"
  )[0].c;
  const avgLatency = await query('SELECT AVG(latency_ms) as avg FROM request_logs')[0].avg || 0;
  return { total, errors, today, avgLatency: Math.round(avgLatency) };
}

module.exports = { addLog, flush, startFlush, stopFlush, queryLogs, getStats };
