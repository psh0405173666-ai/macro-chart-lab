// GitHub Actions가 매시간 실행합니다.
// GDELT(무료 뉴스 검색 API)에서 신뢰할 만한 언론사의 헤드라인(제목+링크)만 가져와 Supabase news 테이블에 저장합니다.
const URL_ = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SECRET_KEY;
if (!URL_ || !KEY) { console.error("SUPABASE_URL / SUPABASE_SECRET_KEY 가 없습니다"); process.exit(1); }

const EN = ["reuters.com", "apnews.com", "bloomberg.com", "cnbc.com", "wsj.com", "ft.com", "marketwatch.com", "nytimes.com", "washingtonpost.com", "bbc.com", "bbc.co.uk", "politico.com", "axios.com", "npr.org", "thehill.com"];
const KO = ["yna.co.kr", "hankyung.com", "mk.co.kr", "sedaily.com", "mt.co.kr", "news1.kr", "newsis.com", "edaily.co.kr", "fnnews.com", "chosun.com", "joongang.co.kr", "donga.com", "hani.co.kr", "khan.co.kr", "ytn.co.kr", "kbs.co.kr", "sbs.co.kr", "imbc.com"];
const QUERIES = [
  ['("federal reserve" OR FOMC) ("rate hike" OR "rate cut" OR "rate decision") sourcelang:english', EN],
  ['"government shutdown" sourcelang:english', EN],
  ['("기준금리" OR "금리 인상" OR "금리 인하" OR "셧다운") sourcelang:korean', KO],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (s) => String(s).replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z");
const topic = (t) => (/shutdown|셧다운/i.test(t) ? "셧다운" : /rate|fomc|fed|금리|연준/i.test(t) ? "금리" : "매크로");

const rows = new Map();
for (const [q, allow] of QUERIES) {
  const api = "https://api.gdeltproject.org/api/v2/doc/doc?" + new URLSearchParams({ query: q, mode: "ArtList", format: "json", maxrecords: "30", timespan: "1d", sort: "DateDesc" });
  try {
    const data = JSON.parse(await (await fetch(api)).text());
    for (const a of data.articles ?? []) {
      const d = (a.domain || "").replace(/^www\./, "");
      if (!a.title || !/^https?:\/\//i.test(a.url || "") || !allow.some((x) => d === x || d.endsWith("." + x))) continue;
      const t = iso(a.seendate || "");
      rows.set(a.url, { title: a.title.trim().slice(0, 200), url: a.url, source: d, topic: topic(a.title), published_at: /^\d{4}-/.test(t) ? t : new Date().toISOString() });
    }
  } catch (e) { console.warn("건너뜀:", q.slice(0, 40), e.message); }
  await sleep(6000); // GDELT 권장: 5초에 1회 이하
}

const list = [...rows.values()];
console.log("가져온 헤드라인:", list.length);
if (list.length) {
  const res = await fetch(`${URL_}/rest/v1/news?on_conflict=url`, {
    method: "POST",
    headers: { apikey: KEY, ...(KEY.startsWith("eyJ") ? { Authorization: `Bearer ${KEY}` } : {}), "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify(list),
  });
  if (!res.ok) { console.error("저장 실패:", res.status, await res.text()); process.exit(1); }
}
console.log("완료");
