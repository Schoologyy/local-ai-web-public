import './style.css';
import './open-blank-page.js';
import {
  MODEL_CATALOG,
  getHuggingFaceSearchUrl,
  getModelResourceEstimate,
  matchesModelCatalogEntry,
} from './model-catalog.js';

const grid = document.querySelector('#model-grid');
const search = document.querySelector('#model-search');
const family = document.querySelector('#family-filter');
const size = document.querySelector('#size-filter');
const task = document.querySelector('#task-filter');
const count = document.querySelector('#result-count');
const noResults = document.querySelector('#no-results');
const cardsByName = new Map();
let filterTimer = 0;

function renderCatalog() {
  grid.replaceChildren();
  for (const model of MODEL_CATALOG) {
    const card = document.createElement('article');
    card.className = 'model-card';
    card.dataset.name = model.name;
    card.dataset.family = model.family;
    card.dataset.size = model.size;
    card.dataset.task = model.task;

    const top = document.createElement('div');
    top.className = 'model-card-top';
    const familyBadge = document.createElement('span');
    familyBadge.className = `model-family family-${model.family}`;
    familyBadge.textContent = model.family.toUpperCase();
    const sizeBadge = document.createElement('span');
    sizeBadge.className = 'size-badge';
    sizeBadge.textContent = model.approximateSize;
    top.append(familyBadge, sizeBadge);

    const title = document.createElement('h3');
    title.textContent = model.name;
    const description = document.createElement('p');
    description.className = 'model-description';
    description.textContent = model.description;
    const estimate = getModelResourceEstimate(model);
    const metadata = document.createElement('p');
    metadata.className = 'model-metadata';
    metadata.textContent = `${estimate.parameters} parameters · ${estimate.quantization} download estimate · ${estimate.contextTokens.toLocaleString()}-token Localy context · plan for about ${estimate.estimatedFreeRamGb} GB free RAM`;
    const tags = document.createElement('div');
    tags.className = 'model-tags';
    for (const tagText of model.tags) {
      const tag = document.createElement('span');
      tag.textContent = tagText;
      tags.append(tag);
    }
    const link = document.createElement('a');
    link.className = 'download-link';
    link.href = getHuggingFaceSearchUrl(model.name);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Browse GGUF downloads ';
    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    link.append(arrow);

    card.append(top, title, description, metadata, tags, link);
    grid.append(card);
    cardsByName.set(model.name, card);
  }
}

function filterModels() {
  const query = search.value.trim().toLowerCase();
  let visibleCount = 0;

  for (const model of MODEL_CATALOG) {
    const card = cardsByName.get(model.name);
    const matches = model && matchesModelCatalogEntry(model, {
      query,
      family: family.value,
      size: size.value,
      task: task.value,
    });
    card.hidden = !matches;
    if (matches) visibleCount += 1;
  }

  count.textContent = `${visibleCount} ${visibleCount === 1 ? 'model' : 'models'}`;
  noResults.hidden = visibleCount > 0;
}

search.addEventListener('input', () => {
  window.clearTimeout(filterTimer);
  filterTimer = window.setTimeout(filterModels, 100);
});
for (const filter of [family, size, task]) {
  filter.addEventListener('change', filterModels);
}

document.querySelector('#reset-filters').addEventListener('click', () => {
  search.value = '';
  family.value = 'all';
  size.value = 'all';
  task.value = 'all';
  filterModels();
  search.focus();
});

renderCatalog();
filterModels();
