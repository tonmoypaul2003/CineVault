const alphabet = new Intl.Collator(undefined, {numeric: true, sensitivity: 'base'});
const releaseYear = title => title.date?.slice(0, 4) || '';

export function selectTitles(titles, {year, genre, order}) {
  const matches = titles.filter(title =>
    (!year || releaseYear(title) === year) && (!genre || title.genres?.includes(genre))
  );
  const byTitle = (a, b) => alphabet.compare(a.title, b.title);
  if (order === 'title') return matches.sort(byTitle);
  if (order === 'genre') return matches.sort((a, b) => {
    const first = a.genres?.[0], second = b.genres?.[0];
    if (!first || !second) return Number(Boolean(second)) - Number(Boolean(first)) || byTitle(a, b);
    return alphabet.compare(first, second) || byTitle(a, b);
  });
  if (order === 'new' || order === 'old') return matches.sort((a, b) => {
    if (!a.date || !b.date) return Number(Boolean(b.date)) - Number(Boolean(a.date)) || byTitle(a, b);
    return (order === 'new' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)) || byTitle(a, b);
  });
  return matches;
}

export function mountResults(root, titles, cards, {defaultOrder, renderDefault, emptyText}) {
  if (!titles.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = emptyText;
    root.replaceChildren(empty);
    return;
  }
  const form = document.createElement('form');
  form.className = 'result-controls';
  function select(label, options) {
    const wrapper = document.createElement('label');
    wrapper.textContent = label;
    const input = document.createElement('select');
    for (const [value, text] of options) input.add(new Option(text, value));
    wrapper.append(input);
    form.append(wrapper);
    return input;
  }
  const years = [...new Set(titles.map(releaseYear).filter(Boolean))].sort().reverse();
  const genres = [...new Set(titles.flatMap(title => title.genres || []))].sort(alphabet.compare);
  const choices = items => items.map(value => [value, value]);
  const order = select('Sort by', [['', defaultOrder], ['new', 'Newest first'], ['old', 'Oldest first'], ['title', 'Title A–Z'], ['genre', 'Primary genre A–Z']]);
  const year = select('Release year', [['', 'All years'], ...choices(years)]);
  const genre = select('Genre', [['', 'All genres'], ...choices(genres)]);
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'secondary';
  reset.textContent = 'Reset';
  const count = document.createElement('small');
  count.className = 'muted';
  form.append(reset, count);
  const grid = document.createElement('div');
  root.replaceChildren(form, grid);
  function paint() {
    const active = Boolean(order.value || year.value || genre.value);
    const results = selectTitles(titles, {year: year.value, genre: genre.value, order: order.value});
    reset.disabled = !active;
    count.textContent = results.length + (results.length === 1 ? ' title' : ' titles');
    if (!active && renderDefault) grid.innerHTML = renderDefault();
    else grid.innerHTML = results.length ? cards(results) : '<div class="empty">No titles match these filters.</div>';
  }
  form.addEventListener('change', paint);
  reset.addEventListener('click', () => { form.reset(); paint(); });
  paint();
}
