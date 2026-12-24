-- One-time cutover from the deployed single-owner database after schema.sql.
-- Bind the verified owner's email as the only parameter to the first INSERT.
ALTER TABLE library RENAME TO previous_library;
ALTER TABLE prompts RENAME TO previous_prompts;
ALTER TABLE access RENAME TO previous_access;
INSERT INTO accounts(google_sub,email,role,rev,meta)
  SELECT owner,?,'owner',rev,meta FROM previous_library WHERE id=1;
INSERT INTO account_prompts(account_id,id,share,data)
  SELECT a.id,p.id,p.share,p.data FROM previous_prompts p
  JOIN previous_library l ON l.id=1 JOIN accounts a ON a.google_sub=l.owner;
INSERT INTO account_access(account_id,digest,kind,expires)
  SELECT a.id,t.digest,t.kind,t.expires FROM previous_access t
  JOIN previous_library l ON l.id=1 JOIN accounts a ON a.google_sub=l.owner;
