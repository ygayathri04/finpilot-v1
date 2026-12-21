-- Optional: semantic search (RAG). Needs the pgvector image: pgvector/pgvector:pg17
-- The vector dimension must match EMBEDDING_DIMS (default 768).
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS news_chunks (
    id BIGSERIAL PRIMARY KEY,
    symbol VARCHAR(20) NOT NULL,
    title TEXT,
    content TEXT NOT NULL,
    source_url TEXT,
    category TEXT,
    published_at TIMESTAMP,
    content_hash CHAR(40) NOT NULL UNIQUE,
    embedding vector(768) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_news_chunks_symbol ON news_chunks(symbol, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_chunks_embedding ON news_chunks USING hnsw (embedding vector_cosine_ops);
