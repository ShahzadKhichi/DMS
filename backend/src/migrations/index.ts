export interface Migration {
  id: string;
  sql: string;
}

export const migrations: Migration[] = [
  {
    id: '001_initial_schema',
    sql: `
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY,
        email TEXT NOT NULL,
        username TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
        public_key TEXT NOT NULL,
        encrypted_private_key TEXT NOT NULL,
        private_key_iv TEXT NOT NULL,
        private_key_tag TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        failed_login_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email));
      CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx ON users (lower(username));

      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id UUID PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TIMESTAMPTZ NOT NULL,
        revoked_at TIMESTAMPTZ,
        replaced_by UUID,
        user_agent TEXT,
        ip TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS refresh_tokens_user_idx ON refresh_tokens(user_id);

      CREATE TABLE IF NOT EXISTS documents (
        id UUID PRIMARY KEY,
        owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        original_filename TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
        sha256 TEXT NOT NULL,
        storage_path TEXT NOT NULL,
        wrapped_dek TEXT NOT NULL,
        dek_iv TEXT NOT NULL,
        dek_tag TEXT NOT NULL,
        signature TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        integrity_status TEXT NOT NULL DEFAULT 'unverified'
          CHECK (integrity_status IN ('unverified', 'verified', 'tampered')),
        is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
        deleted_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS documents_owner_idx ON documents(owner_id);

      CREATE TABLE IF NOT EXISTS document_permissions (
        id UUID PRIMARY KEY,
        document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        grantee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        permission TEXT NOT NULL CHECK (permission IN ('viewer', 'editor')),
        granted_by UUID NOT NULL REFERENCES users(id),
        expires_at TIMESTAMPTZ,
        revoked_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (document_id, grantee_id)
      );
      CREATE INDEX IF NOT EXISTS document_permissions_grantee_idx
        ON document_permissions(grantee_id) WHERE revoked_at IS NULL;

      CREATE TABLE IF NOT EXISTS audit_logs (
        id BIGSERIAL PRIMARY KEY,
        event_type TEXT NOT NULL,
        actor_id UUID,
        actor_email TEXT,
        target_type TEXT,
        target_id TEXT,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        ip TEXT,
        user_agent TEXT,
        prev_hash TEXT NOT NULL,
        record_hash TEXT NOT NULL UNIQUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs(created_at DESC);
      CREATE INDEX IF NOT EXISTS audit_logs_actor_idx ON audit_logs(actor_id);
      CREATE INDEX IF NOT EXISTS audit_logs_target_idx ON audit_logs(target_type, target_id);

      CREATE TABLE IF NOT EXISTS idempotency_keys (
        user_id UUID NOT NULL,
        key TEXT NOT NULL,
        request_hash TEXT NOT NULL,
        status_code INTEGER,
        response_body JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL,
        PRIMARY KEY (user_id, key)
      );
      CREATE INDEX IF NOT EXISTS idempotency_expires_idx ON idempotency_keys(expires_at);

      CREATE OR REPLACE FUNCTION prevent_audit_modification() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'audit_logs is append-only; % is not permitted', TG_OP;
      END;
      $$ LANGUAGE plpgsql;

      DROP TRIGGER IF EXISTS audit_logs_no_modify ON audit_logs;
      CREATE TRIGGER audit_logs_no_modify
        BEFORE UPDATE OR DELETE ON audit_logs
        FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();

      DROP TRIGGER IF EXISTS audit_logs_no_truncate ON audit_logs;
      CREATE TRIGGER audit_logs_no_truncate
        BEFORE TRUNCATE ON audit_logs
        FOR EACH STATEMENT EXECUTE FUNCTION prevent_audit_modification();
    `,
  },
];
