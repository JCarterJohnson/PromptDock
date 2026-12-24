// No network or browser APIs. The same tokenizer runs in the worker and isolated content script.
const CueMatch = (() => {
  const stop = new Set(
    "a an and are as at be by can could do does for from had has have help here how i if in into is it its just like make me my need of on or our please should so some than that the their them then these they this to up use using want was we what when where which who will with would you your about any give get following create write generate based prompt provide include always output input return first each also only more most act now below good best new text data response answer tell show way much very all out there dont not".split(
      " ",
    ),
  );
  const forms = new Map();
  for (const group of [
    "summary summarize summarise summaries summarizing summarising recap condense tldr",
    "email emails mail",
    "reply respond replies responding",
    "resume cv résumé",
    "compare comparison comparing versus vs comparisons",
    "price prices pricing cost costs",
    "rewrite rewriting rephrase reword",
    "meeting meetings",
    "note notes",
    "task tasks",
    "review reviewing reviews",
    "analyze analyse analysis analyzing",
    "debug debugging troubleshoot troubleshooting",
    "error errors bug bugs",
    "source sources",
    "research researching",
    "image images picture pictures",
    "product products",
    "listing listings",
    "article articles",
    "paper papers",
    "study studying",
    "translate translation translating",
    "plan planning plans",
    "schedule scheduling",
    "job jobs",
    "application applications",
    "letter letters",
    "video videos",
    "code coding",
    "explain explanation explaining",
    "purchase buy buying",
    "find search looking",
    "flight flights",
    "question questions",
    "outline outlining",
    "recipe recipes",
    "meal meals",
    "script scripts",
    "supplement supplements",
    "dosage dosages dose doses dosing",
    "citation citations",
    "footnote footnotes",
    "screenshot screenshots",
    "choice choices",
    "problem problems",
    "exam exams",
    "story stories",
    "file files",
  ]) {
    const [first, ...aliases] = group.split(" ");
    for (const alias of aliases) forms.set(alias, first);
  }
  function words(text) {
    const result = [];
    for (const raw of text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/['’]/g, "")
      .match(/[\p{L}\p{N}]+/gu) || []) {
      if (raw.length < 2 || stop.has(raw) || /^\d+$/.test(raw)) continue;
      result.push(forms.get(raw) || raw);
    }
    return result;
  }
  function index(prompts) {
    const docs = prompts.map((p) => ({
      id: p.id,
      title: words(p.title),
      body: words(
        p.messages.map((m) => m.content.replace(/{{[^{}]+}}/g, " ")).join(" "),
      ).slice(0, 500),
    }));
    const freq = new Map();
    for (const d of docs)
      for (const w of new Set([...d.title, ...d.body]))
        freq.set(w, (freq.get(w) || 0) + 1);
    return {
      docs,
      weights: Object.fromEntries(
        [...freq].map(([w, n]) => [
          w,
          1 + Math.log((docs.length + 1) / (n + 1)),
        ]),
      ),
    };
  }
  function rank({ docs, weights }, tokens) {
    const q = [...new Set(tokens)];
    if (q.length < 2) return [];
    const hits = [];
    for (const { id, title, body } of docs) {
      const names = new Set(title),
        terms = new Set(body);
      const shared = q.filter((w) => names.has(w) || terms.has(w));
      if (shared.length < 2) continue;
      const titleHits = shared.filter((w) => names.has(w)).length;
      const phrase = (seq) =>
        seq.some(
          (w, i) =>
            i &&
            w !== seq[i - 1] &&
            tokens.some((v, j) => j && v === w && tokens[j - 1] === seq[i - 1]),
        );
      const titlePair = titleHits >= 2 && phrase(title),
        bodyPair = phrase(body);
      const coverage = shared.length / Math.min(q.length, 8);
      const titleCoverage = titleHits / Math.max(1, names.size);
      // Two distinctive terms can identify a short request even in a different order.
      const distinctive = shared.filter((w) => weights[w] >= 3);
      const specificPair =
        coverage >= 0.5 &&
        distinctive.length >= 2 &&
        distinctive.some((w) => names.has(w));
      // Avoid two incidental words buried in a long template.
      if (
        !specificPair &&
        !titlePair &&
        !(titleHits >= 2 && titleCoverage >= 0.5) &&
        !(
          bodyPair &&
          coverage >= 0.5 &&
          (titleHits || shared.length >= 3 || body.length <= 24)
        ) &&
        !(
          shared.length >= 3 &&
          coverage >= 0.45 &&
          (titleHits || shared.length >= 4)
        )
      )
        continue;
      const score =
        shared.reduce((s, w) => s + weights[w] * (names.has(w) ? 2.5 : 1), 0) +
        3 * titleCoverage +
        coverage +
        (titlePair ? 4 : bodyPair ? 2 : 0);
      hits.push({ id, score });
    }
    return hits
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((h) => h.id);
  }
  return { words, index, rank };
})();
