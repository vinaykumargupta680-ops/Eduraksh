/**
 * Explainable Identity Matching Utilities (Phase 3.0)
 *
 * Pure deterministic, zero-PII-leakage helpers for:
 * - Honorific stripping & Unicode NFKD normalization
 * - Indic-aware phonetic normalization (transliteration tolerance: ph/f, v/w, aa/a, ee/i, oo/u, k/c/q)
 * - Middle & first-initial matching ("R K Sharma" <-> "Rohan Kumar Sharma")
 * - DOB comparison including day/month transposition and single-digit typo classification
 * - Empirical cohort name-frequency computation to guard against common-name false positives
 */

function validateYmd(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return "";
  }
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return "";
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return "";
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function normalizeDob(raw = "") {
  const s = String(raw || "").trim();
  if (!s) return "";
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    return validateYmd(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    return validateYmd(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return validateYmd(
      parsed.getUTCFullYear(),
      parsed.getUTCMonth() + 1,
      parsed.getUTCDate()
    );
  }
  return "";
}

export function normalizeStudentName(name = "") {
  return String(name || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(mr|mrs|ms|miss|dr|prof|shri|smt|kumari)\b\.?/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalizes Indic / Romanized spelling variations deterministically:
 * e.g. "Karan" ~ "Caran", "Vikram" ~ "Wikram", "Rohan" ~ "Rohaan", "Phalguni" ~ "Falguni".
 */
export function toPhoneticToken(token = "") {
  let s = String(token || "")
    .toLowerCase()
    .replace(/[^a-z]/g, "");
  if (!s) return "";
  if (s.length <= 1) return s;

  s = s
    .replace(/^kn/, "n")
    .replace(/^wr/, "r")
    .replace(/^ps/, "s")
    .replace(/ph/g, "f")
    .replace(/w/g, "v")
    .replace(/q/g, "k")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/c(?!h)/g, "k")
    .replace(/x/g, "ks")
    .replace(/z/g, "j")
    .replace(/sh/g, "s")
    .replace(/aa+/g, "a")
    .replace(/ee+|ea/g, "i")
    .replace(/oo+|ou/g, "u")
    .replace(/([bcdfgjklmnpqrstv])h/g, "$1")
    .replace(/(.)\1+/g, "$1");

  return s;
}

export function normalizePhoneticName(name = "") {
  const tokens = normalizeStudentName(name).split(" ").filter(Boolean);
  return tokens.map(toPhoneticToken).filter(Boolean).join(" ");
}

export function jaroWinklerSimilarity(aRaw = "", bRaw = "") {
  const a = String(aRaw || "");
  const b = String(bRaw || "");
  if (!a || !b) return 0;
  if (a === b) return 1;

  const maxDist = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const matchA = new Array(a.length).fill(false);
  const matchB = new Array(b.length).fill(false);

  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    const start = Math.max(0, i - maxDist);
    const end = Math.min(i + maxDist + 1, b.length);
    for (let j = start; j < end; j++) {
      if (matchB[j] || a[i] !== b[j]) continue;
      matchA[i] = true;
      matchB[j] = true;
      matches++;
      break;
    }
  }
  if (matches === 0) return 0;

  let k = 0;
  let transpositions = 0;
  for (let i = 0; i < a.length; i++) {
    if (!matchA[i]) continue;
    while (!matchB[k]) k++;
    if (a[i] !== b[k]) transpositions++;
    k++;
  }

  const m = matches;
  const jaro = (m / a.length + m / b.length + (m - transpositions / 2) / m) / 3;

  let prefix = 0;
  for (let i = 0; i < Math.min(4, a.length, b.length); i++) {
    if (a[i] === b[i]) prefix++;
    else break;
  }
  return Number((jaro + prefix * 0.1 * (1 - jaro)).toFixed(4));
}

export function tokenOverlapSimilarity(aRaw = "", bRaw = "") {
  const tA = new Set(aRaw.split(" ").filter((t) => t.length > 1));
  const tB = new Set(bRaw.split(" ").filter((t) => t.length > 1));
  if (tA.size === 0 || tB.size === 0) return 0;
  let shared = 0;
  for (const tok of tA) {
    if (tB.has(tok)) shared++;
  }
  return shared / Math.max(tA.size, tB.size);
}

/**
 * Handles abbreviated middle or given initials, e.g.:
 * "R K Sharma" <-> "Rohan Kumar Sharma" or "Ananya K Verma" <-> "Ananya Verma".
 */
export function computeInitialExpansionMatch(tokensA = [], tokensB = []) {
  if (tokensA.length < 2 || tokensB.length < 2) {
    return { initialAligned: false, score: 0 };
  }
  const hasInitialToken =
    tokensA.some((t) => t.length === 1) || tokensB.some((t) => t.length === 1);
  if (!hasInitialToken) {
    return { initialAligned: false, score: 0 };
  }

  const lastA = toPhoneticToken(tokensA[tokensA.length - 1]);
  const lastB = toPhoneticToken(tokensB[tokensB.length - 1]);
  if (!lastA || !lastB || jaroWinklerSimilarity(lastA, lastB) < 0.88) {
    return { initialAligned: false, score: 0 };
  }

  const longer = tokensA.length >= tokensB.length ? tokensA : tokensB;
  const shorter = tokensA.length >= tokensB.length ? tokensB : tokensA;

  // Require alignment of the first (given) token: either full/phonetic match or valid initial expansion
  const firstLong = longer[0];
  const firstShort = shorter[0];
  const firstExact =
    firstLong === firstShort || toPhoneticToken(firstLong) === toPhoneticToken(firstShort);
  const firstInitial =
    (firstShort.length === 1 && firstLong.length > 1 && firstLong.startsWith(firstShort)) ||
    (firstLong.length === 1 && firstShort.length > 1 && firstShort.startsWith(firstLong));
  if (!firstExact && !firstInitial) {
    return { initialAligned: false, score: 0 };
  }

  let matched = 0;
  let longIdx = 0;
  let hadAbbreviationMatch = firstInitial;

  for (const sTok of shorter) {
    let matchedIdx = -1;
    for (let scanIdx = longIdx; scanIdx < longer.length; scanIdx++) {
      const lTok = longer[scanIdx];
      if (sTok === lTok || toPhoneticToken(sTok) === toPhoneticToken(lTok)) {
        matchedIdx = scanIdx;
        break;
      }
      if (
        (sTok.length === 1 && lTok.length > 1 && lTok.startsWith(sTok)) ||
        (lTok.length === 1 && sTok.length > 1 && sTok.startsWith(lTok))
      ) {
        matchedIdx = scanIdx;
        hadAbbreviationMatch = true;
        break;
      }
    }
    if (matchedIdx !== -1) {
      matched++;
      longIdx = matchedIdx + 1;
    }
  }

  if (!hadAbbreviationMatch || matched < 2) {
    return { initialAligned: false, score: 0 };
  }
  const ratio = matched / shorter.length;
  return {
    initialAligned: ratio >= 0.9,
    score: ratio >= 0.9 ? Number((0.88 + 0.08 * (matched / longer.length)).toFixed(4)) : 0,
  };
}

export function computeNameSimilarity(nameA = "", nameB = "") {
  const nA = normalizeStudentName(nameA);
  const nB = normalizeStudentName(nameB);
  if (!nA || !nB) return 0;
  if (nA === nB) return 1;

  const tokensA = nA.split(" ").filter(Boolean);
  const tokensB = nB.split(" ").filter(Boolean);
  const jw = jaroWinklerSimilarity(nA, nB);
  const jwSorted = jaroWinklerSimilarity(
    [...tokensA].sort().join(" "),
    [...tokensB].sort().join(" ")
  );
  const tokSim = tokenOverlapSimilarity(nA, nB);

  const pA = normalizePhoneticName(nameA);
  const pB = normalizePhoneticName(nameB);
  const phoneticSim = pA && pB ? jaroWinklerSimilarity(pA, pB) : 0;

  const initMatch = computeInitialExpansionMatch(tokensA, tokensB);

  return Number(
    Math.min(
      1,
      Math.max(jw, jwSorted * 0.96, tokSim * 0.95, phoneticSim * 0.94, initMatch.score)
    ).toFixed(4)
  );
}

/**
 * Returns full explainable similarity decomposition + common-name frequency damping info.
 */
export function evaluateAdvancedNameMatch(
  nameA = "",
  nameB = "",
  { cohortNameFreqMap = null, cohortSize = 0 } = {}
) {
  const nA = normalizeStudentName(nameA);
  const nB = normalizeStudentName(nameB);
  if (!nA || !nB) {
    return {
      exactScore: 0,
      phoneticScore: 0,
      initialAligned: false,
      initialScore: 0,
      compositeSimilarity: 0,
      commonNameGuard: false,
      normalizedNameFreq: 0,
    };
  }

  const tokensA = nA.split(" ").filter(Boolean);
  const tokensB = nB.split(" ").filter(Boolean);
  const exactScore = Number(
    Math.max(
      jaroWinklerSimilarity(nA, nB),
      jaroWinklerSimilarity([...tokensA].sort().join(" "), [...tokensB].sort().join(" ")) * 0.96,
      tokenOverlapSimilarity(nA, nB) * 0.95
    ).toFixed(4)
  );
  const pA = normalizePhoneticName(nameA);
  const pB = normalizePhoneticName(nameB);
  const phoneticScore = pA && pB ? jaroWinklerSimilarity(pA, pB) : 0;
  const initRes = computeInitialExpansionMatch(tokensA, tokensB);
  const compositeSimilarity = Number(
    Math.min(1, Math.max(exactScore, phoneticScore * 0.94, initRes.score)).toFixed(4)
  );

  const freqA = cohortNameFreqMap?.get(nA) || 0;
  const freqB = cohortNameFreqMap?.get(nB) || 0;
  const maxFreq = Math.max(freqA, freqB);
  const commonNameGuard =
    maxFreq >= 3 && (cohortSize <= 0 || maxFreq / Math.max(1, cohortSize) >= 0.08 || maxFreq >= 5);

  return {
    exactScore,
    phoneticScore,
    initialAligned: initRes.initialAligned,
    initialScore: initRes.score,
    compositeSimilarity,
    commonNameGuard,
    normalizedNameFreq: maxFreq,
  };
}

/**
 * Compares two DOBs cleanly, separating:
 * - exact match
 * - swapped_day_month (e.g. 2004-03-07 vs 2004-07-03 where both <= 12)
 * - single_digit_typo (1-character edit in ISO YYYY-MM-DD with same birth year)
 * - conflict (distinct dates)
 */
export function classifyDobRelation(dobA = "", dobB = "") {
  const nA = normalizeDob(dobA);
  const nB = normalizeDob(dobB);
  if (!nA || !nB) {
    return { matched: false, relation: "missing", detail: "Missing DOB on one or both records" };
  }
  if (nA === nB) {
    return { matched: true, relation: "exact", detail: "Exact DOB match" };
  }

  const mA = nA.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const mB = nB.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!mA || !mB) {
    return { matched: false, relation: "conflict", detail: "Distinct DOB formats/values" };
  }

  const [, y1, mo1, d1] = mA;
  const [, y2, mo2, d2] = mB;

  if (y1 === y2 && mo1 === d2 && d1 === mo2 && Number(mo1) <= 12 && Number(d1) <= 12) {
    return {
      matched: true,
      relation: "swapped_day_month",
      detail: `Day/month transposition detected (${mo1}/${d1} vs ${mo2}/${d2} in ${y1})`,
    };
  }

  const digitsA = `${y1}${mo1}${d1}`;
  const digitsB = `${y2}${mo2}${d2}`;
  let diffDigits = 0;
  for (let i = 0; i < 8; i++) {
    if (digitsA[i] !== digitsB[i]) diffDigits++;
  }
  if (diffDigits === 1 && y1 === y2) {
    return {
      matched: false,
      relation: "single_digit_typo",
      detail: `Near-DOB match (1 digit difference within same birth year ${y1})`,
    };
  }

  return { matched: false, relation: "conflict", detail: "Distinct dates of birth" };
}

/**
 * Blocking key for Phase 3 phonetic + birth-year bucketing in scans, enabling
 * candidate discovery across day/month transpositions and phonetic spelling variants.
 */
export function buildPhoneticYearBucketKey(name = "", dob = "") {
  const normDob = normalizeDob(dob);
  const yearMatch = normDob.match(/^(\d{4})-/);
  const pTokens = normalizePhoneticName(name).split(" ").filter(Boolean);
  if (!yearMatch || pTokens.length === 0) return "";
  const firstInitial = pTokens[0][0] || "";
  const surname = pTokens[pTokens.length - 1];
  if (!surname) return "";
  return `${yearMatch[1]}::${firstInitial}::${surname}`;
}
