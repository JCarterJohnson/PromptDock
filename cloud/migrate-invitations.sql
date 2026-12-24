-- Run once on the existing account-scoped installation.
ALTER TABLE accounts ADD COLUMN role TEXT NOT NULL DEFAULT 'member' CHECK(role IN ('owner','member','suspended'));
UPDATE accounts SET role='owner' WHERE google_sub=(SELECT owner FROM previous_library WHERE id=1);
CREATE UNIQUE INDEX sole_owner ON accounts(role) WHERE role='owner';
CREATE TABLE invitations (email TEXT PRIMARY KEY NOT NULL);
