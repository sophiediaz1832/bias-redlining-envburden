"""Build the compact datasets used by the storymap."""
from __future__ import annotations

import json
import os
import urllib.request
import zipfile

import geopandas as gpd
import numpy as np
import pandas as pd
from scipy import stats

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(ROOT)
DATA_DIR = os.path.join(ROOT, "data")
CACHE = "/tmp/kilo"

COUNTY_ZIP = os.path.join(CACHE, "counties.zip")
COUNTY_DIR = os.path.join(CACHE, "counties")
COUNTY_SHP = os.path.join(COUNTY_DIR, "cb_2020_us_county_500k.shp")
EJI_CSV = os.path.join(CACHE, "EJI_2024_United_States.csv")

STATE_ABBR = {
    "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO",
    "09": "CT", "10": "DE", "11": "DC", "12": "FL", "13": "GA", "15": "HI",
    "16": "ID", "17": "IL", "18": "IN", "19": "IA", "20": "KS", "21": "KY",
    "22": "LA", "23": "ME", "24": "MD", "25": "MA", "26": "MI", "27": "MN",
    "28": "MS", "29": "MO", "30": "MT", "31": "NE", "32": "NV", "33": "NH",
    "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND", "39": "OH",
    "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD",
    "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA",
    "54": "WV", "55": "WI", "56": "WY", "72": "PR",
}

SPOTLIGHT_CITIES = [
    ("Chicago", "IL"),
    ("Los Angeles", "CA"),
    ("Detroit", "MI"),
    ("Cleveland", "OH"),
    ("New Orleans", "LA"),
    ("St. Louis", "MO"),
]


def ensure_sources() -> None:
    os.makedirs(CACHE, exist_ok=True)
    if not os.path.exists(COUNTY_SHP):
        if not os.path.exists(COUNTY_ZIP):
            urllib.request.urlretrieve(
                "https://www2.census.gov/geo/tiger/GENZ2020/shp/cb_2020_us_county_500k.zip",
                COUNTY_ZIP,
            )
        with zipfile.ZipFile(COUNTY_ZIP) as z:
            z.extractall(COUNTY_DIR)
    if not os.path.exists(EJI_CSV):
        urllib.request.urlretrieve(
            "https://zenodo.org/records/14675861/files/EJI_2024_United_States.csv?download=1",
            EJI_CSV,
        )


def build_counties() -> tuple[gpd.GeoDataFrame, dict]:
    holc = gpd.read_file(os.path.join(REPO, "data", "redlining_all.geojson"))
    counties = gpd.read_file(COUNTY_SHP).to_crs(holc.crs)

    points = holc.copy()
    points["geometry"] = points.geometry.centroid
    joined = gpd.sjoin(
        points,
        counties[["STATEFP", "COUNTYFP", "NAME", "ALAND", "geometry"]],
        how="left",
        predicate="within",
    )
    joined = joined.dropna(subset=["STATEFP", "COUNTYFP"]).copy()
    joined["fips"] = joined["STATEFP"] + joined["COUNTYFP"]

    counts = (
        joined.groupby(["fips", "STATEFP", "NAME"])
        .agg(n_polygons=("fips", "size"), ALAND=("ALAND", "first"))
        .reset_index()
    )
    counts["area_km2"] = counts["ALAND"] / 1e6
    counts["density"] = counts["n_polygons"] / counts["area_km2"] * 1000

    eji = pd.read_csv(
        EJI_CSV,
        usecols=["STATEFP", "COUNTYFP", "E_TOTPOP", "RPL_EJI", "RPL_EBM"],
        dtype={"STATEFP": str, "COUNTYFP": str},
    )
    eji["pop"] = pd.to_numeric(eji["E_TOTPOP"], errors="coerce")
    eji["eji"] = pd.to_numeric(eji["RPL_EJI"], errors="coerce")
    eji["ebm"] = pd.to_numeric(eji["RPL_EBM"], errors="coerce")
    eji["fips"] = eji["STATEFP"] + eji["COUNTYFP"]

    valid = eji[eji["pop"].gt(0)].copy()
    valid = valid[valid["eji"].between(0, 1) & valid["ebm"].between(0, 1)]
    pop_sum = valid.groupby("fips")["pop"].sum()
    eji_county = pd.DataFrame(
        {
            "eji": (valid["eji"] * valid["pop"]).groupby(valid["fips"]).sum() / pop_sum,
            "ebm": (valid["ebm"] * valid["pop"]).groupby(valid["fips"]).sum() / pop_sum,
        }
    ).reset_index()

    merged = counts.merge(eji_county, on="fips", how="inner")
    merged["quartile"] = pd.qcut(
        merged["density"], 4, labels=[1, 2, 3, 4]
    ).astype(int)
    merged["quartile_label"] = merged["quartile"].map(
        {1: "Q1 (lowest)", 2: "Q2", 3: "Q3", 4: "Q4 (highest)"}
    )

    all_counties = counts.merge(
        merged[["fips", "eji", "ebm", "quartile", "quartile_label"]],
        on="fips",
        how="left",
    )

    geometry = counties.copy()
    geometry["fips"] = geometry["STATEFP"] + geometry["COUNTYFP"]
    geometry = geometry[geometry["fips"].isin(all_counties["fips"])].copy()
    geometry["geometry"] = geometry.geometry.simplify(0.005, preserve_topology=True)
    geometry = geometry.to_crs(4326)[["fips", "geometry"]].reset_index(drop=True)

    geo = all_counties.merge(geometry, on="fips", how="left")
    geo = gpd.GeoDataFrame(geo, geometry="geometry", crs="EPSG:4326")

    features = []
    for _, row in geo.iterrows():
        eji = None if pd.isna(row["eji"]) else round(float(row["eji"]), 4)
        ebm = None if pd.isna(row["ebm"]) else round(float(row["ebm"]), 4)
        quartile = None if pd.isna(row["quartile"]) else int(row["quartile"])
        quartile_label = "No EJI data" if pd.isna(row["quartile_label"]) else row["quartile_label"]
        features.append(
            {
                "type": "Feature",
                "geometry": row.geometry.__geo_interface__,
                "properties": {
                    "fips": row["fips"],
                    "name": row["NAME"],
                    "state": STATE_ABBR.get(row["STATEFP"], row["STATEFP"]),
                    "n_polygons": int(row["n_polygons"]),
                    "area_km2": round(float(row["area_km2"]), 1),
                    "density": round(float(row["density"]), 2),
                    "eji": eji,
                    "ebm": ebm,
                    "quartile": quartile,
                    "quartile_label": quartile_label,
                },
            }
        )
    counties_geo = {"type": "FeatureCollection", "features": features}

    with open(os.path.join(DATA_DIR, "counties.geojson"), "w") as f:
        json.dump(counties_geo, f, separators=(",", ":"), allow_nan=False)

    q = merged.groupby("quartile")
    summary_rows = []
    for quartile, group in q:
        summary_rows.append(
            {
                "quartile": f"Q{quartile}",
                "label": f"Q{quartile} (lowest)" if quartile == 1 else (
                    f"Q{quartile} (highest)" if quartile == 4 else f"Q{quartile}"
                ),
                "n": int(len(group)),
                "density_min": round(float(group["density"].min()), 2),
                "density_max": round(float(group["density"].max()), 2),
                "eji_mean": round(float(group["eji"].mean()), 4),
                "eji_se": round(float(group["eji"].std(ddof=1) / np.sqrt(len(group))), 4),
                "ebm_mean": round(float(group["ebm"].mean()), 4),
                "ebm_se": round(float(group["ebm"].std(ddof=1) / np.sqrt(len(group))), 4),
            }
        )

    regressions = {}
    for key in ("eji", "ebm"):
        fit = stats.linregress(merged["density"], merged[key])
        regressions[key] = {
            "slope": round(float(fit.slope), 8),
            "intercept": round(float(fit.intercept), 6),
            "r2": round(float(fit.rvalue ** 2), 4),
            "p": float(fit.pvalue),
        }

    summary = {
        "counties": len(merged),
        "map_counties": len(all_counties),
        "holc_counties": int(counts.shape[0]),
        "holc_polygons": int(joined.shape[0]),
        "eji_tracts": int(len(valid)),
        "quartiles": summary_rows,
        "regressions": regressions,
    }
    with open(os.path.join(DATA_DIR, "quartiles.json"), "w") as f:
        json.dump(summary, f, indent=2)

    return geo, summary


def build_holc_spotlights() -> None:
    holc = gpd.read_file(os.path.join(REPO, "data", "redlining_all.geojson"))
    selected = holc[
        holc.apply(lambda r: (r["city"], r["state"]) in SPOTLIGHT_CITIES, axis=1)
    ].copy()
    selected = selected.to_crs(3857)
    selected["geometry"] = selected.geometry.simplify(100, preserve_topology=True)
    selected = selected.to_crs(4326)

    features = []
    city_rows = []
    for city, state in SPOTLIGHT_CITIES:
        subset = selected[(selected["city"] == city) & (selected["state"] == state)]
        if subset.empty:
            continue
        bounds = subset.total_bounds  # minx, miny, maxx, maxy
        city_rows.append(
            {
                "key": f"{city}, {state}",
                "city": city,
                "state": state,
                "n": int(len(subset)),
                "bounds": [
                    [round(float(bounds[1]), 4), round(float(bounds[0]), 4)],
                    [round(float(bounds[3]), 4), round(float(bounds[2]), 4)],
                ],
            }
        )
        for _, row in subset.iterrows():
            grade = row.get("grade")
            category = row.get("category")
            label = row.get("label")
            fill = row.get("fill")
            features.append(
                {
                    "type": "Feature",
                    "geometry": row.geometry.__geo_interface__,
                    "properties": {
                        "city": city,
                        "state": state,
                        "grade": None if pd.isna(grade) else str(grade).strip(),
                        "category": None if pd.isna(category) else str(category).strip(),
                        "label": None if pd.isna(label) else str(label).strip(),
                        "fill": "#d9838d" if pd.isna(fill) else str(fill),
                    },
                }
            )

    with open(os.path.join(DATA_DIR, "holc_spotlights.geojson"), "w") as f:
        json.dump(
            {"type": "FeatureCollection", "features": features},
            f,
            separators=(",", ":"),
            allow_nan=False,
        )
    with open(os.path.join(DATA_DIR, "holc_cities.json"), "w") as f:
        json.dump(city_rows, f, indent=2)


def main() -> None:
    ensure_sources()
    _, summary = build_counties()
    build_holc_spotlights()
    print(
        f"Built {summary['map_counties']} map counties "
        f"({summary['counties']} with EJI), "
        f"{summary['holc_polygons']} HOLC polygons, "
        f"{len(SPOTLIGHT_CITIES)} city spotlights."
    )


if __name__ == "__main__":
    main()
