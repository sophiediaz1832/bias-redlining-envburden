(() => {
  'use strict';

  const DATA = {
    counties: null,
    quartiles: null,
    holc: null,
    cities: null,
  };

  const state = {
    metric: 'count',
    scatterMetric: 'eji',
    chartFocus: 'both',
    map: null,
    countyLayer: null,
    layerByFips: new Map(),
    selectedFips: null,
    selectedLayer: null,
    scatterChart: null,
    barCharts: {},
    chartsInitialized: false,
    scatterInitialized: false,
    holcMap: null,
    holcLayer: null,
    holcCity: null,
  };

  const C = {
    ink: '#171512',
    ink2: '#3b342d',
    paper: '#f4efe6',
    paper2: '#fbf8f2',
    muted: '#6f655b',
    accent: '#a8432e',
    green: '#5f8f54',
    pink: '#c06f7a',
    grid: 'rgba(23,21,18,.08)',
  };

  const QUARTILE_COLORS = ['#c6dbef', '#9ecae1', '#6baed6', '#2171b5'];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const METRICS = {
    count: {
      label: 'HOLC polygons',
      short: 'HOLC count',
      accessor: (p) => p.n_polygons,
      format: (v) => Math.round(v).toLocaleString(),
      scale: 'log',
      colors: ['#c6dbef', '#9ecae1', '#6baed6', '#4292c6', '#2171b5', '#08519c', '#08306b'],
      note: 'log scale',
    },
    density: {
      label: 'HOLC polygons per 1,000 km²',
      short: 'HOLC density',
      accessor: (p) => p.density,
      format: (v) => (v >= 10 ? Math.round(v).toLocaleString() : v.toFixed(1)),
      scale: 'log',
      colors: ['#c6dbef', '#9ecae1', '#6baed6', '#4292c6', '#2171b5', '#08519c', '#08306b'],
      note: 'log scale',
    },
    eji: {
      label: 'EJI percentile rank',
      short: 'EJI',
      accessor: (p) => p.eji,
      format: (v) => v.toFixed(3),
      scale: 'linear',
      colors: ['#ffffe5', '#fff7bc', '#fee391', '#fec44f', '#fe9929', '#ec7014', '#cc4c02', '#993404', '#662506'],
      note: '0–1 percentile',
    },
    ebm: {
      label: 'Environmental burden module',
      short: 'Environmental burden',
      accessor: (p) => p.ebm,
      format: (v) => v.toFixed(3),
      scale: 'linear',
      colors: ['#ffffe5', '#fff7bc', '#fee391', '#fec44f', '#fe9929', '#ec7014', '#cc4c02', '#993404', '#662506'],
      note: '0–1 percentile',
    },
  };

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  function hexToRgb(hex) {
    const cleaned = hex.replace('#', '');
    return [
      parseInt(cleaned.slice(0, 2), 16),
      parseInt(cleaned.slice(2, 4), 16),
      parseInt(cleaned.slice(4, 6), 16),
    ];
  }

  function rgbToHex(rgb) {
    return (
      '#' +
      rgb
        .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
        .join('')
    );
  }

  function interpolateRgb(stops, t) {
    const clamped = Math.max(0, Math.min(1, t));
    const position = clamped * (stops.length - 1);
    const index = Math.min(Math.floor(position), stops.length - 2);
    const local = position - index;
    const a = stops[index];
    const b = stops[index + 1];
    return rgbToHex([
      a[0] + (b[0] - a[0]) * local,
      a[1] + (b[1] - a[1]) * local,
      a[2] + (b[2] - a[2]) * local,
    ]);
  }

  function prepareMetrics() {
    const features = DATA.counties.features;
    Object.values(METRICS).forEach((meta) => {
      const values = features
        .map((feature) => meta.accessor(feature.properties))
        .filter((v) => Number.isFinite(v));
      meta.min = Math.min(...values);
      meta.max = Math.max(...values);
      meta.rgb = meta.colors.map(hexToRgb);
    });
  }

  function normalize(value, meta) {
    if (meta.scale === 'log') {
      const min = Math.log10(1 + meta.min);
      const max = Math.log10(1 + meta.max);
      return (Math.log10(1 + value) - min) / (max - min || 1);
    }
    return (value - meta.min) / (meta.max - meta.min || 1);
  }

  function colorFor(value, meta) {
    return interpolateRgb(meta.rgb, normalize(value, meta));
  }

  function legendHtml(meta) {
    let mid;
    if (meta.scale === 'log') {
      mid = Math.pow(10, (Math.log10(1 + meta.min) + Math.log10(1 + meta.max)) / 2) - 1;
    } else {
      mid = (meta.min + meta.max) / 2;
    }
    return `
      <p class="legend-title">${meta.label}</p>
      <div class="legend-gradient" style="background:linear-gradient(90deg, ${meta.colors.join(', ')})"></div>
      <div class="legend-labels">
        <span>${meta.format(meta.min)}</span>
        <span>${meta.format(mid)}</span>
        <span>${meta.format(meta.max)}</span>
      </div>
      <p class="legend-title" style="margin:.4rem 0 0;font-weight:600;letter-spacing:.04em;text-transform:none">${meta.note}</p>
    `;
  }

  function countyStyle(feature) {
    const meta = METRICS[state.metric];
    const value = meta.accessor(feature.properties);
    if (!Number.isFinite(value)) {
      return {
        fillColor: '#d9d3c8',
        fillOpacity: 0.45,
        color: C.paper2,
        weight: 0.5,
        opacity: 0.75,
      };
    }
    return {
      fillColor: colorFor(value, meta),
      fillOpacity: 0.82,
      color: C.paper2,
      weight: 0.6,
      opacity: 0.9,
    };
  }

  function popupHtml(p) {
    return `
      <p class="popup-kicker">${p.state} · County profile</p>
      <h3>${p.name}, ${p.state}</h3>
      <div class="popup-grid">
        <div><span>HOLC polygons</span><strong>${p.n_polygons.toLocaleString()}</strong></div>
        <div><span>Land area</span><strong>${p.area_km2.toLocaleString()} km²</strong></div>
        <div><span>HOLC density</span><strong>${p.density.toFixed(1)}</strong><small> / 1,000 km²</small></div>
        <div><span>Quartile</span><strong>${p.quartile_label}</strong></div>
        <div><span>EJI</span><strong>${fmtScore(p.eji)}</strong></div>
        <div><span>Environmental burden</span><strong>${fmtScore(p.ebm)}</strong></div>
      </div>
    `;
  }

  function countyTitle(p) {
    return `${p.name}, ${p.state}`;
  }

  function fmtScore(value) {
    return Number.isFinite(value) ? value.toFixed(3) : '—';
  }

  function updateCountyCard(p) {
    $('#county-card-title').textContent = countyTitle(p);
    const densityLabel = p.quartile_label === 'No EJI data'
      ? 'HOLC data only'
      : `${p.quartile_label} HOLC density`;
    $('#county-card-sub').textContent = `${densityLabel} · ${p.n_polygons.toLocaleString()} polygons`;
    $('#county-stats').innerHTML = `
      <div><span>HOLC polygons</span><strong>${p.n_polygons.toLocaleString()}</strong></div>
      <div><span>Land area</span><strong>${p.area_km2.toLocaleString()} km²</strong></div>
      <div><span>HOLC density</span><strong>${p.density.toFixed(1)}</strong><small> / 1,000 km²</small></div>
      <div><span>Quartile</span><strong>${p.quartile_label}</strong></div>
      <div><span>EJI</span><strong>${fmtScore(p.eji)}</strong></div>
      <div><span>Environmental burden</span><strong>${fmtScore(p.ebm)}</strong></div>
    `;
  }

  function selectCounty(props, layer = null, options = {}) {
    if (state.selectedLayer && state.selectedLayer !== layer) {
      state.selectedLayer.setStyle(countyStyle(state.selectedLayer.feature));
    }
    state.selectedFips = props.fips;
    if (layer) {
      state.selectedLayer = layer;
      layer.setStyle({ weight: 2, color: C.ink, fillOpacity: 0.92 });
    }
    updateCountyCard(props);
    if (options.focusMap && layer && state.map) {
      state.map.fitBounds(layer.getBounds(), { maxZoom: 9, padding: [30, 30] });
      layer.openPopup();
    }
  }

  function fitCountyBounds() {
    if (state.map && state.countyLayer) {
      state.map.fitBounds(state.countyLayer.getBounds(), { padding: [0, 0] });
      state.map.closePopup();
    }
  }

  function updateLegend() {
    const legend = $('#map-legend');
    if (legend) legend.innerHTML = legendHtml(METRICS[state.metric]);
  }

  function setMapMetric(metric) {
    if (!METRICS[metric]) return;
    state.metric = metric;
    $$('.metric-btn').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.metric === metric);
    });
    if (state.countyLayer) {
      state.countyLayer.setStyle(countyStyle);
      if (state.selectedFips) {
        const layer = state.layerByFips.get(state.selectedFips);
        if (layer) layer.setStyle({ weight: 2, color: C.ink, fillOpacity: 0.92 });
      }
    }
    updateLegend();
  }

  function populateSearch() {
    const datalist = $('#county-list');
    if (!datalist) return;
    const sorted = DATA.counties.features.slice().sort((a, b) => {
      const av = `${a.properties.name}, ${a.properties.state}`;
      const bv = `${b.properties.name}, ${b.properties.state}`;
      return av.localeCompare(bv);
    });
    datalist.innerHTML = sorted
      .map((feature) => {
        const label = `${feature.properties.name}, ${feature.properties.state}`;
        return `<option value="${label}"></option>`;
      })
      .join('');
  }

  function focusCountyOnMap(props) {
    const layer = state.layerByFips.get(props.fips);
    if (!layer) return;
    const mapStory = $('#map-story');
    if (mapStory) mapStory.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    window.setTimeout(() => {
      if (!state.map) return;
      state.map.fitBounds(layer.getBounds(), { maxZoom: 9, padding: [30, 30] });
      layer.openPopup();
      selectCounty(props, layer);
    }, reduceMotion ? 50 : 450);
  }

  function handleSearch(event) {
    event.preventDefault();
    const input = $('#county-search');
    const query = input.value.trim().toLowerCase();
    if (!query) {
      fitCountyBounds();
      return;
    }
    const features = DATA.counties.features;
    const exact = features.find(
      (feature) => `${feature.properties.name}, ${feature.properties.state}`.toLowerCase() === query
    );
    const contains = features.find(
      (feature) => `${feature.properties.name}, ${feature.properties.state}`.toLowerCase().includes(query)
    );
    const nameOnly = features.find((feature) =>
      feature.properties.name.toLowerCase().includes(query)
    );
    const match = exact || contains || nameOnly;
    if (match) {
      focusCountyOnMap(match.properties);
    } else {
      input.value = '';
    }
  }

  function initCountyMap() {
    const map = L.map('county-map', {
      zoomControl: false,
      scrollWheelZoom: false,
      preferCanvas: true,
      minZoom: 3,
      maxZoom: 12,
    });

    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution:
        'Tiles &copy; Esri &mdash; Sources: Esri, HERE, Garmin, &copy; OpenStreetMap contributors, and the GIS User Community',
      maxZoom: 16,
    }).addTo(map);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const layer = L.geoJSON(DATA.counties, {
      style: countyStyle,
      onEachFeature: (feature, countyLayer) => {
        const props = feature.properties;
        state.layerByFips.set(props.fips, countyLayer);
        countyLayer.bindTooltip(`${props.name}, ${props.state}`, {
          className: 'county-tooltip',
          sticky: true,
          direction: 'top',
          opacity: 1,
        });
        countyLayer.bindPopup(() => popupHtml(props), {
          maxWidth: 330,
          className: 'county-popup',
        });
        countyLayer.on('mouseover', () => {
          countyLayer.setStyle({ weight: 2, color: C.ink, fillOpacity: 0.92 });
          countyLayer.bringToFront();
        });
        countyLayer.on('mouseout', () => {
          if (state.selectedFips === props.fips) {
            countyLayer.setStyle({ weight: 2, color: C.ink, fillOpacity: 0.92 });
          } else {
            layer.resetStyle(countyLayer);
          }
        });
        countyLayer.on('click', () => {
          selectCounty(props, countyLayer);
          countyLayer.openPopup();
        });
      },
    }).addTo(map);

    state.map = map;
    state.countyLayer = layer;

    fitCountyBounds();
    updateLegend();
    populateSearch();

    const cook = DATA.counties.features.find((feature) => feature.properties.fips === '17031');
    if (cook) {
      state.selectedFips = cook.properties.fips;
      const cookLayer = state.layerByFips.get(cook.properties.fips);
      if (cookLayer) cookLayer.setStyle({ weight: 2, color: C.ink, fillOpacity: 0.92 });
      updateCountyCard(cook.properties);
    }

    setTimeout(() => map.invalidateSize(), 120);
    window.addEventListener('resize', () => map.invalidateSize());
  }

  function chartFont() {
    return getComputedStyle(document.body).fontFamily;
  }

  const ciBarsPlugin = {
    id: 'ciBars',
    afterDatasetsDraw(chart) {
      const dataset = chart.data.datasets[0];
      const se = dataset && dataset.se;
      if (!se || chart.config.type !== 'bar') return;
      const { ctx, scales } = chart;
      if (!scales.y) return;
      const meta = chart.getDatasetMeta(0);
      ctx.save();
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 1.25;
      meta.data.forEach((element, index) => {
        const value = Number(dataset.data[index]);
        const error = se[index];
        if (!Number.isFinite(value) || !Number.isFinite(error)) return;
        const low = scales.y.getPixelForValue(value - 1.96 * error);
        const high = scales.y.getPixelForValue(value + 1.96 * error);
        const x = element.x;
        ctx.beginPath();
        ctx.moveTo(x, low);
        ctx.lineTo(x, high);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 4, low);
        ctx.lineTo(x + 4, low);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x - 4, high);
        ctx.lineTo(x + 4, high);
        ctx.stroke();
      });
      ctx.restore();
    },
  };

  function createBarChart(canvasId, values, ses, color, quartiles) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    return new Chart(canvas, {
      type: 'bar',
      data: {
        labels: quartiles.map((q) => [q.quartile, `n=${q.n}`]),
        datasets: [
          {
            data: values,
            backgroundColor: color,
            hoverBackgroundColor: color,
            borderRadius: 6,
            barPercentage: 0.66,
            categoryPercentage: 0.76,
            se: ses,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduceMotion
          ? false
          : { duration: 950, easing: 'easeOutQuart' },
        layout: { padding: { top: 14 } },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: C.muted, font: { size: 10 }, padding: 6 },
          },
          y: {
            min: 0,
            max: 1,
            border: { display: false },
            grid: { color: C.grid },
            ticks: { stepSize: 0.2, color: C.muted, font: { size: 10 } },
            title: {
              display: true,
              text: 'Population-weighted mean',
              color: C.muted,
              font: { size: 10 },
            },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: C.ink,
            titleColor: C.paper2,
            bodyColor: C.paper2,
            padding: 10,
            cornerRadius: 8,
            displayColors: false,
            callbacks: {
              title: (items) => {
                const q = quartiles[items[0].dataIndex];
                return `${q.label} · n=${q.n}`;
              },
              label: (ctx) => {
                const q = quartiles[ctx.dataIndex];
                const se = ctx.dataset.se[ctx.dataIndex];
                return [
                  `Mean: ${Number(ctx.raw).toFixed(3)}`,
                  `95% CI: ${(ctx.raw - 1.96 * se).toFixed(3)}–${(ctx.raw + 1.96 * se).toFixed(3)}`,
                  `Density: ${q.density_min}–${q.density_max}`,
                ];
              },
            },
          },
        },
      },
    });
  }

  function initBarCharts() {
    if (state.chartsInitialized) return;
    state.chartsInitialized = true;
    const quartiles = DATA.quartiles.quartiles;
    state.barCharts.eji = createBarChart(
      'eji-bars',
      quartiles.map((q) => q.eji_mean),
      quartiles.map((q) => q.eji_se),
      C.green,
      quartiles
    );
    state.barCharts.ebm = createBarChart(
      'ebm-bars',
      quartiles.map((q) => q.ebm_mean),
      quartiles.map((q) => q.ebm_se),
      C.pink,
      quartiles
    );
    applyChartFocus();
  }

  function applyChartFocus() {
    const wrap = $('.charts-sticky');
    if (!wrap) return;
    wrap.classList.toggle('has-focus', state.chartFocus !== 'both');
    const ejiCard = $('#eji-card');
    const ebmCard = $('#ebm-card');
    if (ejiCard) ejiCard.classList.toggle('is-focus', state.chartFocus === 'eji');
    if (ebmCard) ebmCard.classList.toggle('is-focus', state.chartFocus === 'ebm');
  }

  function setChartFocus(focus) {
    state.chartFocus = focus === 'eji' || focus === 'ebm' ? focus : 'both';
    applyChartFocus();
  }

  function scatterDatasets(metric) {
    const datasets = [1, 2, 3, 4].map((quartile, index) => {
      const data = DATA.counties.features
        .filter((feature) => feature.properties.quartile === quartile)
        .filter((feature) => Number.isFinite(feature.properties[metric]))
        .map((feature) => ({
          x: feature.properties.density,
          y: feature.properties[metric],
          p: feature.properties,
        }));
      return {
        label: `Q${quartile}`,
        data,
        pointRadius: 4.1,
        pointHoverRadius: 7,
        pointBorderWidth: 0.5,
        pointBorderColor: 'rgba(23,21,18,.3)',
        pointBackgroundColor: QUARTILE_COLORS[index],
        backgroundColor: QUARTILE_COLORS[index],
        showLine: false,
      };
    });

    const { slope, intercept } = DATA.quartiles.regressions[metric];
    const densityMin = METRICS.density.min;
    const densityMax = METRICS.density.max;
    const line = [];
    for (let i = 0; i <= 90; i += 1) {
      const t = i / 90;
      const x = Math.exp(Math.log(densityMin) + t * (Math.log(densityMax) - Math.log(densityMin)));
      line.push({ x, y: intercept + slope * x });
    }
    datasets.push({
      label: 'Linear fit',
      type: 'line',
      data: line,
      borderColor: C.ink,
      borderWidth: 1.4,
      borderDash: [6, 5],
      pointRadius: 0,
      pointHoverRadius: 0,
      fill: false,
      tension: 0,
    });
    return datasets;
  }

  function initScatterChart() {
    if (state.scatterInitialized) return;
    state.scatterInitialized = true;
    const canvas = document.getElementById('scatter-chart');
    if (!canvas) return;

    state.scatterChart = new Chart(canvas, {
      type: 'scatter',
      data: { datasets: scatterDatasets(state.scatterMetric) },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduceMotion ? false : { duration: 800, easing: 'easeOutQuart' },
        interaction: { mode: 'nearest', intersect: true },
        scales: {
          x: {
            type: 'logarithmic',
            min: 0.1,
            max: 1000,
            title: {
              display: true,
              text: 'HOLC polygons per 1,000 km² (log scale)',
              color: C.muted,
              font: { size: 10 },
            },
            ticks: {
              color: C.muted,
              font: { size: 10 },
              callback: (value) => (value >= 1 ? Number(value).toLocaleString() : value.toFixed(1)),
            },
            grid: { color: C.grid },
          },
          y: {
            min: 0,
            max: 1,
            title: {
              display: true,
              text: METRICS[state.scatterMetric].short,
              color: C.muted,
              font: { size: 10 },
            },
            ticks: { stepSize: 0.2, color: C.muted, font: { size: 10 } },
            grid: { color: C.grid },
          },
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 8,
              boxHeight: 8,
              color: C.ink2,
              font: { size: 10 },
              padding: 12,
            },
          },
          tooltip: {
            backgroundColor: C.ink,
            titleColor: C.paper2,
            bodyColor: C.paper2,
            padding: 10,
            cornerRadius: 8,
            filter: (item) => item.dataset.label !== 'Linear fit',
            callbacks: {
              title: (items) => {
                const p = items[0].raw.p;
                return `${p.name}, ${p.state}`;
              },
              label: (ctx) => {
                const p = ctx.raw.p;
                const meta = METRICS[state.scatterMetric];
                return [
                  `HOLC density: ${p.density.toFixed(1)} per 1,000 km²`,
                  `${meta.short}: ${p[state.scatterMetric].toFixed(3)}`,
                  `Quartile: ${p.quartile_label}`,
                ];
              },
            },
          },
        },
        onClick: (event, elements) => {
          if (!state.scatterChart || !elements.length) return;
          const element = elements[0];
          const dataset = state.scatterChart.data.datasets[element.datasetIndex];
          if (!dataset || dataset.label === 'Linear fit') return;
          const raw = dataset.data[element.index];
          if (!raw || !raw.p) return;
          const layer = state.layerByFips.get(raw.p.fips);
          selectCounty(raw.p, layer);
        },
      },
    });
  }

  function updateScatterMetric(metric) {
    state.scatterMetric = metric;
    $$('.scatter-btn').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.metric === metric);
    });
    const chart = state.scatterChart;
    if (!chart) return;
    chart.data.datasets = scatterDatasets(metric);
    chart.options.scales.y.title.text = METRICS[metric].short;
    chart.update();
    const note = $('#scatter-note');
    if (note) {
      note.textContent = `Simple linear fit for ${METRICS[metric].label}; associations are not causal.`;
    }
  }

  function updateCitySummary(city, features) {
    const summary = $('#city-summary');
    if (!summary) return;
    const counts = { A: 0, B: 0, C: 0, D: 0, Other: 0 };
    features.forEach((feature) => {
      const grade = feature.properties.grade;
      if (gradesHas(counts, grade)) counts[grade] += 1;
      else counts.Other += 1;
    });
    const total = features.length || 1;
    const chips = ['A', 'B', 'C', 'D']
      .map((grade) => {
        const share = Math.round((counts[grade] / total) * 100);
        const label = counts[grade] > 0 && share < 1 ? '<1%' : `${share}%`;
        return `<span class="grade-chip"><i class="grade-${grade.toLowerCase()}"></i>${grade} ${label}</span>`;
      })
      .concat(
        counts.Other
          ? (() => {
              const share = Math.round((counts.Other / total) * 100);
              const label = share < 1 ? '<1%' : `${share}%`;
              return [`<span class="grade-chip"><i class="grade-other"></i>Other ${label}</span>`];
            })()
          : []
      )
      .join('');
    summary.innerHTML = `
      <h3>${city.city}, ${city.state}</h3>
      <p>${total.toLocaleString()} HOLC polygons · grade mix</p>
      <div class="grade-chips">${chips}</div>
    `;
  }

  function gradesHas(counts, grade) {
    return Object.prototype.hasOwnProperty.call(counts, grade);
  }

  function selectCity(key) {
    if (!state.holcMap) return;
    const city = DATA.cities.find((item) => item.key === key) || DATA.cities[0];
    if (!city) return;
    state.holcCity = city.key;
    $$('.city-btn').forEach((button) => {
      button.classList.toggle('is-active', button.dataset.city === city.key);
    });
    const features = DATA.holc.features.filter(
      (feature) => `${feature.properties.city}, ${feature.properties.state}` === city.key
    );
    if (state.holcLayer) state.holcMap.removeLayer(state.holcLayer);
    state.holcLayer = L.geoJSON(
      { type: 'FeatureCollection', features },
      {
        style: (feature) => ({
          fillColor: feature.properties.fill || '#d9838d',
          fillOpacity: 0.72,
          color: C.paper2,
          weight: 0.7,
          opacity: 0.9,
        }),
        onEachFeature: (feature, layer) => {
          const props = feature.properties;
          const gradeLabel = props.grade ? `Grade ${props.grade}` : 'Non-residential';
          layer.bindTooltip(`${gradeLabel} · ${props.category || 'HOLC area'}`, {
            className: 'county-tooltip',
            sticky: true,
            direction: 'top',
            opacity: 1,
          });
          layer.bindPopup(
            `<div class="popup-kicker">${gradeLabel}</div><h3>${props.category || 'HOLC area'}</h3><p>${props.city}, ${props.state}</p>`,
            { maxWidth: 260, className: 'county-popup' }
          );
        },
      }
    ).addTo(state.holcMap);
    state.holcMap.fitBounds(state.holcLayer.getBounds(), { padding: [24, 24], maxZoom: 13 });
    updateCitySummary(city, features);
    setTimeout(() => state.holcMap.invalidateSize(), 100);
  }

  function initHolcMap() {
    const map = L.map('holc-map', {
      zoomControl: false,
      scrollWheelZoom: false,
      preferCanvas: true,
      minZoom: 4,
      maxZoom: 14,
    });
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution:
        'Tiles &copy; Esri &mdash; Sources: Esri, HERE, Garmin, &copy; OpenStreetMap contributors, and the GIS User Community',
      maxZoom: 16,
    }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    state.holcMap = map;

    const buttons = $('#city-buttons');
    if (buttons) {
      buttons.innerHTML = DATA.cities
        .map(
          (city) =>
            `<button class="city-btn" type="button" data-city="${city.key}">${city.city}, ${city.state}</button>`
        )
        .join('');
      buttons.addEventListener('click', (event) => {
        const button = event.target.closest('.city-btn');
        if (button) selectCity(button.dataset.city);
      });
    }

    selectCity(DATA.cities[0].key);
    setTimeout(() => map.invalidateSize(), 120);
    window.addEventListener('resize', () => map.invalidateSize());
  }

  function initStepObserver() {
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const step = entry.target;
          const parent = step.parentElement;
          $$('.step', parent).forEach((item) => item.classList.remove('is-active'));
          step.classList.add('is-active');
          if (step.dataset.metric) setMapMetric(step.dataset.metric);
          if (step.dataset.chart) setChartFocus(step.dataset.chart);
        });
      },
      { rootMargin: '-42% 0px -42% 0px', threshold: 0 }
    );
    $$('.step').forEach((step) => observer.observe(step));
  }

  function initReveal() {
    const elements = $$('.reveal');
    if (!('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    elements.forEach((element) => observer.observe(element));
  }

  function initProgress() {
    const bar = $('#progress');
    if (!bar) return;
    let ticking = false;
    const update = () => {
      const root = document.documentElement;
      const max = root.scrollHeight - root.clientHeight;
      bar.style.transform = `scaleX(${max > 0 ? root.scrollTop / max : 0})`;
      ticking = false;
    };
    window.addEventListener(
      'scroll',
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
      },
      { passive: true }
    );
    update();
  }

  function initChartObservers() {
    if (!('IntersectionObserver' in window)) {
      initBarCharts();
      initScatterChart();
      return;
    }
    const chartStory = $('#quartile-story');
    if (chartStory) {
      const chartObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            initBarCharts();
            chartObserver.disconnect();
          });
        },
        { threshold: 0.15 }
      );
      chartObserver.observe(chartStory);
    }
    const explore = $('#explore-heading');
    if (explore) {
      const exploreObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            initScatterChart();
            exploreObserver.disconnect();
          });
        },
        { threshold: 0.1 }
      );
      exploreObserver.observe(explore);
    }
  }

  function bindControls() {
    $$('.metric-btn').forEach((button) => {
      button.addEventListener('click', () => setMapMetric(button.dataset.metric));
    });
    $$('.scatter-btn').forEach((button) => {
      button.addEventListener('click', () => updateScatterMetric(button.dataset.metric));
    });
    const reset = $('#reset-map');
    if (reset) reset.addEventListener('click', fitCountyBounds);
    const searchForm = $('#county-search-form');
    if (searchForm) searchForm.addEventListener('submit', handleSearch);
    const viewMap = $('#county-view-map');
    if (viewMap) {
      viewMap.addEventListener('click', () => {
        const feature = DATA.counties.features.find(
          (item) => item.properties.fips === state.selectedFips
        );
        if (feature) focusCountyOnMap(feature.properties);
      });
    }
  }

  async function loadData() {
    const files = await Promise.all([
      fetch('data/counties.geojson').then((response) => {
        if (!response.ok) throw new Error('Unable to load counties.geojson');
        return response.json();
      }),
      fetch('data/quartiles.json').then((response) => {
        if (!response.ok) throw new Error('Unable to load quartiles.json');
        return response.json();
      }),
      fetch('data/holc_spotlights.geojson').then((response) => {
        if (!response.ok) throw new Error('Unable to load holc_spotlights.geojson');
        return response.json();
      }),
      fetch('data/holc_cities.json').then((response) => {
        if (!response.ok) throw new Error('Unable to load holc_cities.json');
        return response.json();
      }),
    ]);
    DATA.counties = files[0];
    DATA.quartiles = files[1];
    DATA.holc = files[2];
    DATA.cities = files[3];
  }

  async function main() {
    try {
      await loadData();
      prepareMetrics();
      Chart.defaults.font.family = chartFont();
      Chart.defaults.color = C.muted;
      Chart.register(ciBarsPlugin);

      initReveal();
      initProgress();
      initCountyMap();
      bindControls();
      initHolcMap();
      initStepObserver();
      initChartObservers();
    } catch (error) {
      console.error(error);
      const map = $('#county-map');
      if (map) {
        map.innerHTML =
          '<div style="display:grid;place-items:center;height:100%;padding:2rem;text-align:center;font-family:inherit;color:#3b342d">The storymap data could not be loaded. Run this site from a local web server.<br><small>python3 -m http.server 8000</small></div>';
      }
    }
  }

  document.addEventListener('DOMContentLoaded', main);
})();
