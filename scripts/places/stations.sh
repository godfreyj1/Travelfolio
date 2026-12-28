#!/bin/sh
# Downloads the railway stations that stations.mjs reads into the folder given: one file per country
# from Wikidata, and the stations in each GeoNames country file. See README.md in this folder.
set -eu
mkdir -p "$1" && cd "$1"
while read -r cc item; do
  curl -fsS -m 100 -A "station-list-builder/1.0" -H "Accept: text/csv" -o "$cc.csv" https://query.wikidata.org/sparql --data-urlencode "query=
    SELECT ?s (SAMPLE(?c) AS ?loc) (GROUP_CONCAT(DISTINCT ?t; separator=' ') AS ?types) (GROUP_CONCAT(DISTINCT ?u; separator=' ') AS ?use) (COUNT(?end) AS ?ended) WHERE {
      ?s wdt:P31/wdt:P279* wd:Q55488; wdt:P17 wd:$item; wdt:P625 ?c; wdt:P31 ?t.
      OPTIONAL { ?s wdt:P5817 ?u } OPTIONAL { ?s wdt:P3999|wdt:P576|wdt:P730 ?end }
    } GROUP BY ?s"
  curl -fsS -o "$cc.zip" "https://download.geonames.org/export/dump/$cc.zip"
  unzip -p "$cc.zip" "$cc.txt" | awk -F'\t' '$8 == "RSTN" || $8 == "RSTP"' > "$cc.tsv"
  rm "$cc.zip"
done <<'LIST'
AT Q40
BE Q31
CH Q39
CZ Q213
DE Q183
DK Q35
ES Q29
FI Q33
FR Q142
GB Q145
HU Q28
IE Q27
IT Q38
JP Q17
KR Q884
LU Q32
NL Q55
NO Q20
PL Q36
PT Q45
SE Q34
SI Q215
SK Q214
TW Q865
LIST
