# Bazaar Atlas

[Explore the interactive charts](https://johnmcgue.github.io/bazaar-keywords/) · [SQLite database](docs/data/bazaar.sqlite) · [Card records](data/cards.csv) · [All distributions](docs/data/keywords.csv)

Do recent heroes in *The Bazaar* use more specialized keywords? In this sample, **Jules, Karnok and The Dragons average 0.179**, compared with **0.116 for Vanessa, Pygmalien and Dooley**. The difference is larger for items (0.207 vs 0.129) than for skills (0.144 vs 0.119). The pattern varies by release. Stelle has the lowest average, and Dooley’s Core is exclusive despite being an original hero’s keyword.

| Keyword | Concentration | Largest pool | Appearances in that pool | Neutral appearances |
| --- | ---: | --- | ---: | ---: |
| Tempo | 0.965 | The Dragons | 63 of 64 | 1 |
| Rage | 0.798 | Karnok | 90 of 100 | 10 |
| Weapon | 0.012 | Neutral | 95 of 548 | 95 |

With Neutral excluded, both Tempo and Rage score 1. The [Debut Album](https://bazaarhub.gg/skills/debut-album) skill is the lone neutral Tempo match in this sample. Neutral Rage matches include [Inspired Rage](https://bazaarhub.gg/skills/inspired-rage) and [Needler](https://bazaarhub.gg/items/needler).

## What the index measures

For one keyword, let each pool count be the number of matching cards, and divide by the sum of these counts to get shares. For K pools, the normalized Herfindahl index is

```
(K × sum of squared shares − 1) / (K − 1)
```

All nine pools are included by default, even those with no matches. A keyword spread evenly scores 0. A keyword in a single pool scores 1. The hero-only view drops neutral cards and recomputes over eight pools. Keywords with no matches in a view have no score.

- A card counts once per keyword in every explicitly named pool. Cards listed as shared by every hero go into Neutral. Shared skills can yield more pool appearances than distinct cards.
- The keyword list is the union of a card’s **Tags** and **Relates to** fields. This covers card types, effects and mechanics the card interacts with. It counts a reference to a mechanic as well as directly providing it. No enchantment text or inferred text matches are added.
- Each hero score is the mean index over its card–keyword pairs. For example, ten cards with Rage give Rage ten times the weight of a keyword on one card. The two groups of three each average their heroes equally. Mak and Stelle are shown individually. See the [release chronology](https://senseos.gg/guides/the-bazaar/all-heroes/).
- This is a descriptive comparison of card pools grouped by hero release order. It cannot establish how keywords were distributed at launch. Pool size, changes between patches and undercoverage can affect the results. Shop frequency and player behavior are outside the sample.

## Data and coverage

On December 14, 2026, the [BazaarHub item directory](https://bazaarhub.gg/items) listed 1,263 items with packages hidden and the [skill directory](https://bazaarhub.gg/skills) listed 527 skills. The committed sample has **1,237 items and 504 skills**, covering 97.3% of that combined count. The catalog totals are reference points. Indexed pages come from different crawl dates, so they do not represent a single game build.

Candidate names came from [BazaarHub hero pools](https://bazaarhub.gg/heroes), [monsters](https://bazaarhub.gg/monsters), [trainers](https://bazaarhub.gg/trainers), [Bazaardex hero lists](https://www.bazaardex.com/heroes) and the older [Bazaar Builds item](https://bazaar-builds.net/db/items/) and [skill](https://bazaar-builds.net/db/skills/) indexes. Only the individual BazaarHub records supplied pool assignments and keywords. Merchant packages were excluded. A card with no listed keywords is retained if its card record could be verified. Missing records are omitted.

The source extract is [data/cards.csv](data/cards.csv). Each row stores the card kind, source slug, name, pool names, tags, related mechanics, locale and approximate age of the search index entry at collection. Lists use a vertical bar. A few Chinese and Thai records use English labels for the same fields. The database preserves the corresponding source URL for each card. The build starts from these facts and makes no network requests. For updates, check source links, revise the CSV and [snapshot metadata](data/snapshot.json), rebuild, and review the findings above.

## Run locally

Open [docs/index.html](docs/index.html) directly in a browser. The charts work offline. Select a featured keyword or table row to see counts by type, select a pool to filter the matching cards, or select a hero to see what drives its score.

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
WHERE scope = 'all' AND include_neutral = 1 ORDER BY score DESC;

SELECT name, kind, source_url FROM cards
JOIN card_keywords ON cards.id = card_keywords.card
JOIN card_pools USING (card)
WHERE pool = 'Neutral' AND keyword = 'Tempo';
```

The site is served from `main` under `/docs`. The [publishing script](scripts/publish.sh) uses GitHub CLI for the JohnMcGue account, pushes this project's main branch and checks the deployed HTML and data against the local files.

Independent fan project. Game names and trademarks belong to their respective owners. Data attribution goes to [BazaarHub](https://bazaarhub.gg/). The original skyline illustration uses SVG. [Lato](docs/assets/lato-license.txt) is bundled under the SIL Open Font License.
