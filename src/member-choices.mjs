/**
 * What someone can pick for one place at the table, split the way it matters to them: what their plan already covers,
 * and what costs extra. Runs in the page as well, so it uses nothing from outside itself but whoPays, which is there too.
 * `price` puts what a question costs with a model into words.
 */
export function memberChoices(provider, info = {}, catalog = [], price = () => 'Pay per question') {
  const own = catalog.filter((c) => c.provider === provider);
  const app = provider + '-cli';
  const strengths = { flagship: 'For the hardest questions', balanced: 'Good at most things', fast: 'Quick answers' };
  const fromCatalog = (c) => {
    const note = (c.label.match(/[(]([^)]*)[)]$/) || [])[1] || '';
    return {
      value: c.value,
      name: c.label.replace(/^.* Plan · /, '').replace(/^Cursor · /, '').replace(/ [(][^)]*[)]$/, '').replace(/^Claude /, ''),
      note: strengths[note.split(' · ').pop().toLowerCase()] || '',
    };
  };
  const covered = [];
  const extra = [];
  const more = [];
  const plan = info.planName || { claude: 'Claude', codex: 'ChatGPT', gemini: 'Gemini', grok: 'Grok' }[provider] || '';

  if (['claude', 'codex', 'gemini', 'grok'].includes(provider)) {
    const said = Array.isArray(info.planModels) ? info.planModels : [];
    const inApp = said.length
      ? said.map((m) => ({ value: app + ':' + m.id, also: m.also ? app + ':' + m.also : '', name: m.name, note: m.about, older: m.older }))
      : own.filter((c) => c.value.startsWith(app + ':') && !/-(?:low|medium|high|xhigh)$/.test(c.value)).map(fromCatalog);
    if (info.cliAvailable) {
      const usual = inApp.find((m) => m.value === app + ':' + info.usualModel)?.name;
      covered.push({ value: app, name: 'Auto', note: usual ? 'Picked for you. Now: ' + usual : 'Picked for you' });
      inApp.forEach((m) => {
        const pays = whoPays(m.value, provider, info);
        if (pays === 'credits') {
          m.tag = 'Credits';
          m.note = /[ ]pro\b/i.test(info.planName || '') ? 'Not in ' + plan + '. Uses paid usage credits.'
            : info.planName ? 'Only some ' + plan + ' seats cover it. The rest use paid usage credits.'
            : 'Only Claude Max and Ultra cover it. Other plans use paid usage credits.';
        } else if (/fable/i.test(m.value)) m.note = 'Up to half of your weekly limit, and it uses that faster';
        (m.older ? more : pays === 'credits' ? extra : covered).push(m);
      });
    }
    if (info.apiAvailable) {
      const said = info.keyFrom ? 'your ' + info.keyFrom + ' key' : 'your key';
      own.filter((c) => !c.value.startsWith(app)).map(fromCatalog).forEach((m) => {
        extra.push({ ...m, tag: 'API', note: price(m.value) + ', with ' + said });
      });
    }
  } else if (provider === 'openrouter') {
    const said = Array.isArray(info.planModels) ? info.planModels : [];
    (said.length ? said.map((m) => ({ value: m.id, name: m.name, maker: m.maker })) : own.map(fromCatalog)).forEach((m) => {
      extra.push({ ...m, tag: 'API', note: [m.maker, price(m.value)].filter(Boolean).join(' · ') });
    });
  } else if (provider === 'cursor') {
    covered.push(...own.map(fromCatalog).map((m) => ({ ...m, name: 'Auto', note: 'Cursor picks the model' })));
  } else if (info.model) {
    extra.push({ value: info.model, name: info.model, note: '' });
  }
  return { plan, covered, extra, more };
}
