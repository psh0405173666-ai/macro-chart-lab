import { supabase } from "./supabase";

const T = { pos: "positions", sc: "scenarios", ref: "referrals" };
const kst = (t) => new Date(t).toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }).slice(0, 16).replace(/-/g, ".");

// DB 행 → 화면(UI)에서 쓰는 모양
const toPos = (r) => ({ ...r, entry: +r.entry, target: +r.target, stop: +r.stop, updated: kst(r.updated_at) });
const toSc = (r) => ({
  id: r.id, cat: r.cat, title: r.title, sum: r.summary, date: kst(r.created_at), hold: r.disclosure,
  main: { t: r.main_text, p: r.main_prob }, alt: { t: r.alt_text, p: 100 - r.main_prob },
});
// 화면 → DB 행 (undefined 값은 전송되지 않아 부분 수정도 가능)
const fromPos = (x) => ({ name: x.name, ticker: x.ticker, market: x.market, entry: x.entry, target: x.target, stop: x.stop, status: x.status });
const fromSc = (x) => ({ cat: x.cat, title: x.title, summary: x.sum, main_text: x.main.t, main_prob: x.main.p, alt_text: x.alt.t, disclosure: x.hold });

export async function loadAll() {
  const q = (t) => supabase.from(t).select("*").order("created_at", { ascending: false });
  const [p, s, r] = await Promise.all([q("positions"), q("scenarios"), q("referrals")]);
  const err = p.error || s.error || r.error;
  if (err) throw err;
  return { pos: p.data.map(toPos), sc: s.data.map(toSc), ref: r.data };
}

export async function save(k, x, id) {
  const body = k === "pos" ? fromPos(x) : k === "sc" ? fromSc(x) : x;
  const q = supabase.from(T[k]);
  if (!id) { const { error } = await q.insert(body); if (error) throw error; return; }
  const { data, error } = await q.update(body).eq("id", id).select("id");
  if (error) throw error;
  if (!data.length) throw new Error("수정 권한이 없거나 대상이 없습니다");
}

export async function remove(k, id) {
  const { data, error } = await supabase.from(T[k]).delete().eq("id", id).select("id");
  if (error) throw error;
  if (!data.length) throw new Error("삭제 권한이 없거나 대상이 없습니다");
}

export async function isAdmin() {
  const { data } = await supabase.rpc("is_admin");
  return data === true;
}
