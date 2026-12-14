PRAGMA foreign_keys=ON;
CREATE TABLE snapshot (
    collected TEXT PRIMARY KEY, source TEXT, listed_items INTEGER,
    listed_skills INTEGER, release_source TEXT
);
CREATE TABLE pools (
    name TEXT PRIMARY KEY, release_order INTEGER UNIQUE, release_label TEXT
);
CREATE TABLE cards (
    id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('item', 'skill')),
    name TEXT NOT NULL, source_url TEXT NOT NULL UNIQUE, index_age TEXT NOT NULL
);
CREATE TABLE card_pools (
    card TEXT REFERENCES cards, pool TEXT REFERENCES pools, PRIMARY KEY(card,pool)
) WITHOUT ROWID;
CREATE TABLE card_keywords (
    card TEXT REFERENCES cards, keyword TEXT NOT NULL,
    is_tag INTEGER CHECK(is_tag IN (0,1)), is_related INTEGER CHECK(is_related IN (0,1)),
    CHECK(is_tag OR is_related), PRIMARY KEY(card,keyword)
) WITHOUT ROWID;
-- Every eligible pool has a row, including zero counts.
CREATE VIEW distribution AS
WITH grid AS (
    SELECT DISTINCT keyword, name AS pool FROM card_keywords CROSS JOIN pools
), observed AS (
    SELECT keyword, pool, kind FROM card_keywords
    JOIN card_pools USING(card) JOIN cards ON cards.id=card
)
SELECT grid.keyword, grid.pool,
       count(*) FILTER (WHERE kind='item') AS items,
       count(*) FILTER (WHERE kind='skill') AS skills,
       count(kind) AS total
FROM grid LEFT JOIN observed USING(keyword,pool) GROUP BY grid.keyword, grid.pool;
CREATE VIEW concentration AS
WITH subsets AS (
    SELECT keyword, pool, 'all' AS scope, total AS n FROM distribution
    UNION ALL SELECT keyword, pool, 'item', items FROM distribution
    UNION ALL SELECT keyword, pool, 'skill', skills FROM distribution
), grouped AS (
    SELECT keyword, scope, include_neutral, count(*) AS k,
           sum(n) AS memberships, sum(n*n) AS squares
    FROM subsets CROSS JOIN (SELECT 0 AS include_neutral UNION ALL SELECT 1)
    WHERE include_neutral OR pool <> 'Neutral'
    GROUP BY keyword, scope, include_neutral HAVING sum(n)>0
)
SELECT keyword, scope, include_neutral, memberships,
       (k*1.0*squares - memberships*memberships) /
       ((k-1)*memberships*memberships) AS score
FROM grouped;
