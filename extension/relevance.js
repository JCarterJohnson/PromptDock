// Unigrams and adjacent phrases use the same normalization as the suggestion cube.
function features(text) {
  const words = CueMatch.words(text);
  return [...words, ...words.slice(1).map((word, i) => words[i] + " " + word)];
}

// A term counts once per turn, so repetition inside a long reply can't dominate.
function discussionTerms(turns) {
  const counts = new Map();
  turns.forEach(({ text, weight }, i) => {
    const importance = weight * (1 + (0.25 * i) / turns.length);
    for (const term of new Set(features(text)))
      counts.set(term, (counts.get(term) || 0) + importance);
  });
  return [...counts];
}

function rankDiscussion(prompts, terms) {
  const context = new Map(terms);
  const frequency = new Map();
  const docs = prompts.map((p) => {
    const title = new Set(features(p.title));
    const body = new Set(
      p.messages.flatMap((m) =>
        features(m.content.replace(/{{[^{}]+}}/g, " ")),
      ),
    );
    const hits = [];
    for (const term of new Set([...title, ...body])) {
      if (!context.has(term)) continue;
      hits.push(term);
      frequency.set(term, (frequency.get(term) || 0) + 1);
    }
    return { id: p.id, hits, title, length: body.size };
  });
  const average = docs.reduce((sum, d) => sum + d.length, 0) / docs.length || 1;
  return new Map(
    docs.map(({ id, hits, title, length }) => {
      let score = 0;
      for (const term of hits) {
        const rarity = Math.log(
          (prompts.length + 1) / (frequency.get(term) + 0.5),
        );
        const strength = title.has(term)
          ? 3
          : 1 / Math.sqrt(0.5 + (0.5 * length) / average);
        score +=
          rarity *
          strength *
          Math.log1p(context.get(term)) *
          (term.includes(" ") ? 1.6 : 1);
      }
      return [id, score];
    }),
  );
}
