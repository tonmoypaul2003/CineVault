const fold = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const roles = {
  actor: credit => !credit.job,
  director: credit => credit.job === 'Director',
  writer: credit => ['Writer', 'Screenplay', 'Story', 'Teleplay'].includes(credit.job),
  composer: credit => credit.job === 'Original Music Composer',
  producer: credit => ['Producer', 'Executive Producer'].includes(credit.job)
};

export async function searchCatalog(input, {local, connected, request, detail, cacheTitles}) {
  const link = input.trim().match(/^https?:\/\/(?:www\.)?themoviedb\.org\/(movie|tv)\/(\d+)(?:-[^/?#]*)?\/?(?:[?#].*)?$/i);
  if (link) {
    const title = await detail('tmdb:' + link[1].toLowerCase() + ':' + link[2]);
    return title ? [title] : [];
  }

  const prefix = input.match(/^(actor|director|writer|composer|producer|person):\s*/i);
  const role = prefix?.[1].toLowerCase();
  const raw = input.slice(prefix?.[0].length || 0).trim();
  const dated = raw.match(/^(.+?)\s+(?:\((\d{4})\)|(\d{4}))$/);
  const query = dated ? dated[1].trim() : raw;
  const year = dated?.[2] || dated?.[3];
  const term = fold(query);
  if (!term) return [];
  const sameYear = t => !year || t.date?.slice(0, 4) === year;
  const titleMatch = t => [t.title,t.originalTitle].some(name => fold(name).includes(term));
  const localHits = local.filter(t => {
    if (!sameYear(t)) return false;
    if (!role && titleMatch(t)) return true;
    const names = [];
    if (!role || role === 'person' || role === 'actor') names.push(...(t.cast || []));
    if (!role || role === 'person' || role === 'director') names.push(...(t.director || []));
    return names.some(name => fold(name).includes(term));
  });
  if (!connected) return localHits;

  const params = {query, include_adult:'false'};
  const results = async (path, extra={}) => (await request(path,{...params,...extra})).results || [];
  const [movies, shows, mixed] = await Promise.all([
    year && !role ? results('search/movie',{primary_release_year:year}).catch(()=>[]) : [],
    year && !role ? results('search/tv',{first_air_date_year:year}).catch(()=>[]) : [],
    role ? results('search/person') : results('search/multi')
  ].map(p=>Promise.resolve(p).catch(()=>[])));
  const direct = cacheTitles([...movies.map(m=>({...m,media_type:'movie'})),...shows.map(m=>({...m,media_type:'tv'})),...mixed.filter(m=>m.media_type!=='person'&&!role)],'movie').filter(sameYear);
  let people = mixed.filter(p=>role || p.media_type==='person');
  // Multi-search can rank popular titles ahead of a person's full filmography.
  if (!role && !people.length && term.length>1 && !direct.some(t=>fold(t.title)===term))
    people = await results('search/person').catch(()=>[]);
  const exactPeople = people.filter(p=>fold(p.name)===term);
  const selected = (exactPeople.length ? exactPeople : people).slice(0,3);
  const credits = await Promise.all(selected.map(async person=>{
    const data = await request('person/'+person.id+'/combined_credits');
    return [...(data.cast||[]),...(data.crew||[])].filter(c=>
      (!roles[role] || roles[role](c)) && (!year || (c.release_date || c.first_air_date || '').startsWith(year))
    );
  }).map(p=>p.catch(()=>[])));
  const titles = [...direct,...cacheTitles(credits.flat(),'movie'),...localHits.filter(t=>t.source!=='demo')];
  const unique = [...new Map(titles.map(t=>[t.id,t])).values()];
  const exactTitle = t=>[t.title,t.originalTitle].some(name=>fold(name)===term);
  return unique.sort((a,b)=>Number(exactTitle(b))-Number(exactTitle(a)));
}
