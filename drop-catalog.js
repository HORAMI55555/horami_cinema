// Theme membership is derived from live review metadata; snapshots are for auditing.
const DropCatalog = (() => {
  function qualifies(movie, tags, rule) {
    if (!rule || !Object.keys(rule).length) return false;
    return Object.entries(rule).every(([key, values]) => {
      switch (key) {
        case 'genreAny': return values.includes(movie.genre);
        case 'genreNone': return !values.includes(movie.genre);
        case 'tagsAny': return values.some(tag => tags.includes(tag));
        case 'tagsNone': return !values.some(tag => tags.includes(tag));
        case 'minScare': return movie.rating_category==='horror' && Number.isFinite(movie.scare) && movie.scare >= values;
        case 'maxScare': return movie.rating_category==='horror' && Number.isFinite(movie.scare) && movie.scare <= values;
        default: return false;
      }
    });
  }

  function classify(themes, movies, metadata, editorial) {
    return themes.map(theme => {
      const excluded = new Set(theme.excludeMovieIds);
      const included = new Set(theme.editorialIncludeIds);
      const ids = new Set();
      for (const movie of movies) {
        if (excluded.has(movie.id)) continue;
        const tags = metadata[movie.id]?.tags || [];
        if (included.has(movie.id) || editorial[movie.id]?.includes(theme.editorialTag) ||
            tags.includes(theme.editorialTag) || qualifies(movie, tags, theme.autoRule)) ids.add(movie.id);
      }
      return {...theme, ids};
    });
  }

  function seasonalRank(theme, day, year) {
    const p = theme.seasonalPriority;
    if (!p) return 0;
    const last = new Date(Date.UTC(year, 2, 0)).getUTCDate();
    const end = p.endMonthDay.replace('02-LAST', '02-' + last);
    const start = p.startMonthDay;
    const active = start <= end ? day >= start && day <= end : day >= start || day <= end;
    return active ? p.priority : 0;
  }

  function rotate(items, seed) {
    if (!items.length) return [];
    const pivot = seed % items.length;
    return [...items.slice(pivot), ...items.slice(0, pivot)];
  }

  function seasonPriority(config, now = new Date()) {
    const parts = new Intl.DateTimeFormat('en', {year:'numeric', month:'2-digit', day:'2-digit',
      timeZone:config.seasonalPolicy.timezone}).formatToParts(now);
    const date = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return theme => seasonalRank(theme, date.month + '-' + date.day, Number(date.year));
  }

  function order(themes, seed, config, now = new Date()) {
    const eligible = themes.filter(theme => theme.ids.size >= config.matching.minimumDistinctWorks);
    const rank = seasonPriority(config, now);
    const seasonal = rotate(eligible.filter(theme => theme.seasonalPriority), seed).sort((a,b) => rank(b)-rank(a));
    const regular = eligible.filter(theme => !theme.seasonalPriority);
    // Alternate contrasting portions of the editorial sequence across visits.
    const half = Math.ceil(regular.length / 2);
    const first = rotate(regular.slice(0,half), seed);
    const second = rotate(regular.slice(half), seed);
    const mixed = first.flatMap((theme,i) => (seed % 2 ? [second[i],theme] : [theme,second[i]]).filter(Boolean));
    if (seasonal.length && rank(seasonal[0])) mixed.splice(seed % 3, 0, seasonal.shift());
    seasonal.forEach((theme,i) => mixed.splice(Math.min(mixed.length,4+i*4),0,theme));
    return mixed;
  }
  const url = (theme,lang) => 'index.html?lang='+lang+'&drop='+encodeURIComponent(theme.id)+'#collection';
  async function json(file) {
    const response = await fetch('data/'+file+'.json');
    if (!response.ok) throw Error(file);
    return response.json();
  }
  const ready = json('cinema-drops-config').catch(() => null);
  return {classify, order, seasonPriority, url, ready, json};
})();
