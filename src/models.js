import './style.css';

const cards = [...document.querySelectorAll('.model-card')];
const search = document.querySelector('#model-search');
const family = document.querySelector('#family-filter');
const size = document.querySelector('#size-filter');
const task = document.querySelector('#task-filter');
const count = document.querySelector('#result-count');
const noResults = document.querySelector('#no-results');

function filterModels() {
  const query = search.value.trim().toLowerCase();
  let visibleCount = 0;

  for (const card of cards) {
    const matches =
      (!query || `${card.dataset.search} ${card.dataset.name}`.toLowerCase().includes(query)) &&
      (family.value === 'all' || card.dataset.family === family.value) &&
      (size.value === 'all' || card.dataset.size === size.value) &&
      (task.value === 'all' || card.dataset.task === task.value);

    card.hidden = !matches;
    if (matches) visibleCount += 1;
  }

  count.textContent = `${visibleCount} ${visibleCount === 1 ? 'model' : 'models'}`;
  noResults.hidden = visibleCount > 0;
}

for (const filter of [search, family, size, task]) {
  filter.addEventListener('input', filterModels);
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

filterModels();
