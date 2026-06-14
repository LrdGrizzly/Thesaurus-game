const APP_VERSION = 1;
const DB_NAME = "LanguageNotebookDB";
const CLIENT_ID_KEY = "ln_google_client_id";
const DRIVE_TOKEN_KEY = "ln_drive_token";
const DEFAULT_DRIVE_FOLDER = "Language learning";

const stores = [
  "entries",
  "usageCards",
  "reviewEvents",
  "imports",
  "settings",
  "tombstones",
  "grammarProgress",
  "enrichmentCache"
];

const POS_EN = [
  { key: "noun", label: "Noun", definition: "Names a person, place, thing, idea, or quality.", example: "The argument changed the room." },
  { key: "pronoun", label: "Pronoun", definition: "Replaces a noun or noun phrase.", example: "She revised it carefully." },
  { key: "adjective", label: "Adjective", definition: "Modifies a noun or pronoun.", example: "A precise answer is better than a vague one." },
  { key: "adverb", label: "Adverb", definition: "Modifies a verb, adjective, adverb, or clause.", example: "He answered carefully." },
  { key: "verb", label: "Verb", definition: "Shows action, occurrence, or state.", example: "They refine the draft." },
  { key: "preposition", label: "Preposition", definition: "Shows relation between a noun phrase and another word.", example: "The note is beside the quote." },
  { key: "conjunction", label: "Conjunction", definition: "Connects words, phrases, clauses, or sentences.", example: "I wanted clarity, but the passage resisted it." },
  { key: "interjection", label: "Interjection", definition: "Expresses sudden feeling or reaction.", example: "Ah, that explains the contradiction." }
];

const POS_IT = [
  { key: "nome", label: "Nome", definition: "Indica persone, luoghi, cose, idee o qualita.", example: "La scelta cambia il tono." },
  { key: "pronome", label: "Pronome", definition: "Sostituisce un nome o un gruppo nominale.", example: "Lo rivedo domani." },
  { key: "aggettivo", label: "Aggettivo", definition: "Modifica o qualifica un nome.", example: "Una risposta precisa aiuta." },
  { key: "avverbio", label: "Avverbio", definition: "Modifica verbo, aggettivo, avverbio o frase.", example: "Risponde chiaramente." },
  { key: "verbo", label: "Verbo", definition: "Esprime azione, stato o evento.", example: "Rifinisco la frase." },
  { key: "preposizione", label: "Preposizione", definition: "Collega elementi mostrando una relazione.", example: "Il libro e sul tavolo." },
  { key: "congiunzione", label: "Congiunzione", definition: "Unisce parole, frasi o proposizioni.", example: "Vorrei parlare, ma aspetto." },
  { key: "interiezione", label: "Interiezione", definition: "Esprime una reazione o emozione immediata.", example: "Ah, ora capisco." },
  { key: "articolo", label: "Articolo", definition: "Introduce il nome e ne segnala genere e numero.", example: "La parola e utile." }
];

const defaultSettings = {
  id: "main",
  _v: APP_VERSION,
  theme: "editorial",
  defaultLanguage: "en",
  grammarEnabled: true,
  driveFolderName: DEFAULT_DRIVE_FOLDER,
  driveFolderId: "",
  driveConnected: false,
  streak: 0,
  lastStudyDate: "",
  clientId: getOrCreateClientId(),
  createdAt: nowIso(),
  updatedAt: nowIso(),
  revision: 1
};

const state = {
  db: null,
  activeTab: "today",
  selectedLanguage: "en",
  entries: [],
  usageCards: [],
  reviewEvents: [],
  imports: [],
  settings: { ...defaultSettings },
  reviewCard: null,
  reviewAnswerShown: false,
  toastTimer: null,
  enrichmentQueue: [],
  syncRunning: false,
  syncPending: false,
  driveToken: "",
  driveTokenExpiry: 0,
  googleTokenClient: null
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function nowIso() {
  return new Date().toISOString();
}

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function uid(prefix = "id") {
  if (crypto.randomUUID) return `${prefix}_${crypto.randomUUID()}`;
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function getOrCreateClientId() {
  const key = "ln_client_id";
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const id = uid("client");
  localStorage.setItem(key, id);
  return id;
}

function normalizeTerm(term) {
  return term
    .normalize("NFKC")
    .trim()
    .replace(/^[\s"'“”‘’.,;:!?()[\]{}<>]+|[\s"'“”‘’.,;:!?()[\]{}<>]+$/g, "")
    .replace(/\s+/g, " ")
    .toLocaleLowerCase();
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function stripHtml(value) {
  const div = document.createElement("div");
  div.innerHTML = value;
  return div.textContent || div.innerText || "";
}

function icon(name) {
  const common = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  const icons = {
    flame: `<svg class="flame" viewBox="0 0 24 24" ${common}><path d="M12 22c3.3 0 6-2.4 6-5.8 0-2.1-1-3.7-2.6-5.4-.9-.9-1.6-2.2-1.8-3.8-1.4.9-2.4 2.1-2.9 3.6-.6-.8-.9-1.9-.8-3.1C7.8 9.1 6 12 6 15.9 6 19.5 8.7 22 12 22Z"/><path d="M12.1 18.8c1.3 0 2.3-.9 2.3-2.2 0-1-.5-1.8-1.4-2.6-.4.9-1.1 1.5-2 2-.5.3-.8.8-.8 1.4 0 .8.8 1.4 1.9 1.4Z"/></svg>`,
    plus: `<svg class="icon" viewBox="0 0 24 24" ${common}><path d="M12 5v14M5 12h14"/></svg>`,
    import: `<svg class="icon" viewBox="0 0 24 24" ${common}><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>`,
    book: `<svg class="icon" viewBox="0 0 24 24" ${common}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5z"/></svg>`,
    cards: `<svg class="icon" viewBox="0 0 24 24" ${common}><path d="M7 7h12v12H7z"/><path d="M5 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1"/></svg>`,
    grammar: `<svg class="icon" viewBox="0 0 24 24" ${common}><path d="M4 19V5h16v14"/><path d="M8 9h8M8 13h5M8 17h8"/></svg>`,
    journal: `<svg class="icon" viewBox="0 0 24 24" ${common}><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-3-7 3V4a1 1 0 0 1 1-1Z"/></svg>`,
    stats: `<svg class="icon" viewBox="0 0 24 24" ${common}><path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 16v-5M12 16V8M16 16v-8"/></svg>`,
    sync: `<svg class="icon" viewBox="0 0 24 24" ${common}><path d="M21 12a9 9 0 0 0-15-6.7L4 7"/><path d="M4 3v4h4"/><path d="M3 12a9 9 0 0 0 15 6.7L20 17"/><path d="M20 21v-4h-4"/></svg>`,
    settings: `<svg class="icon" viewBox="0 0 24 24" ${common}><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1A2 2 0 1 1 4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1A2 2 0 1 1 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h.1a1.7 1.7 0 0 0 1.9-.3l.1-.1A2 2 0 1 1 19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>`
  };
  return icons[name] || "";
}

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, APP_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of stores) {
        if (!db.objectStoreNames.contains(store)) {
          const objectStore = db.createObjectStore(store, { keyPath: "id" });
          if (store === "entries") {
            objectStore.createIndex("byNormalized", ["language", "normalized"], { unique: false });
            objectStore.createIndex("byUpdatedAt", "updatedAt", { unique: false });
          }
          if (store === "usageCards") {
            objectStore.createIndex("byEntryId", "entryId", { unique: false });
            objectStore.createIndex("byDueAt", "dueAt", { unique: false });
          }
          if (store === "reviewEvents") objectStore.createIndex("byCardId", "cardId", { unique: false });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function tx(storeName, mode = "readonly") {
  return state.db.transaction(storeName, mode).objectStore(storeName);
}

function getAll(storeName) {
  return new Promise((resolve, reject) => {
    const request = tx(storeName).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

function getOne(storeName, id) {
  return new Promise((resolve, reject) => {
    const request = tx(storeName).get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function putOne(storeName, value) {
  return new Promise((resolve, reject) => {
    const request = tx(storeName, "readwrite").put(value);
    request.onsuccess = () => resolve(value);
    request.onerror = () => reject(request.error);
  });
}

function putMany(storeName, values) {
  return new Promise((resolve, reject) => {
    const transaction = state.db.transaction(storeName, "readwrite");
    const objectStore = transaction.objectStore(storeName);
    values.forEach((value) => objectStore.put(value));
    transaction.oncomplete = () => resolve(values);
    transaction.onerror = () => reject(transaction.error);
  });
}

async function loadState() {
  state.db = await openDb();
  const savedSettings = await getOne("settings", "main");
  state.settings = savedSettings ? { ...defaultSettings, ...savedSettings } : { ...defaultSettings };
  if (!savedSettings) await putOne("settings", state.settings);
  state.selectedLanguage = state.settings.defaultLanguage || "en";
  await refreshCollections();
  restoreDriveToken();
}

async function refreshCollections() {
  const [entries, cards, events, imports] = await Promise.all([
    getAll("entries"),
    getAll("usageCards"),
    getAll("reviewEvents"),
    getAll("imports")
  ]);
  state.entries = entries.filter((item) => !item.deletedAt).sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  state.usageCards = cards.filter((item) => !item.deletedAt);
  state.reviewEvents = events;
  state.imports = imports.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

function touchRecord(record) {
  const next = {
    ...record,
    _v: APP_VERSION,
    updatedAt: nowIso(),
    clientId: state.settings.clientId,
    sourceDevice: navigator.userAgent.slice(0, 120),
    revision: (record.revision || 0) + 1
  };
  if (!next.createdAt) next.createdAt = next.updatedAt;
  return next;
}

async function saveSettings(patch) {
  state.settings = touchRecord({ ...state.settings, ...patch, id: "main" });
  await putOne("settings", state.settings);
  scheduleDriveSync("settings");
  render();
}

function dueCards() {
  const now = Date.now();
  return state.usageCards
    .filter((card) => !card.archived && new Date(card.dueAt || 0).getTime() <= now)
    .sort((a, b) => new Date(a.dueAt || 0) - new Date(b.dueAt || 0));
}

function cardsForEntry(entryId) {
  return state.usageCards.filter((card) => card.entryId === entryId && !card.deletedAt);
}

function entryForCard(card) {
  return state.entries.find((entry) => entry.id === card.entryId);
}

function masteryPercent(language) {
  const cards = state.usageCards.filter((card) => card.language === language && !card.archived);
  if (!cards.length) return 0;
  const score = cards.reduce((sum, card) => sum + Math.min(card.repetitions || 0, 6), 0);
  return Math.round((score / (cards.length * 6)) * 100);
}

function duplicateInfo(term, language) {
  const normalized = normalizeTerm(term);
  const exact = state.entries.find((entry) => entry.language === language && entry.normalized === normalized);
  const near = state.entries.filter((entry) => {
    if (entry.language !== language || entry.normalized === normalized) return false;
    return entry.normalized.includes(normalized) || normalized.includes(entry.normalized);
  });
  return { normalized, exact, near };
}

async function addVocabularyEntry({ term, language, source = "manual", context = "", notes = "", enrich = true }) {
  const clean = term.trim();
  if (!clean) throw new Error("Enter a word or phrase first.");
  const { normalized, exact, near } = duplicateInfo(clean, language);
  if (exact) {
    if (!cardsForEntry(exact.id).length) {
      await createFallbackUsageCard(exact, context);
      if (enrich) enqueueEnrichment(exact);
    }
    showToast(`Duplicate found: "${clean}" already exists.`);
    return { entry: exact, duplicate: true, near };
  }

  const entry = touchRecord({
    id: uid("entry"),
    term: clean,
    normalized,
    language,
    source,
    sourceContext: context.trim(),
    notes: notes.trim(),
    duplicateStatus: near.length ? "near-duplicate-review" : "unique",
    nearDuplicates: near.map((item) => item.id),
    archived: false
  });

  await putOne("entries", entry);
  state.entries.unshift(entry);
  scheduleDriveSync("entry-added");
  await createFallbackUsageCard(entry, context);

  if (enrich) {
    enqueueEnrichment(entry);
  }

  render();
  return { entry, duplicate: false, near };
}

async function createFallbackUsageCard(entry, context = "") {
  const existing = cardsForEntry(entry.id);
  if (existing.length) return existing;
  const card = touchRecord({
    id: uid("card"),
    entryId: entry.id,
    language: entry.language,
    lemma: entry.term,
    surface: entry.term,
    partOfSpeech: "unspecified",
    definition: "Add a definition.",
    usageLabel: "manual",
    examples: context ? [context] : [],
    collocations: [],
    personalPrompts: [`Use "${entry.term}" in a sentence from your life.`],
    sources: [{ name: "User input", url: "", retrievedAt: nowIso(), accessMethod: "manual" }],
    dueAt: nowIso(),
    intervalDays: 0,
    ease: 2.35,
    repetitions: 0,
    lapses: 0,
    masteryState: "new",
    provisional: true,
    archived: false
  });
  await putOne("usageCards", card);
  state.usageCards.push(card);
  return [card];
}

function enqueueEnrichment(entry) {
  if (state.enrichmentQueue.some((item) => item.id === entry.id)) return;
  state.enrichmentQueue.push(entry);
  processEnrichmentQueue();
}

async function processEnrichmentQueue() {
  if (processEnrichmentQueue.running) return;
  processEnrichmentQueue.running = true;
  while (state.enrichmentQueue.length) {
    const entry = state.enrichmentQueue.shift();
    try {
      await enrichEntry(entry);
      showToast(`Enriched "${entry.term}".`);
    } catch (error) {
      console.warn(error);
      await createFallbackUsageCard(entry, entry.sourceContext);
      showToast(`Saved "${entry.term}" for manual enrichment.`);
    }
    await refreshCollections();
    render();
    await new Promise((resolve) => setTimeout(resolve, 550));
  }
  processEnrichmentQueue.running = false;
}

async function enrichEntry(entry) {
  const cacheId = `${entry.language}:${entry.normalized}`;
  const cached = await getOne("enrichmentCache", cacheId);
  if (cached?.cards?.length) {
    await saveUsageCardsFromEnrichment(entry, cached.cards);
    return;
  }

  let cards = [];
  if (entry.language === "en") {
    cards = await fetchFreeDictionary(entry);
  }
  if (!cards.length) {
    cards = await fetchWiktionary(entry);
  }
  if (!cards.length) {
    await createFallbackUsageCard(entry, entry.sourceContext);
    return;
  }

  const enrichment = touchRecord({
    id: cacheId,
    language: entry.language,
    term: entry.term,
    cards,
    createdAt: nowIso()
  });
  await putOne("enrichmentCache", enrichment);
  await saveUsageCardsFromEnrichment(entry, cards);
}

async function fetchFreeDictionary(entry) {
  const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(entry.term)}`;
  const response = await fetch(url);
  if (!response.ok) return [];
  const payload = await response.json();
  const cards = [];
  const seen = new Set();
  for (const result of payload) {
    for (const meaning of result.meanings || []) {
      const partOfSpeech = meaning.partOfSpeech || "unspecified";
      for (const definition of (meaning.definitions || []).slice(0, 2)) {
        const text = definition.definition || "";
        const key = `${partOfSpeech}:${text}`;
        if (!text || seen.has(key)) continue;
        seen.add(key);
        cards.push({
          partOfSpeech,
          definition: text,
          usageLabel: "dictionary",
          examples: [definition.example, entry.sourceContext].filter(Boolean),
          collocations: (definition.synonyms || []).slice(0, 8),
          sources: [{
            name: "Free Dictionary API",
            url,
            retrievedAt: nowIso(),
            language: "en",
            accessMethod: "official-api"
          }]
        });
      }
    }
  }
  return cards.slice(0, 6);
}

async function fetchWiktionary(entry) {
  const host = entry.language === "it" ? "it.wiktionary.org" : "en.wiktionary.org";
  const url = `https://${host}/w/api.php?action=parse&page=${encodeURIComponent(entry.term)}&prop=text&format=json&origin=*`;
  const response = await fetch(url);
  if (!response.ok) return [];
  const payload = await response.json();
  const html = payload?.parse?.text?.["*"];
  if (!html) return [];

  const doc = new DOMParser().parseFromString(html, "text/html");
  const textBlocks = $$("h3, h4, ol", doc.body);
  const cards = [];
  let currentPos = "unspecified";
  const posNames = new Set([
    "noun", "verb", "adjective", "adverb", "pronoun", "preposition", "conjunction", "interjection",
    "sostantivo", "nome", "verbo", "aggettivo", "avverbio", "pronome", "preposizione", "congiunzione", "interiezione", "articolo"
  ]);

  for (const node of textBlocks) {
    if (/^H[34]$/.test(node.tagName)) {
      const label = stripHtml(node.innerHTML).trim().toLocaleLowerCase();
      const matched = Array.from(posNames).find((pos) => label.includes(pos));
      if (matched) currentPos = normalizePartOfSpeech(matched);
      continue;
    }
    if (node.tagName === "OL") {
      for (const li of $$(":scope > li", node).slice(0, 2)) {
        const definition = stripHtml(li.innerHTML)
          .replace(/\s+/g, " ")
          .replace(/\[[^\]]+\]/g, "")
          .trim();
        if (definition && definition.length > 8 && definition.length < 320) {
          cards.push({
            partOfSpeech: currentPos,
            definition,
            usageLabel: "wiktionary",
            examples: entry.sourceContext ? [entry.sourceContext] : [],
            collocations: [],
            sources: [{
              name: `${entry.language.toUpperCase()} Wiktionary`,
              url,
              retrievedAt: nowIso(),
              language: entry.language,
              accessMethod: "official-api"
            }]
          });
        }
      }
    }
    if (cards.length >= 6) break;
  }
  return cards;
}

function normalizePartOfSpeech(pos) {
  const map = {
    sostantivo: "nome",
    noun: "noun",
    verb: "verb",
    adjective: "adjective",
    adverb: "adverb",
    pronoun: "pronoun",
    preposition: "preposition",
    conjunction: "conjunction",
    interjection: "interjection"
  };
  return map[pos] || pos;
}

async function saveUsageCardsFromEnrichment(entry, cards) {
  const existing = cardsForEntry(entry.id);
  const provisional = existing.filter((card) => card.provisional);
  if (existing.length && provisional.length !== existing.length) return;
  if (provisional.length) {
    await putMany("usageCards", provisional.map((card) => touchRecord({ ...card, deletedAt: nowIso() })));
    state.usageCards = state.usageCards.filter((card) => !provisional.some((old) => old.id === card.id));
  }
  const records = cards.map((card, index) => touchRecord({
    id: uid("card"),
    entryId: entry.id,
    language: entry.language,
    lemma: entry.term,
    surface: entry.term,
    partOfSpeech: card.partOfSpeech || "unspecified",
    definition: card.definition,
    usageLabel: card.usageLabel || "default",
    examples: Array.from(new Set(card.examples || [])).filter(Boolean).slice(0, 4),
    collocations: card.collocations || [],
    personalPrompts: [
      `Use "${entry.term}" as a ${card.partOfSpeech || "word"} in a sentence you might actually say.`,
      `Write a sentence with "${entry.term}" about work, reading, fitness, or a recent conversation.`
    ],
    sources: card.sources || [],
    dueAt: new Date(Date.now() + index * 60000).toISOString(),
    intervalDays: 0,
    ease: 2.35,
    repetitions: 0,
    lapses: 0,
    masteryState: "new",
    archived: false
  }));
  await putMany("usageCards", records);
  state.usageCards.push(...records);
  scheduleDriveSync("cards-enriched");
}

function scoreAnswer(answer, card) {
  const text = normalizeTerm(answer);
  const definitionWords = normalizeTerm(card.definition)
    .split(/\s+/)
    .filter((word) => word.length > 3);
  if (!text) return { grade: "again", score: 0, message: "Empty answer." };
  const hits = definitionWords.filter((word) => text.includes(word)).length;
  const ratio = definitionWords.length ? hits / Math.min(definitionWords.length, 8) : 0;
  const posHit = text.includes(card.partOfSpeech.toLocaleLowerCase());
  const score = Math.min(1, ratio + (posHit ? 0.15 : 0));
  if (score >= 0.72) return { grade: "good", score, message: "Close enough for a good recall. Check nuance before grading easy." };
  if (score >= 0.38) return { grade: "hard", score, message: "Partially close. Mark hard unless your example clearly proves the sense." };
  return { grade: "again", score, message: "Too far from the stored definition. Review this usage again." };
}

async function gradeCard(card, grade, answer = "") {
  const updated = { ...card };
  const now = new Date();
  const currentInterval = updated.intervalDays || 0;
  if (grade === "again") {
    updated.lapses = (updated.lapses || 0) + 1;
    updated.repetitions = 0;
    updated.intervalDays = 0.03;
    updated.ease = Math.max(1.35, (updated.ease || 2.35) - 0.2);
    updated.masteryState = "learning";
  } else if (grade === "hard") {
    updated.repetitions = (updated.repetitions || 0) + 1;
    updated.intervalDays = Math.max(1, Math.ceil(currentInterval * 1.4) || 1);
    updated.ease = Math.max(1.5, (updated.ease || 2.35) - 0.05);
    updated.masteryState = "learning";
  } else {
    updated.repetitions = (updated.repetitions || 0) + 1;
    const next = currentInterval <= 0 ? 1 : Math.ceil(currentInterval * (updated.ease || 2.35));
    updated.intervalDays = Math.min(next, updated.repetitions >= 8 ? 180 : 90);
    updated.ease = Math.min(3.0, (updated.ease || 2.35) + 0.03);
    updated.masteryState = updated.repetitions >= 6 ? "low-frequency" : "review";
  }
  updated.dueAt = new Date(now.getTime() + updated.intervalDays * 86400000).toISOString();
  const savedCard = touchRecord(updated);
  await putOne("usageCards", savedCard);
  await putOne("reviewEvents", touchRecord({
    id: uid("review"),
    cardId: card.id,
    entryId: card.entryId,
    grade,
    answer,
    reviewedAt: nowIso()
  }));
  await updateStreak();
  await refreshCollections();
  state.reviewCard = dueCards()[0] || null;
  state.reviewAnswerShown = false;
  scheduleDriveSync("review");
  render();
}

async function updateStreak() {
  const today = todayKey();
  if (state.settings.lastStudyDate === today) return;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const streak = state.settings.lastStudyDate === yesterday ? (state.settings.streak || 0) + 1 : 1;
  state.settings = touchRecord({ ...state.settings, streak, lastStudyDate: today });
  await putOne("settings", state.settings);
}

async function archiveCard(cardId) {
  const card = state.usageCards.find((item) => item.id === cardId);
  if (!card) return;
  await putOne("usageCards", touchRecord({ ...card, archived: true }));
  await refreshCollections();
  scheduleDriveSync("archive-card");
  render();
}

async function parseTextImport(text, language, sourceLabel = "text-import") {
  const lines = text
    .split(/\r?\n|,/)
    .map((line) => line.trim())
    .filter(Boolean);
  const words = [];
  for (const line of lines) {
    const candidate = line.replace(/^[-*•\d.)\s]+/, "").trim();
    if (candidate && candidate.length <= 90) words.push({ term: candidate, context: "" });
  }
  return importWords(words, language, sourceLabel);
}

async function importWords(words, language, sourceLabel) {
  const importRecord = touchRecord({
    id: uid("import"),
    type: sourceLabel,
    language,
    total: words.length,
    added: 0,
    duplicates: 0,
    nearDuplicates: 0,
    createdAt: nowIso(),
    status: "running"
  });
  await putOne("imports", importRecord);

  for (const item of words) {
    const result = await addVocabularyEntry({
      term: item.term,
      language,
      source: sourceLabel,
      context: item.context || "",
      notes: item.book ? `Kobo: ${item.book}` : "",
      enrich: true
    });
    if (result.duplicate) importRecord.duplicates += 1;
    else importRecord.added += 1;
    if (result.near?.length) importRecord.nearDuplicates += 1;
  }
  importRecord.status = "complete";
  await putOne("imports", touchRecord(importRecord));
  await refreshCollections();
  render();
  return importRecord;
}

async function parseKoboSqlite(file, language) {
  const SQL = await loadSqlJs();
  const buffer = await file.arrayBuffer();
  const db = new SQL.Database(new Uint8Array(buffer));
  const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table'");
  const tableNames = tables[0]?.values?.map((row) => row[0]) || [];
  const preferred = tableNames.filter((name) => /bookmark|annotation|highlight|word|lookup/i.test(name));
  const scanTables = preferred.length ? preferred : tableNames;
  const words = [];

  for (const table of scanTables) {
    let rows;
    try {
      rows = db.exec(`SELECT * FROM "${table}" LIMIT 5000`);
    } catch {
      continue;
    }
    const result = rows[0];
    if (!result) continue;
    const columns = result.columns;
    const textIndexes = columns
      .map((column, index) => ({ column, index }))
      .filter(({ column }) => /word|text|selected|highlight|annotation|note|content/i.test(column));
    const bookIndex = columns.findIndex((column) => /volume|book|title/i.test(column));
    for (const row of result.values) {
      for (const { column, index } of textIndexes) {
        const value = String(row[index] || "").trim();
        if (!value) continue;
        const book = bookIndex >= 0 ? String(row[bookIndex] || "") : "";
        const extracted = extractCandidatesFromKoboText(value);
        extracted.forEach((term) => words.push({
          term,
          context: value.length > 90 ? value : "",
          book,
          column,
          table
        }));
      }
    }
  }
  db.close();
  const unique = [];
  const seen = new Set();
  for (const item of words) {
    const key = `${language}:${normalizeTerm(item.term)}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(item);
    }
  }
  if (!unique.length) throw new Error("No vocabulary candidates found in this Kobo database.");
  return importWords(unique, language, "kobo-sqlite");
}

function extractCandidatesFromKoboText(text) {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= 64 && trimmed.split(/\s+/).length <= 5) return [trimmed];
  return Array.from(new Set(
    trimmed
      .split(/[^\p{L}'’-]+/u)
      .map((word) => word.trim())
      .filter((word) => word.length >= 5 && word.length <= 32)
  )).slice(0, 16);
}

async function loadSqlJs() {
  if (window.initSqlJs) {
    return window.initSqlJs({ locateFile: (file) => `./vendor/${file}` });
  }
  try {
    await loadScript("./vendor/sql-wasm.js");
    return window.initSqlJs({ locateFile: (file) => `./vendor/${file}` });
  } catch (localError) {
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/sql-wasm.js");
    return window.initSqlJs({
      locateFile: (file) => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/${file}`
    });
  }
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Could not load ${src}`));
    document.head.appendChild(script);
  });
}

function restoreDriveToken() {
  try {
    const saved = JSON.parse(localStorage.getItem(DRIVE_TOKEN_KEY) || "null");
    if (saved?.token && saved.expiry > Date.now() + 60000) {
      state.driveToken = saved.token;
      state.driveTokenExpiry = saved.expiry;
      scheduleDriveRefresh();
      scheduleDriveSync("restore");
    }
  } catch {
    localStorage.removeItem(DRIVE_TOKEN_KEY);
  }
}

function getDriveClientId() {
  return localStorage.getItem(CLIENT_ID_KEY) || "";
}

function saveDriveClientId(value) {
  localStorage.setItem(CLIENT_ID_KEY, value.trim());
}

function initGoogleTokenClient() {
  const clientId = getDriveClientId();
  if (!clientId) throw new Error("Add a Google OAuth Client ID first.");
  if (!window.google?.accounts?.oauth2) throw new Error("Google Identity Services has not loaded yet.");
  state.googleTokenClient = google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: "https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.metadata.readonly",
    callback: (response) => {
      if (response.error) {
        showToast("Drive connection failed.");
        return;
      }
      const expiry = Date.now() + Number(response.expires_in || 3600) * 1000;
      state.driveToken = response.access_token;
      state.driveTokenExpiry = expiry;
      localStorage.setItem(DRIVE_TOKEN_KEY, JSON.stringify({ token: state.driveToken, expiry }));
      saveSettings({ driveConnected: true });
      scheduleDriveRefresh();
      scheduleDriveSync("connect");
      showToast("Drive connected.");
    }
  });
}

function connectDrive(prompt = "consent") {
  try {
    initGoogleTokenClient();
    state.googleTokenClient.requestAccessToken({ prompt });
  } catch (error) {
    showToast(error.message);
  }
}

function scheduleDriveRefresh() {
  clearTimeout(scheduleDriveRefresh.timer);
  if (!state.driveTokenExpiry) return;
  const delay = Math.max(10000, state.driveTokenExpiry - Date.now() - 300000);
  scheduleDriveRefresh.timer = setTimeout(() => connectDrive(""), delay);
}

function scheduleDriveSync(reason) {
  clearTimeout(scheduleDriveSync.timer);
  scheduleDriveSync.timer = setTimeout(() => syncDrive(reason), 1200);
}

async function driveFetch(url, options = {}) {
  if (!state.driveToken) throw new Error("Drive is not connected.");
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${state.driveToken}`,
      ...(options.headers || {})
    }
  });
  if (response.status === 401) {
    connectDrive("");
    throw new Error("Drive token expired.");
  }
  return response;
}

async function ensureDriveFolder() {
  if (state.settings.driveFolderId) return state.settings.driveFolderId;
  const q = [
    "mimeType='application/vnd.google-apps.folder'",
    `name='${state.settings.driveFolderName || DEFAULT_DRIVE_FOLDER}'`,
    "trashed=false"
  ].join(" and ");
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`;
  const response = await driveFetch(url);
  const data = await response.json();
  const folder = data.files?.[0];
  if (!folder) throw new Error(`Could not find My Drive folder "${state.settings.driveFolderName}". Paste the folder ID in Settings.`);
  await saveSettings({ driveFolderId: folder.id });
  return folder.id;
}

async function ensureDriveSubfolder(parentId, name) {
  const q = [
    "mimeType='application/vnd.google-apps.folder'",
    `name='${name}'`,
    `'${parentId}' in parents`,
    "trashed=false"
  ].join(" and ");
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`;
  const existing = await driveFetch(url).then((r) => r.json());
  if (existing.files?.[0]) return existing.files[0].id;
  const response = await driveFetch("https://www.googleapis.com/drive/v3/files?fields=id,name", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: [parentId]
    })
  });
  const folder = await response.json();
  return folder.id;
}

async function uploadJsonToDrive(parentId, name, payload) {
  const q = [`name='${name}'`, `'${parentId}' in parents`, "trashed=false"].join(" and ");
  const list = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`).then((r) => r.json());
  const fileId = list.files?.[0]?.id;
  const metadata = { name, mimeType: "application/json", parents: [parentId] };
  const boundary = "ln_boundary_" + Date.now();
  const body = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(metadata),
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    JSON.stringify(payload, null, 2),
    `--${boundary}--`
  ].join("\r\n");
  const endpoint = fileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`
    : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
  await driveFetch(endpoint, {
    method: fileId ? "PATCH" : "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body
  });
}

async function syncDrive(reason = "manual") {
  if (!state.driveToken || !navigator.onLine || state.syncRunning) {
    if (state.syncRunning) state.syncPending = true;
    return;
  }
  state.syncRunning = true;
  try {
    const rootId = await ensureDriveFolder();
    const vocabRoot = await ensureDriveSubfolder(rootId, "vocab");
    const [itemsId, logsId, grammarId, settingsId, importsId, tombstonesId] = await Promise.all([
      ensureDriveSubfolder(vocabRoot, "items"),
      ensureDriveSubfolder(vocabRoot, "review-logs"),
      ensureDriveSubfolder(vocabRoot, "grammar"),
      ensureDriveSubfolder(vocabRoot, "settings"),
      ensureDriveSubfolder(vocabRoot, "imports"),
      ensureDriveSubfolder(vocabRoot, "tombstones")
    ]);
    const entriesPayload = {
      kind: "language-notebook-vocab-items",
      reason,
      syncedAt: nowIso(),
      entries: state.entries,
      usageCards: state.usageCards
    };
    await Promise.all([
      uploadJsonToDrive(itemsId, "vocabulary-items.json", entriesPayload),
      uploadJsonToDrive(logsId, `review-log-${todayKey().slice(0, 7)}.json`, { kind: "language-notebook-review-log", events: state.reviewEvents }),
      uploadJsonToDrive(settingsId, "settings.json", { kind: "language-notebook-settings", settings: state.settings }),
      uploadJsonToDrive(importsId, "imports.json", { kind: "language-notebook-imports", imports: state.imports }),
      uploadJsonToDrive(grammarId, "grammar-progress.json", { kind: "language-notebook-grammar", progress: await getAll("grammarProgress") }),
      uploadJsonToDrive(tombstonesId, "tombstones.json", { kind: "language-notebook-tombstones", tombstones: await getAll("tombstones") })
    ]);
    await saveSettings({ driveConnected: true, lastDriveSync: nowIso() });
    showToast("Drive synced.");
  } catch (error) {
    console.warn(error);
    showToast(error.message || "Drive sync failed.");
  } finally {
    state.syncRunning = false;
    if (state.syncPending) {
      state.syncPending = false;
      setTimeout(() => syncDrive("pending"), 1500);
    }
  }
}

function exportBackup() {
  const payload = {
    kind: "language-notebook-backup",
    version: APP_VERSION,
    exportedAt: nowIso(),
    settings: state.settings,
    entries: state.entries,
    usageCards: state.usageCards,
    reviewEvents: state.reviewEvents,
    imports: state.imports
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `language-notebook-backup-${todayKey()}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function importBackup(file) {
  const payload = JSON.parse(await file.text());
  if (payload.kind !== "language-notebook-backup") throw new Error("Not a Language Notebook backup.");
  await putMany("entries", payload.entries || []);
  await putMany("usageCards", payload.usageCards || []);
  await putMany("reviewEvents", payload.reviewEvents || []);
  await putMany("imports", payload.imports || []);
  if (payload.settings) await putOne("settings", touchRecord({ ...state.settings, ...payload.settings, id: "main" }));
  await refreshCollections();
  render();
  showToast("Backup imported.");
}

function render() {
  const app = $("#app");
  app.innerHTML = `
    <div class="app">
      <section class="mobile-frame">
        <div class="phone-content">
          ${renderTopbar()}
          ${renderActiveTab()}
        </div>
        ${renderTabbar()}
      </section>
      ${renderDesktopPanel()}
    </div>
    <div id="toast" class="toast"></div>
  `;
  bindEvents();
}

function renderTopbar() {
  const due = dueCards().length;
  const dotClass = state.driveToken ? "" : "pending";
  return `
    <header class="topbar">
      <div class="brand">
        <h1>${tabTitle()}</h1>
        <p>${due} usage${due === 1 ? "" : "s"} due</p>
      </div>
      <div class="status-cluster inline-row">
        <span class="tiny-status inline-row" title="Current streak">${icon("flame")}<strong>${state.settings.streak || 0}</strong></span>
        <span class="tiny-status inline-row" title="Google Drive status"><span class="dot ${dotClass}"></span><span>${state.driveToken ? "Drive synced" : "Drive pending"}</span></span>
      </div>
    </header>
  `;
}

function tabTitle() {
  return {
    today: "Words today",
    decks: "Decks",
    grammar: "Grammar",
    journal: "Journal",
    stats: "Stats"
  }[state.activeTab] || "Words today";
}

function renderActiveTab() {
  if (state.activeTab === "decks") return renderDecks();
  if (state.activeTab === "grammar") return renderGrammar();
  if (state.activeTab === "journal") return renderJournal();
  if (state.activeTab === "stats") return renderStats();
  return renderToday();
}

function renderToday() {
  const due = dueCards().length;
  const nextCard = dueCards()[0];
  return `
    <section class="panel today-card">
      <div class="inline-row" style="justify-content: space-between; gap: 16px;">
        <div>
          <p class="label">Due review</p>
          <p class="big-number">${due}</p>
        </div>
        <button class="primary-btn" data-action="start-review">${due ? "Start" : "Preview"}</button>
      </div>
      <p class="small-print">${nextCard ? `Next: ${escapeHtml(entryForCard(nextCard)?.term || "")} as ${escapeHtml(nextCard.partOfSpeech)}.` : "No due cards. Add words or review grammar."}</p>
    </section>

    <div class="quick-row">
      <button class="secondary-btn" data-action="focus-add">${icon("plus")} Quick Add</button>
      <button class="ghost-btn" data-action="focus-import">${icon("import")} Import</button>
    </div>

    <ul class="task-list">
      ${taskRow("sage", "Due review", "Recall definitions and distinguish each usage.", "start-review")}
      ${taskRow("blue", "Write with 3 words", "Use target words in sentences you would actually say.", "journal")}
      ${state.settings.grammarEnabled ? taskRow("amber", "Grammar focus", "Parts of speech, agreement, tense, and sentence repair.", "grammar") : ""}
      ${taskRow("coral", "Speak after session", "When you finish, say today’s target words aloud.", "journal")}
    </ul>

    <section class="section">
      <div class="section-head">
        <h2>Mastery</h2>
        <span class="pill sage">${state.usageCards.length} usage cards</span>
      </div>
      <div class="panel mastery">
        ${progressRow("EN", masteryPercent("en"), "sage")}
        ${progressRow("IT", masteryPercent("it"), "blue")}
      </div>
    </section>
  `;
}

function taskRow(color, title, text, action) {
  return `
    <li class="task-row" data-action="${action}">
      <span class="marker ${color}"></span>
      <div>
        <h3>${title}</h3>
        <p>${text}</p>
      </div>
      <span class="chevron">›</span>
    </li>
  `;
}

function progressRow(label, value, color) {
  return `
    <div class="progress-row">
      <strong>${label}</strong>
      <span class="progress-track"><span class="progress-bar ${color}" style="--value:${value}%"></span></span>
      <span>${value}%</span>
    </div>
  `;
}

function renderDecks() {
  const entries = state.entries.slice(0, 80);
  return `
    <section class="section-head">
      <h2>Vocabulary</h2>
      <span class="pill">${state.entries.length} entries</span>
    </section>
    <div class="panel">
      ${entries.length ? `<div class="entry-list">${entries.map(renderEntry).join("")}</div>` : `<div class="empty">No words yet. Add one from the panel.</div>`}
    </div>
  `;
}

function renderEntry(entry) {
  const cards = cardsForEntry(entry.id);
  return `
    <article class="entry-card">
      <div class="entry-line">
        <div>
          <h3 class="entry-title">${escapeHtml(entry.term)}</h3>
          <span class="small-print">${entry.language.toUpperCase()} · ${escapeHtml(entry.source || "manual")}</span>
        </div>
        <span class="pill ${entry.duplicateStatus === "near-duplicate-review" ? "amber" : "sage"}">${cards.length} use${cards.length === 1 ? "" : "s"}</span>
      </div>
      <div class="usage-list">
        ${cards.map(renderUsageCard).join("") || `<p class="small-print">No usage card yet.</p>`}
      </div>
    </article>
  `;
}

function renderUsageCard(card) {
  return `
    <div class="usage-card">
      <div class="usage-meta">
        <span class="pill">${escapeHtml(card.partOfSpeech)}</span>
        <span class="pill sage">${escapeHtml(card.masteryState || "new")}</span>
        <span class="small-print">Due ${new Date(card.dueAt).toLocaleDateString()}</span>
      </div>
      <p>${escapeHtml(card.definition)}</p>
      ${card.examples?.[0] ? `<p><em>${escapeHtml(card.examples[0])}</em></p>` : ""}
      <button class="ghost-btn" data-action="archive-card" data-card-id="${card.id}">Archive</button>
    </div>
  `;
}

function renderGrammar() {
  const lessons = [...POS_EN.map((x) => ({ ...x, lang: "EN" })), ...POS_IT.map((x) => ({ ...x, lang: "IT" }))];
  return `
    <section class="settings-row">
      <div>
        <h2>Grammar focus</h2>
        <p class="small-print">Targeted drills for parts of speech and sentence structure.</p>
      </div>
      <label class="switch" title="Toggle grammar practice">
        <input type="checkbox" data-action="toggle-grammar" ${state.settings.grammarEnabled ? "checked" : ""}>
        <span class="slider"></span>
      </label>
    </section>
    ${state.settings.grammarEnabled ? `
      <div class="panel entry-list">
        ${lessons.map((lesson) => `
          <article class="usage-card">
            <div class="usage-meta"><span class="pill">${lesson.lang}</span><span class="pill sage">${escapeHtml(lesson.label)}</span></div>
            <p><strong>${escapeHtml(lesson.definition)}</strong></p>
            <p><em>${escapeHtml(lesson.example)}</em></p>
          </article>
        `).join("")}
      </div>
    ` : `<div class="empty">Grammar practice is off. You can turn it back on here.</div>`}
  `;
}

function renderJournal() {
  const targets = dueCards().slice(0, 3);
  return `
    <section class="panel">
      <p class="label">Output</p>
      <h2>Write with 3 words</h2>
      <p class="small-print">Use these in sentences that match your real conversations. After writing, speak them aloud outside the app.</p>
      <div class="usage-list">
        ${targets.map((card) => `<span class="pill">${escapeHtml(entryForCard(card)?.term || "")} · ${escapeHtml(card.partOfSpeech)}</span>`).join("") || `<span class="pill">Add words first</span>`}
      </div>
      <textarea class="answer-box" id="journalText" placeholder="Write a short paragraph using today's target words."></textarea>
      <button class="primary-btn" data-action="save-journal">Save output</button>
    </section>
  `;
}

function renderStats() {
  const lowFreq = state.usageCards.filter((card) => card.masteryState === "low-frequency").length;
  const reviews = state.reviewEvents.length;
  const imported = state.imports.reduce((sum, item) => sum + (item.added || 0), 0);
  return `
    <div class="panel mastery">
      ${statLine("Entries", state.entries.length)}
      ${statLine("Usage cards", state.usageCards.length)}
      ${statLine("Low-frequency cards", lowFreq)}
      ${statLine("Reviews", reviews)}
      ${statLine("Imported", imported)}
      ${progressRow("EN", masteryPercent("en"), "sage")}
      ${progressRow("IT", masteryPercent("it"), "blue")}
    </div>
  `;
}

function statLine(label, value) {
  return `<div class="entry-line"><span>${label}</span><strong>${value}</strong></div>`;
}

function renderReviewPanel() {
  const card = state.reviewCard || dueCards()[0] || state.usageCards[0];
  if (!card) {
    return `<div class="panel"><h2>Review</h2><p class="small-print">Add a word to create your first usage card.</p></div>`;
  }
  const entry = entryForCard(card);
  const scored = scoreAnswer($("#reviewAnswer")?.value || "", card);
  return `
    <div class="panel review-card">
      <p class="label">Definition recall</p>
      <h2 class="review-term">${escapeHtml(entry?.term || card.surface)}</h2>
      <p class="review-prompt">Recall the meaning for the <strong>${escapeHtml(card.partOfSpeech)}</strong> use. Then write a sentence using that exact use.</p>
      <textarea id="reviewAnswer" class="answer-box" placeholder="Definition + sentence"></textarea>
      <button class="secondary-btn" data-action="show-answer">Show answer</button>
      <div class="review-feedback ${state.reviewAnswerShown ? "show" : ""}">
        <p><strong>${escapeHtml(card.partOfSpeech)}:</strong> ${escapeHtml(card.definition)}</p>
        ${card.examples?.length ? `<p><em>${escapeHtml(card.examples[0])}</em></p>` : ""}
        <p class="small-print">${escapeHtml(scored.message)} Similarity estimate: ${Math.round(scored.score * 100)}%.</p>
      </div>
      <div class="review-actions">
        <button class="danger-btn" data-action="grade" data-grade="again" data-card-id="${card.id}">Again</button>
        <button class="ghost-btn" data-action="grade" data-grade="hard" data-card-id="${card.id}">Hard</button>
        <button class="primary-btn" data-action="grade" data-grade="good" data-card-id="${card.id}">Good</button>
      </div>
    </div>
  `;
}

function renderDesktopPanel() {
  return `
    <aside class="desktop-panel">
      ${renderQuickAddPanel()}
      ${renderReviewPanel()}
      ${renderImportPanel()}
      ${renderDrivePanel()}
      ${renderBackupPanel()}
    </aside>
  `;
}

function renderQuickAddPanel() {
  return `
    <section class="panel" id="quickAddPanel">
      <div class="section-head">
        <h2>Quick Add</h2>
        <div class="segmented" style="width: 108px;">
          <button data-action="set-language" data-lang="en" class="${state.selectedLanguage === "en" ? "active" : ""}">EN</button>
          <button data-action="set-language" data-lang="it" class="${state.selectedLanguage === "it" ? "active" : ""}">IT</button>
        </div>
      </div>
      <div class="field">
        <label for="termInput">Word or phrase</label>
        <input id="termInput" autocomplete="off" placeholder="e.g. clear, fermo" />
      </div>
      <div class="field">
        <label for="contextInput">Source sentence</label>
        <textarea id="contextInput" placeholder="Optional sentence from your book or conversation."></textarea>
      </div>
      <button class="primary-btn" data-action="add-word">Add and enrich</button>
    </section>
  `;
}

function renderImportPanel() {
  return `
    <section class="panel import-box" id="importPanel">
      <h2>Import</h2>
      <p class="small-print">Upload text/CSV lists or KoboReader.sqlite. SQLite import uses SQL.js locally when vendored, otherwise a CDN fallback.</p>
      <div class="field">
        <label for="importFile">File</label>
        <input id="importFile" type="file" accept=".txt,.csv,.sqlite,.db,.json" />
      </div>
      <div class="field">
        <label for="pasteImport">Paste list</label>
        <textarea id="pasteImport" placeholder="One word per line, or comma-separated."></textarea>
      </div>
      <div class="import-actions">
        <button class="secondary-btn" data-action="import-paste">Import pasted</button>
        <button class="ghost-btn" data-action="import-file">Import file</button>
      </div>
      ${state.imports[0] ? `<p class="small-print">Last import: ${state.imports[0].added || 0} added, ${state.imports[0].duplicates || 0} duplicates.</p>` : ""}
    </section>
  `;
}

function renderDrivePanel() {
  return `
    <section class="panel">
      <div class="drive-status">
        <h2>Drive</h2>
        <span class="tiny-status inline-row"><span class="dot ${state.driveToken ? "" : "pending"}"></span>${state.driveToken ? "Connected" : "Not connected"}</span>
      </div>
      <p class="small-print">Sync target: My Drive / ${escapeHtml(state.settings.driveFolderName || DEFAULT_DRIVE_FOLDER)}</p>
      <div class="field">
        <label for="googleClientId">OAuth Client ID</label>
        <input id="googleClientId" value="${escapeHtml(getDriveClientId())}" placeholder="Google OAuth web client ID" />
      </div>
      <div class="field">
        <label for="driveFolderId">Language learning folder ID</label>
        <input id="driveFolderId" value="${escapeHtml(state.settings.driveFolderId || "")}" placeholder="Optional: paste folder ID" />
      </div>
      <div class="import-actions">
        <button class="secondary-btn" data-action="save-drive-settings">Save Drive settings</button>
        <button class="ghost-btn" data-action="connect-drive">${icon("sync")} Connect</button>
        <button class="ghost-btn" data-action="sync-drive">Sync now</button>
      </div>
      <p class="small-print">The app will search for the visible folder named "Language learning" if no folder ID is provided.</p>
    </section>
  `;
}

function renderBackupPanel() {
  return `
    <section class="panel">
      <h2>Backup</h2>
      <div class="import-actions">
        <button class="ghost-btn" data-action="export-backup">Export JSON</button>
        <label class="ghost-btn" style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
          Import JSON
          <input id="backupFile" type="file" accept=".json" class="hidden" />
        </label>
      </div>
    </section>
  `;
}

function renderTabbar() {
  const tabs = [
    ["today", "Today", "book"],
    ["decks", "Decks", "cards"],
    ["grammar", "Grammar", "grammar"],
    ["journal", "Journal", "journal"],
    ["stats", "Stats", "stats"]
  ];
  return `
    <nav class="tabbar">
      ${tabs.map(([id, label, iconName]) => `
        <button class="tab-btn ${state.activeTab === id ? "active" : ""}" data-tab="${id}">
          ${icon(iconName)}
          <span>${label}</span>
        </button>
      `).join("")}
    </nav>
  `;
}

function bindEvents() {
  $$("[data-tab]").forEach((button) => {
    button.addEventListener("click", () => {
      state.activeTab = button.dataset.tab;
      render();
    });
  });

  $$("[data-action]").forEach((el) => {
    el.addEventListener("click", handleAction);
    if (el.matches('input[type="checkbox"]')) el.addEventListener("change", handleAction);
  });

  $("#backupFile")?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await importBackup(file);
    } catch (error) {
      showToast(error.message);
    }
  });
}

async function handleAction(event) {
  const target = event.currentTarget;
  const action = target.dataset.action;
  try {
    if (action === "set-language") {
      state.selectedLanguage = target.dataset.lang;
      await saveSettings({ defaultLanguage: state.selectedLanguage });
    }
    if (action === "focus-add") $("#termInput")?.focus();
    if (action === "focus-import") $("#importPanel")?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (action === "journal") {
      state.activeTab = "journal";
      render();
    }
    if (action === "grammar") {
      state.activeTab = "grammar";
      render();
    }
    if (action === "start-review") {
      state.reviewCard = dueCards()[0] || state.usageCards[0] || null;
      $(".review-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (action === "add-word") {
      const term = $("#termInput").value;
      const context = $("#contextInput").value;
      await addVocabularyEntry({ term, language: state.selectedLanguage, context, source: "quick-add", enrich: true });
      $("#termInput").value = "";
      $("#contextInput").value = "";
      showToast("Word saved.");
    }
    if (action === "show-answer") {
      state.reviewAnswerShown = true;
      render();
    }
    if (action === "grade") {
      const card = state.usageCards.find((item) => item.id === target.dataset.cardId);
      if (card) await gradeCard(card, target.dataset.grade, $("#reviewAnswer")?.value || "");
    }
    if (action === "archive-card") await archiveCard(target.dataset.cardId);
    if (action === "toggle-grammar") await saveSettings({ grammarEnabled: target.checked });
    if (action === "save-journal") {
      const text = $("#journalText")?.value || "";
      if (!text.trim()) throw new Error("Write something first.");
      await putOne("reviewEvents", touchRecord({ id: uid("journal"), type: "journal", text, reviewedAt: nowIso() }));
      $("#journalText").value = "";
      await updateStreak();
      await refreshCollections();
      scheduleDriveSync("journal");
      showToast("Output saved. Speak the target words aloud now.");
      render();
    }
    if (action === "import-paste") {
      const text = $("#pasteImport")?.value || "";
      if (!text.trim()) throw new Error("Paste words first.");
      await parseTextImport(text, state.selectedLanguage, "paste-import");
      $("#pasteImport").value = "";
      showToast("Import complete.");
    }
    if (action === "import-file") await handleFileImport();
    if (action === "save-drive-settings") {
      saveDriveClientId($("#googleClientId")?.value || "");
      await saveSettings({ driveFolderId: $("#driveFolderId")?.value.trim() || "", driveFolderName: DEFAULT_DRIVE_FOLDER });
      showToast("Drive settings saved.");
    }
    if (action === "connect-drive") connectDrive("consent");
    if (action === "sync-drive") await syncDrive("manual");
    if (action === "export-backup") exportBackup();
  } catch (error) {
    console.error(error);
    showToast(error.message || "Action failed.");
  }
}

async function handleFileImport() {
  const file = $("#importFile")?.files?.[0];
  if (!file) throw new Error("Choose a file first.");
  const name = file.name.toLocaleLowerCase();
  if (name.endsWith(".json")) {
    await importBackup(file);
  } else if (name.endsWith(".sqlite") || name.endsWith(".db")) {
    showToast("Reading Kobo database...");
    await parseKoboSqlite(file, state.selectedLanguage);
  } else {
    await parseTextImport(await file.text(), state.selectedLanguage, "file-import");
  }
  $("#importFile").value = "";
}

function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function setupAutoSyncTriggers() {
  window.addEventListener("online", () => scheduleDriveSync("online"));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") scheduleDriveSync("visible");
  });
  window.addEventListener("focus", () => scheduleDriveSync("focus"));
  setInterval(() => scheduleDriveSync("interval"), 3 * 60 * 1000);
}

async function init() {
  try {
    await loadState();
    render();
    setupAutoSyncTriggers();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(console.warn);
    }
  } catch (error) {
    console.error(error);
    $("#app").innerHTML = `<main class="boot"><p>Could not start the app: ${escapeHtml(error.message)}</p></main>`;
  }
}

init();
