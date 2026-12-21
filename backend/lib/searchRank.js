// Pure (unit-tested): rank rows so exact ticker, ticker prefix and name-word matches come first.
// Matching INSIDE a ticker (e.g. "tcs" in WSTCSTPAPR) is only used when nothing better exists.
function rankCompanies(rows, query) {
  const q = String(query).trim().toUpperCase();
  const words = (name) => String(name || "").toUpperCase().split(/[^A-Z0-9&]+/).filter(Boolean);

  const scored = rows.map((row) => {
    const sym = String(row.symbol).toUpperCase();
    const name = String(row.company_name || "").toUpperCase();
    let score = null;
    if (sym === q) score = 0;
    else if (sym.startsWith(q)) score = 1;
    else if (name.startsWith(q)) score = 2;
    else if (words(name).some((w) => w.startsWith(q))) score = 3;
    else if (name.includes(q)) score = 4;
    else if (sym.includes(q)) score = 9; // weak: only a fallback
    return { row, score };
  });

  const strong = scored.filter((s) => s.score !== null && s.score < 9);
  const chosen = strong.length ? strong : scored.filter((s) => s.score !== null);
  return chosen
    .sort((a, b) => a.score - b.score || String(a.row.company_name).localeCompare(String(b.row.company_name)))
    .map((s) => s.row);
}

module.exports = { rankCompanies };
