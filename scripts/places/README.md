# How the worldwide place list is made

`src/data/places.tsv` is generated. Don't edit it by hand: change the files here and run the script.

| File | What it holds |
| --- | --- |
| `holiday-towns.txt` | Well-known destinations per country. They are always listed, and come first in the search. |
| `extra-places.txt` | Resorts, parks and islands missing from the town data, or better known by another name: country, name, latitude, longitude, other names. |
| `names.txt` | `country:name in the data=English name=Portuguese name=other name people type`. An empty English name keeps the original. |

Cities people can start a trip from are the places in Portugal, South Africa, Australia and Brazil that have their own airport, less the short list `NO_START` in `src/lib/world.ts`. The airports smaller cities connect through are in `src/lib/hubs.ts`. An airline that starts or stops flying to a town may need a change there.

To rebuild (needs internet):

```sh
mkdir /tmp/places && cd /tmp/places && npm init -y
npm i --ignore-scripts all-the-cities@3.1.0 cities.json@1.1.67 world-atlas@2.0.2 topojson-client@3 tz-lookup@6.1.25
curl -o airports.csv https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv
node ~/travelfolio/scripts/places/build.mjs /tmp/places
```

## Towns without a railway station

`src/data/no-station.txt` is generated too. Between two cities in a country with good trains, the planner uses a train only if both have a station, and otherwise a coach (or a short flight when it is far). A town counts as having none when the nearest open station is more than 5 km away, or 12 km in Japan, Korea and Taiwan. China isn't covered, because the data has gaps there: every Chinese city counts as having a station.

If a town with a station is planned by coach, add it to `has-station.txt` (country and name as in `places.tsv`). Rebuild after the place list changes (the first command takes a few minutes):

```sh
sh scripts/places/stations.sh /tmp/stations
node scripts/places/stations.mjs /tmp/stations
```

## Sources

Towns, populations and regions from [GeoNames](https://www.geonames.org) (CC BY 4.0, through the npm packages `all-the-cities` and `cities.json`), airports from [OurAirports](https://ourairports.com/data/) (public domain), coastlines from Natural Earth (public domain), railway stations from [Wikidata](https://www.wikidata.org) (CC0) and GeoNames. GeoNames asks for a credit, which is in the Terms of Use.

Codes never change once an order uses them: a town with its own airport has the airport or city code (`HIJ`), any other town has `G` and its GeoNames number (`G1855612`), and an entry from `extra-places.txt` has `X`, the country and its name (`XJPNISEKO`).
