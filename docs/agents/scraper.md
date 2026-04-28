# Vendor Scraper — Standalone Script

**Location:** `scripts/vendor_scraper/`
**Purpose:** one-time (re-runnable) population of the `vendors` table from public sources.
**Isolation:** completely standalone — never imported by the FastAPI app. Reads `DATABASE_URL` from root `.env`.

---

## Folder Structure

```
scripts/vendor_scraper/
├── requirements.txt
├── main.py                 ← CLI entry point
├── config.py               ← regions, category map, kosher keywords
├── normalizer.py           ← field normalisation + kosher detection
├── db_writer.py            ← SQLAlchemy upsert
└── scrapers/
    ├── google_places.py    ← Google Maps Places API
    ├── yelp.py             ← Playwright + BeautifulSoup
    ├── theknot.py          ← Playwright + BeautifulSoup
    ├── weddingwire.py      ← Playwright + BeautifulSoup
    └── jewish_directories.py ← httpx + BeautifulSoup (static sites)
```

---

## Requirements (`requirements.txt`)

```
googlemaps
playwright
beautifulsoup4
httpx
sqlalchemy[asyncio]
asyncpg
python-dotenv
```

Install:
```bash
pip install -r requirements.txt
playwright install chromium
```

---

## Running

```bash
cd scripts/vendor_scraper
python main.py                          # all regions × all categories
python main.py --region Brooklyn        # single region
python main.py --category catering      # single category
python main.py --source google_places   # single source
python main.py --dry-run                # print results, no DB writes
```

---

## Config (`config.py`)

### Regions
```python
REGIONS = ["Brooklyn", "Queens", "Lakewood", "Five Towns", "Monsey"]
```

### Category map — scraped name → vendor_categories.slug
```python
CATEGORY_MAP = {
    "venue": "venue",
    "hall": "venue",
    "catering": "catering",
    "caterer": "catering",
    "band": "music",
    "music": "music",
    "dj": "music",
    "photographer": "photography",
    "photography": "photography",
    "videographer": "videography",
    "videography": "videography",
    "florist": "flowers",
    "flowers": "flowers",
    "decorator": "decoration",
    "decoration": "decoration",
    "limo": "transportation",
    "transportation": "transportation",
}
```

### Kosher / Jewish indicator keywords
Split into tiers for confidence scoring:

```python
# Strong kosher indicators → set kosher_certified=True
KOSHER_STRONG = [
    "kosher", "glatt", "chalav yisrael", "cholov yisroel",
    "pas yisrael", "bishul yisrael",
    "OU", "OK kosher", "Star-K", "KOF-K", "CRC", "Kehilla kosher",
    "Chof-K", "hashgacha", "hechsher", "mashgiach",
]

# Community indicators → flag as Jewish community oriented (kosher_certified may still be null)
JEWISH_COMMUNITY = [
    "jewish", "orthodox", "frum", "yeshivish", "chassidish", "chabad",
    "lubavitch", "sephardic", "mizrahi", "ashkenaz",
    "shomer shabbat", "shomer shabbos", "shabbos", "shabbat",
    "mechitza", "eruv", "yeshiva", "beis", "bnei", "kehilla",
    "synagogue", "shul", "minyan",
]
```

---

## Normalizer (`normalizer.py`)

```python
def normalize_phone(raw: str) -> str:
    # Strip all non-digit characters, return 10-digit string or raw if unparseable

def normalize_address(raw: str) -> str:
    # Strip extra whitespace, normalise state abbreviations

def detect_kosher_indicators(text: str) -> dict:
    # text = concatenated business_name + description + tags
    # Returns:
    # {
    #   "kosher_certified": bool,       ← True if any KOSHER_STRONG match
    #   "matched_keywords": [str],      ← all matched keywords
    #   "notes_append": str,            ← "Indicators: OU, glatt, mechitza"
    # }
    # Case-insensitive matching. Whole-word match for short strings (OU, OK).
```

---

## DB Writer (`db_writer.py`)

Uses synchronous SQLAlchemy (simpler for a script — no async needed).

### Upsert key
`UNIQUE (business_name, address)` — added in migration 002.

### Upsert logic
```python
from sqlalchemy.dialects.postgresql import insert as pg_insert

def upsert_vendor(session, vendor_data: dict):
    stmt = pg_insert(Vendor).values(**vendor_data)
    stmt = stmt.on_conflict_do_update(
        index_elements=["business_name", "address"],
        set_={
            # Always update these on re-run:
            "phone": stmt.excluded.phone,
            "email": stmt.excluded.email,
            "website": stmt.excluded.website,
            "source": stmt.excluded.source,
            "scrape_date": stmt.excluded.scrape_date,
            "serves_regions": stmt.excluded.serves_regions,
            "city": stmt.excluded.city,
            "state": stmt.excluded.state,
            "is_active": True,
            # Update kosher_certified only if not already manually verified:
            "kosher_certified": case(
                (Vendor.kashrus_verified == True, Vendor.kosher_certified),
                else_=stmt.excluded.kosher_certified
            ),
            "notes": stmt.excluded.notes,
            # NEVER update these — admin-set fields:
            # kashrus_verified, kashrus_verified_by, kashrus_verified_at, kashrus_verification_status
        }
    )
    session.execute(stmt)
```

**Protected fields** — never in the `set_` dict:
- `kashrus_verified`
- `kashrus_verified_by`
- `kashrus_verified_at`
- `kashrus_verification_status`

---

## Scraper Implementations

### `google_places.py`
```python
import googlemaps
# Uses: gmaps.places(query=f"{category} {region} NY", type="establishment")
# Extracts: name, formatted_address, formatted_phone_number, website, geometry
# Note: email not available from Places API — left null, enriched by other scrapers
# Rate limit: 1 req/sec to stay within free tier
```

### `yelp.py`
```python
# Playwright headless Chromium
# URL pattern: https://www.yelp.com/search?find_desc={category}&find_loc={region}%2C+NY
# Extracts from search results page: business name, address, phone, website link
# Paginates up to 3 pages per query
# BeautifulSoup parses HTML after Playwright renders
```

### `theknot.py`
```python
# Playwright headless Chromium
# URL pattern: https://www.theknot.com/marketplace/{category}?location={region}-ny
# Extracts: business name, city, website, sometimes email from listing card
```

### `weddingwire.py`
```python
# Playwright headless Chromium
# URL pattern: https://www.weddingwire.com/wedding-{category}/{region}-ny
# Extracts: business name, address, phone, website
```

### `jewish_directories.py`
```python
# httpx (no JS rendering needed for these static sites)
# Target sites (add more as found):
#   - kosherstreet.com
#   - jdirectory.net
#   - localjewishdirectory.com
# Extracts: business name, category, phone, address, any kosher info
```

---

## Main Orchestrator (`main.py`)

```python
# Pseudocode flow:
for region in REGIONS:
    for category_slug in CATEGORY_SLUGS:
        results = []
        results += google_places.scrape(region, category_slug)
        results += yelp.scrape(region, category_slug)
        results += theknot.scrape(region, category_slug)
        results += weddingwire.scrape(region, category_slug)

        for raw in results:
            normalized = normalizer.normalize(raw, category_slug)
            if not dry_run:
                db_writer.upsert_vendor(session, normalized)

results += jewish_directories.scrape()  # not region/category scoped
```

Logs summary at end: `{source}: {inserted} new, {updated} updated, {skipped} skipped`.

---

## Output Schema per Vendor

Fields written to `vendors` table:
```python
{
    "business_name": str,           # required — part of upsert key
    "category_id": uuid | None,     # looked up from vendor_categories by slug
    "email": str | None,
    "phone": str | None,            # normalised
    "website": str | None,
    "address": str | None,          # required — part of upsert key
    "city": str | None,
    "state": str | None,
    "serves_regions": [str],        # e.g. ["Brooklyn", "Queens"]
    "kosher_certified": bool | None,# True if strong indicators found
    "notes": str | None,            # "Indicators: glatt, OU" if detected
    "source": str,                  # "google_places"|"yelp"|"theknot"|"weddingwire"|"jewish_dir"
    "scrape_date": datetime,        # utcnow()
    "is_active": True,
}
```

Fields NOT set by scraper (left to admin or organiser):
`kashrus_authority`, `kashrus_certificate_url`, `chalav_yisrael`, `pas_yisrael`, `glatt`,
`mechitza_available`, `mechitza_type`, `separate_entrances`, `shabbat_elevator`, `eruv_coverage`,
`jewish_repertoire`, `shomer_shabbat`, `female_photographer_available`,
`kashrus_verified`, `kashrus_verified_by`, `kashrus_verified_at`, `kashrus_verification_status`
