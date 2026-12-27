CREATE TABLE IF NOT EXISTS votes (app TEXT NOT NULL, device TEXT NOT NULL, stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5), PRIMARY KEY (app, device)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS writes (day TEXT NOT NULL, who TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, who)) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS salts (day TEXT PRIMARY KEY, salt TEXT NOT NULL) WITHOUT ROWID;
-- files streamed by this Worker: how often, by whom (browser, update of an installed app, bot)
CREATE TABLE IF NOT EXISTS downloads (day TEXT NOT NULL, file TEXT NOT NULL, client TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, file, client)) WITHOUT ROWID;
