PROMPTS I GAVE TO KILO CODE:

Transcribed as written, including typos. In chronological order.

## 2026-12-04

### 1. 00:37 — pasted error

```
ModuleNotFoundError                       Traceback (most recent call last)
Cell In[3], line 1
----> 1 import pandas as pd
      2 import numpy as np
      3 import geopandas as gpd
      4 import matplotlib.pyplot as plt

ModuleNotFoundError: No module named 'pandas'
```

### 2. 00:41

```
how mnay values are there for EJI that there is also jholc datwa for
```

### 3. 00:44

```
how many counties have both EJI and redlinign data
```

### 4. 00:44

```
how many counties have both EJI and redlinign data
```

### 5. 00:45

```
how mnay counties with both EJI and HOLC data
```

### 6. 00:48

```
how mnay counties with both EJI and HOLC data
```

### 7. 01:21

```
how many counties
```

### 8. 17:37

```
i am testing to see if this works.
```

### 9. 17:38

```
do i have full access to deep seek v4 flash right now
```

### 10. 17:56

```
how many counties have data for HOLC and EJI data
```

### 11. 17:58

```
make eveyrhting again but for the whole U.S. --> lienar model (EJI ~ HOLC polygon number + error)
```

### 12. 18:06

```
control for area so that larger counties with more polygons don't carry the same weight as smaller counties with the same amount of polygons
```

### 13. 18:32

```
make a bar graph showing averages, do quartiles to split x axis
```

### 14. 18:55

```
make it into a violin plot
```

## 2026-12-05

### 15. 22:51

```
add the quartile bar chart.
```

### 16. 23:14

```
make it just environemntal bruden, take away EJI
```

### 17. 23:15

```
make eji and env burden separate and write some markdown around why the EJI is less of a decrease as quartiles incresae: because people take efforts to move towards equioty and do things like EJ initiatives in the msot affected neighborhoods
```

### 18. 23:18

```
turn this into a storymap website where yous croll and things pop up and it's interactive
```

## 2026-12-06

### 19. 00:04

```
put the link to it in the read.me and top of notebook
```

### 20. 00:17

```
how to run cd storymap
```

### 21. 00:18

```
ptu this in the notebook
```

### 22. 00:18

```
how to run form repo what does tha tmean
```

### 23. 00:19

```
what is a terminal
```

### 24. 00:19

```
can you do this for me
```

## 2026-12-08

### 25. 19:28

```
why This page isn’t working
psychic-tribble-4qw6xrx5rjp9hqq4r-8000.app.github.dev is currently unable to handle this request.
```

### 26. 19:29

```
HOLC count has "view blocked" error message. whuy?
```

### 27. 19:31

```
still doesnt work
```

### 28. 19:49

```
insert a text box describing how number of polygons is a proxy for how discrinimatory. draw an example diagram to show that if it's only slighlty divided, people don't care much and don't put muich effort into keeping people with or without loans. however, it there are 600+ distinctions, it shows a clear desire to keep some "undesirable" areas and the people who live in those areas away from "desirable" ones. in this way, polygon number is a proxy for levle of discrimination.
```

### 29. 19:50

```
also describe in methods why controlling for area was done --> it's not fair to call one county that's the size of maryland as more discinimaatory jsut ebcause it's a big countuy. conorlling for size fixes this
```

### 30. 21:37

```
# Final Project Rubric

Total: 30 points. The core elements are worth 20 points and every project is graded on them.
The remaining 10 points come from the optional elements, at up to 5 points each. Choose the ones
that fit your question; most projects will draw on two or three. Points earned on additional
optional elements can make up points lost elsewhere, up to the 30-point total.

Exceptional work on any element can earn up to 2 bonus points.

## Core elements (20 points)

### 1. Proposal (**2 points**)

`proposal.md` is turned in on time. It names the team, states a global change question, links
to the data sources, lists three analysis tasks, and says which of the optional elements the
project plans to use.

### 2. Narrative (**6 points**)

The project tells a clear story that a reader outside the class could follow, written in your
own words.

  - It explains the global change question and why it matters, with references where
    appropriate.
  - It explains the methods in plain language: where the data come from, what was done to them,
    and why.
  - It describes each figure, map or table ("the map shows...") and says what a reader should
    take from it.
  - It ends with a conclusion: what you found, how confident you are in it, and what you would do
    next.
  - Instructor headings are replaced with topical headings. The text is concise; length is not a
    virtue.

### 3. Presentation (**4 points**)

Figures, maps and tables communicate the results clearly.

  - Every figure has labeled axes, units, a legend where needed, and a caption written as a
    sentence.
  - The chart type fits the data, and the layout is deliberate. Visuals avoid clutter and
    overplotting.
  - A reader can follow the results from the rendered page or notebook without running any code.

### 4. Code (**4 points**)

The code is concise, readable, and reproducible.

  - Data are read from their original sources by URL or API, not from files downloaded by hand.
  - Code uses the high-level tools from the course (`ibis`, `plotnine`, `leafmap`, and so on)
    rather than more verbose workarounds.
  - Code avoids common model-generated clutter: no `print` statements in place of displayed
    values, no unnecessary `try` blocks or function definitions, no commented-out code, and few
    comments. Variable names and markdown cells explain the logic instead.
  - Each cell does one clear task. The notebook runs from top to bottom.

### 5. GitHub (**2 points**)

  - The README names the authors, describes the question and the findings, and links to any web
    page or dashboard.
  - The repository passes the notebook check on GitHub Actions, and the badge in the README is
    green.
  - Commits show how the work developed, with clear messages. Files have logical names.

### 6. Process and AI use (**2 points**)

  - The repository includes your conversations with your coding agent, exported to `prompts/`.
  - The README or notebook ends with a short statement on AI use: which models you used, for what,
    what they got wrong, and what you contributed beyond accepting their output.
  - The project is honest about who made each judgment. Output produced by a model is described
    as such, and your own reading is described as yours.

## Optional elements (up to 5 points each)

### A. Tabular data at scale

The project uses `ibis` on DuckDB to filter, join, group and aggregate tabular data, including
data larger than fits comfortably in memory. Claims about speed or memory are supported by
measurements.

### B. Vector data

The project reads and manipulates spatial vector data (with `ibis` spatial functions or
`geopandas`), including at least one spatial operation such as a spatial join, overlay or
distance calculation.

### C. Raster data

The project finds raster data through a STAC search, computes a derived quantity with a streaming
approach, and summarizes it, for example with zonal statistics over vector boundaries.

### D. Interactive maps

The project includes an interactive map made with `leafmap.maplibregl` that has at least two
layers, a legend, and a sensible starting view. The map supports the argument and is described
in the text.

### E. Text as data

The project treats documents as data, using one or more of regular expressions, classifiers
(such as Laya), embeddings and retrieval-augmented generation, or structured extraction with a
schema. Model outputs are compared against the source text, and the project documents cases
where the model was wrong.

### F. Verification against an independent source

At least one result is reconciled against an independent published source. The project
establishes what each source measures before comparing them, and the direction and size of any
discrepancy are quantified and explained.

### G. Web page

The project is published as a web page from the `web/` folder to GitHub Pages. A reader can
understand the question, the main figures or maps, and the conclusion from the page alone. The
README links to it.

### H. Dashboard or app

The project includes an interactive dashboard or app, as covered in module 4, that lets a reader
explore the results. It is published or can be launched from instructions in the README, and it
is linked from the README.

## Failure conditions

The project fabricates data, or presents made-up or "example" numbers, quotations or citations
as if they came from the sources. (Automatic fail)

This applies without change to output from a language model. Models sometimes produce plausible
numbers, quotations or references that are not in the sources. Passing those along as real is the
same failure whether you typed them or accepted them.

The project presents a model's judgment as your own. Using a model is allowed. Misrepresenting who
made the judgment is not.where to work on project
```

### 31. 21:37

```
what prompts have i given kilo code? writ ehtem out, dont change notebook
```

### 32. 21:39

```
which models you used and for what 
write this out. which part was kilo, what is deepseek v4 flash, what is python 3.14.2 for/what does it mean?
```
