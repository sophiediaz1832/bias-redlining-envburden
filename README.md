# Historic Redlining and Present-Day Environmental Burden

**Author:** Sophie Diaz  
**Course project:** Global change data analysis  
**Interactive storymap:** [sophiediaz1832.github.io/bias-redlining-envburden](https://sophiediaz1832.github.io/bias-redlining-envburden/)

[![Notebook check](https://github.com/sophiediaz1832/bias-redlining-envburden/actions/workflows/notebook-check.yml/badge.svg?branch=main)](https://github.com/sophiediaz1832/bias-redlining-envburden/actions/workflows/notebook-check.yml)

## Contents

- [proposal.md](proposal.md) — project proposal
- [notebook.ipynb](notebook.ipynb) — data processing, spatial joins, models, and figures
- [web/index.html](web/index.html) — interactive scrollytelling page
- [prompts/PROMPTS.md](prompts/PROMPTS.md) — exported coding-agent conversation
- `data/` — source and derived data
- `web/data/` — compact map data used by the web page

## Global change question

How are historic HOLC redlining boundaries associated with present-day environmental burden across U.S. counties, and does the association differ between the broad Environmental Justice Index (EJI) and its narrower Environmental Burden module (EBM)?

This matters because redlining was not only a housing policy. It helped determine which neighborhoods received investment and which were exposed to pollution and other environmental hazards. Measuring whether those patterns persist today is one way to test how long the consequences of discriminatory policy last.

## Data

- **HOLC redlining polygons** — [Mapping Inequality](https://dsl.richmond.edu/panorama/redlining/), University of Richmond Digital Scholarship Lab. The repository uses the local GeoJSON copy in `data/redlining_all.geojson`.
- **Environmental Justice Index (EJI), 2024** — [CDC/ATSDR EJI](https://www.atsdr.cdc.gov/place-health/php/eji/index.html), accessed through the [EDGI Zenodo archive](https://zenodo.org/records/14675861).
- **County boundaries** — [U.S. Census Bureau 2020 cartographic boundary file](https://www2.census.gov/geo/tiger/GENZ2020/shp/cb_2020_us_county_500k.zip).

## Methods

The HOLC GeoJSON has no county field, so each polygon is assigned to the county containing its centroid. I count polygons by county, then merge those counts with county-level EJI values.

EJI is reported by census tract. I aggregate it to counties using population weights, excluding missing values coded as `-999`. The two outcomes are:

- `EJI` — the overall cumulative index
- `EBM` — the Environmental Burden module

Raw polygon counts partly reflect county size. A county with the land area of Maryland will mechanically contain more HOLC polygons than a compact city county, even if the underlying level of discrimination is similar. Calling the larger county “more discriminatory” just because it has more polygons confuses size with intensity. I therefore measure exposure as **HOLC polygons per 1,000 km² of county land area**. I also fit a multivariable model with polygon count and county area entered separately as a check.

Counties are split into quartiles of area-adjusted exposure. I compare mean EJI and EBM across quartiles and fit simple linear models. All results are cross-sectional associations; they are not causal estimates.

## Findings

- **315 counties** contain at least one HOLC polygon; **311 counties** have both HOLC and EJI data.
- Environmental Burden rises from **0.415** in the lowest-density quartile to **0.635** in the highest. EJI rises from **0.450** to **0.558**.
- In the area-adjusted regressions, each additional HOLC polygon per 1,000 km² is associated with a **0.000574** higher EBM score (SE 0.000074), R² = **0.163**, p ≈ **1.2e-13**. The EJI association is weaker: **0.000293** (SE 0.000074), R² = **0.049**, p ≈ **8.5e-05**.
- In the count-plus-area model, the polygon-count coefficient remains positive and significant for both outcomes, while the area coefficient is negative. The result is not just a county-size artifact.
- The flatter EJI gradient is consistent with the possibility that equity-oriented policy, community organizing, and environmental-justice initiatives have reduced present-day burdens in the most affected neighborhoods. Because EJI combines environmental, social, and health domains, those interventions may attenuate its association with historic redlining more than they attenuate the narrower EBM. This is an interpretation, not a causal result.

## Confidence and limitations

These are county-level ecological associations. The analysis assigns each HOLC polygon to a single county by centroid, uses population-weighted tract averages, and cannot observe changes over time. Density can also be unstable for very small counties. The results support a consistent positive association; they do not prove that redlining caused today’s burden or that any specific policy produced the flatter EJI gradient.

## Next steps

1. Repeat the analysis at the census-tract level instead of averaging to counties.
2. Add longitudinal policy and investment data to test whether environmental-justice activity explains the EJI gap.
3. Compare EJI with CalEnviroScreen 5.0, an independent California measure, to quantify how much the result depends on the burden index.
4. If the original implicit-bias question is restored, add county-level IAT data and estimate a mediation model; the current notebook does not do that.

## Run the storymap locally

```bash
cd web
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000).



## Optional project elements

- **Vector data:** geopandas spatial join of HOLC polygons to Census county boundaries.
- **Interactive app:** the storymap includes county search, metric switching, map popups, linked charts, and city-level HOLC maps.
- **Web page:** published from `web/` through GitHub Pages at <https://sophiediaz1832.github.io/bias-redlining-envburden/>.

## AI use

This project was made in Python 3.14.2 with the assistance of Kilo Code. The model ID was `nrp/deepseek-v4-flash`.

The model was used to draft and debug notebook code (pandas, GeoPandas, matplotlib/seaborn), refactor data loading and spatial joins, generate plots, build the storymap front-end (HTML/CSS/JS), and draft documentation. It made mistakes that were corrected: its first basemap used OpenStreetMap’s volunteer tile server, which returned blocked tiles; its first storymap data export contained invalid `NaN` values; and some early framing implied a mediation analysis that the notebook does not perform.

The research question, data selection, analysis design, area-adjustment rationale, quartile comparisons, and interpretation of the EJI gradient are the author’s. I reviewed the model’s output against the data and rendered pages, requested corrections, and decided what to keep while inevitably having to troubleshoot along the way with the help of the professor and GSIs. 

Pivoting from using Cal EnviroScreen Data to the Environmental Justice Index data from the CDC was something that required a human's judgement. In some cases, nine outputs is enough, but it took me making a judgement call to use a different construct of the same phenomenon for better, more generalizable results. 

Read more about the carbon footprint, energy sourcing, and grid intensity for the model at this carbon dashboard: <https://carbon-api.nrp-nautilus.io/>
