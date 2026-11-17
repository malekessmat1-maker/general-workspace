# Simultaneous-payment race test (real Postgres)

Proves that customers paying at the same instant never share a client code.

```bash
export DATABASE_URL=postgres://user:pass@127.0.0.1:5432/power_race   # an EMPTY test database, never production
export ADMIN_CODE=...                                                 # unlocks the code sheet
npx tsx --conditions=react-server tests/race/setup.mts RA 60          # 60 paid orders
# start several "server instances" at the same instant, each provisioning 10 orders:
START=$(( $(date +%s%3N) + 6000 ))
for p in 0 1 2 3 4 5; do npx tsx --conditions=react-server tests/race/buy.mts $START ord_RA${p}00 ... & done; wait
npx tsx --conditions=react-server tests/race/check.mts                # duplicateCodes must be 0
```

Results (Nov 2026): 60 at once (sheet codes), 80 at once with the sheet running out mid-race (40 new codes
generated), and 10 orders each confirmed 4 times at once — 150 orders, 150 distinct codes, 0 duplicates,
every code logs into its own BOOSTER only.
