# Proposal: Historic Redlining and Present-Day Environmental Burden

**Team:** Sophie Diaz

## Global change question

How are historic HOLC redlining boundaries associated with present-day environmental burden across U.S. counties, and does the association differ between the broad Environmental Justice Index (EJI) and its narrower Environmental Burden module (EBM)?

This question matters because redlining helped determine which neighborhoods received investment and which were exposed to environmental hazards. Testing whether those patterns persist today shows how long the consequences of discriminatory housing policy can last.

## Data sources

- **HOLC redlining polygons** — Mapping Inequality, University of Richmond Digital Scholarship Lab: <https://dsl.richmond.edu/panorama/redlining/>
- **Environmental Justice Index (EJI), 2024** — CDC/ATSDR: <https://www.atsdr.cdc.gov/place-health/php/eji/index.html>; data file via the EDGI Zenodo archive: <https://zenodo.org/records/14675861>
- **County boundaries** — U.S. Census Bureau 2020 cartographic boundary file: <https://www2.census.gov/geo/tiger/GENZ2020/shp/cb_2020_us_county_500k.zip>

## Analysis tasks

1. Assign HOLC polygons to U.S. counties with a geopandas spatial join, then count polygons and calculate polygons per 1,000 km² of county land area.
2. Aggregate tract-level EJI and EBM scores to counties with population weights and merge them with the HOLC county measures.
3. Compare mean EJI and EBM across HOLC-density quartiles and estimate linear models, including a multivariable model with polygon count and county area entered separately.

## Optional elements

- **B. Vector data:** geopandas spatial join of HOLC polygons to Census county boundaries.
- **H. Dashboard or app:** interactive scrollytelling storymap with county search, metric switching, map popups, charts, and city-level HOLC maps.
- **G. Web page:** publish the storymap from `web/` with GitHub Pages and link it from the README.
