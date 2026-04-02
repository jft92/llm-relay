-- LLM Relay 数据库初始化脚本

CREATE DATABASE IF NOT EXISTS llm_relay CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE llm_relay;

-- 节点表
CREATE TABLE IF NOT EXISTS nodes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(64) NOT NULL COMMENT '节点名称',
  base_url VARCHAR(512) NOT NULL COMMENT 'API Base URL',
  api_key VARCHAR(256) NOT NULL COMMENT 'API Key',
  enabled TINYINT(1) DEFAULT 1 COMMENT '是否启用',
  priority INT DEFAULT 100 COMMENT '优先级，越小越优先',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- API Keys 表
CREATE TABLE IF NOT EXISTS api_keys (
  id INT AUTO_INCREMENT PRIMARY KEY,
  api_key VARCHAR(64) UNIQUE NOT NULL COMMENT 'API Key',
  name VARCHAR(128) DEFAULT '' COMMENT 'Key 名称/备注',
  node_ids VARCHAR(512) DEFAULT '' COMMENT '逗号分隔的节点ID列表',
  enabled TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 请求日志表
CREATE TABLE IF NOT EXISTS request_logs (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 插入示例节点
INSERT INTO nodes (name, base_url, api_key, priority) VALUES
  ('OpenAI', 'https://api.openai.com', 'your-openai-key-here', 100),
  ('Claude', 'https://api.anthropic.com', 'your-claude-key-here', 200);
