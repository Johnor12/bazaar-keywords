# Bazaar Atlas

[Explore the graph and table](https://johnor12.github.io/bazaar-keywords/) · [SQLite database](docs/data/bazaar.sqlite) · [Card records](data/cards.csv) · [All distributions](docs/data/keywords.csv)

Compare how common each keyword is in *The Bazaar* with how widely heroes share it. The default graph shows **42 keywords on more than 10 items each** across 1,053 items and eight heroes. The table includes all 52 keywords. Neutrals and skills are off by default.

- **Horizontal position** shows the concentration index on a linear scale from 0 (evenly shared) to 1 (one pool).
- **Vertical position and bubble area** show the share of distinct items matching a keyword. Square root spacing makes small percentages easier to distinguish. For example, 156 of the 1,053 items match Tech, so its share is 14.8%.
- **Filter keywords** lets you hide or isolate points without changing the denominator or the table. Select a point or table row to see matching cards and filter by pool. Clear **More than 10 items** to include rare keywords. The cutoff counts distinct items even when skills are included.
- **Zoom** with the mouse wheel, a pinch, or the + and − buttons. Drag to pan and select **Reset view** to return to the full graph. More labels appear as space opens up. With the graph focused, use + and − to zoom, the arrow keys to pan, and 0 to reset.
- **Include neutrals** adds the neutral pool. **Include skills** switches the denominator to all distinct items and skills in the selected pools. Both controls update the graph and table. With skills included, the table also offers a skills-only view.

## What the index measures

For one keyword, let each pool count be the number of matching cards, and divide by the sum of these counts to get shares. For K pools, the normalized Herfindahl index is

```
(K × sum of squared shares − 1) / (K − 1)
```

All eight hero pools count even if some have no matches. Including neutrals recomputes the index over nine pools. Keywords with no matches in a view have no score.

- A card counts once per keyword in every explicitly named pool. Cards listed as shared by every hero go into Neutral. Shared skills can yield more pool appearances than distinct cards.
- The keyword list is the union of a card’s **Tags** and **Relates to** fields. This covers card types, effects and mechanics the card interacts with. It counts a reference to a mechanic as well as directly providing it. No enchantment text or inferred text matches are added.
- A card can match multiple keywords, so the shares can add up to more than 100%. In the table’s Shares mode, the first percentage is the fraction of the sample matching the keyword. Pool percentages divide the keyword’s appearances among the pools.
- Pool size, changes between patches and undercoverage can affect the results. Shop frequency and player behavior are outside the sample.

## Data and coverage

On December 14, 2026, the [BazaarHub item directory](https://bazaarhub.gg/items) listed 1,263 items with packages hidden and the [skill directory](https://bazaarhub.gg/skills) listed 527 skills. The committed sample has **1,237 items and 504 skills**, covering 97.3% of that combined count. The catalog totals are reference points. Indexed pages come from different crawl dates, so they do not represent a single game build.

Candidate names came from [BazaarHub hero pools](https://bazaarhub.gg/heroes), [monsters](https://bazaarhub.gg/monsters), [trainers](https://bazaarhub.gg/trainers), [Bazaardex hero lists](https://www.bazaardex.com/heroes) and the older [Bazaar Builds item](https://bazaar-builds.net/db/items/) and [skill](https://bazaar-builds.net/db/skills/) indexes. Only the individual BazaarHub records supplied pool assignments and keywords. Merchant packages were excluded. A card with no listed keywords is retained if its card record could be verified. Missing records are omitted.

The source extract is [data/cards.csv](data/cards.csv). Each row stores the card kind, source slug, name, pool names, tags, related mechanics, locale and approximate age of the search index entry at collection. Lists use a vertical bar. A few Chinese and Thai records use English labels for the same fields. The database preserves the corresponding source URL for each card. The build starts from these facts and makes no network requests. For updates, check source links, revise the CSV and [snapshot metadata](data/snapshot.json), rebuild, and verify the counts above.

## Run locally

Open [docs/index.html](docs/index.html) directly in a browser. The graph and table work offline.

Rebuild and check with Python 3.10+ and Node 18+ using the standard libraries.

```sh
python3 scripts/build.py
python3 -m unittest discover -s tests
node tests/check.cjs
node tests/smoke.cjs
```

The [schema](data/schema.sql) has cards, pools, their memberships, and per-card keywords with separate flags for tags and related mechanics. The distribution view includes zero cells. The concentration view and CSV cover all combinations of card type and neutral inclusion. The browser calculates scores independently and the tests compare every row.

```sql
SELECT pool, items, skills, total
FROM distribution WHERE keyword = 'Rage' ORDER BY total DESC;

SELECT keyword, score, memberships FROM concentration
WHERE scope = 'item' AND include_neutral = 0 ORDER BY score DESC;

SELECT name, kind, source_url FROM cards
JOIN card_keywords ON cards.id = card_keywords.card
JOIN card_pools USING (card)
WHERE pool = 'Neutral' AND keyword = 'Tempo';
```

The site is served from `main` under `/docs`. The [publishing script](scripts/publish.sh) uses GitHub CLI for the Johnor12 account, pushes this project's main branch and checks the deployed HTML and data against the local files.

Independent fan project. Game names and trademarks belong to their respective owners. Data attribution goes to [BazaarHub](https://bazaarhub.gg/). The original skyline illustration uses SVG. [Lato](docs/assets/lato-license.txt) is bundled under the SIL Open Font License.
