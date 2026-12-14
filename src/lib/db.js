import { supabase } from "./supabase";
import { shrink } from "./image";

const T = { pos: "positions", sc: "scenarios", ref: "referrals", news: "news" };
const kst = (t) => new Date(t).toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }).slice(0, 16).replace(/-/g, ".");

// DB 행 → 화면(UI)에서 쓰는 모양
const toPos = (r) => ({ ...r, entry: +r.entry, target: +r.target, stop: +r.stop, updated: kst(r.updated_at) });
const toSc = (r) => ({
  id: r.id, cat: r.cat, title: r.title, sum: r.summary, date: kst(r.created_at), hold: r.disclosure, images: r.images || [],
  main: { t: r.main_text, p: r.main_prob }, alt: { t: r.alt_text, p: 100 - r.main_prob },
});
// 화면 → DB 행 (undefined 값은 전송되지 않아 부분 수정도 가능)
const fromPos = (x) => ({ name: x.name, ticker: x.ticker, market: x.market, entry: x.entry, target: x.target, stop: x.stop, status: x.status, currency: x.currency });
const fromSc = (x) => ({ cat: x.cat, title: x.title, summary: x.sum, main_text: x.main.t, main_prob: x.main.p, alt_text: x.alt.t, disclosure: x.hold, images: x.images });

export async function loadAll() {
  const q = (t, col) => supabase.from(t).select("*").order(col, { ascending: false });
  const [p, s, r, n] = await Promise.all([
    q("positions", "created_at"), q("scenarios", "created_at"), q("referrals", "created_at"), q("news", "published_at").limit(40),
  ]);
  const err = p.error || s.error || r.error;
  if (err) throw err;
  // news 테이블이 아직 없어도(마이그레이션 전) 사이트는 정상 동작합니다
  const news = n.error ? [] : n.data.map((x) => ({ ...x, date: kst(x.published_at) }));
  return { pos: p.data.map(toPos), sc: s.data.map(toSc), ref: r.data, news };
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

// ---- 이미지 (Supabase Storage: 방문자는 보기만, 관리자만 업로드·삭제) ----
const BUCKET = "scenario-images";
export const imageUrl = (path) => supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;

export async function removeImages(paths) {
  if (!paths.length) return;
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) throw error;
}

export async function uploadImages(files) {
  const paths = [];
  try {
    for (const file of files) {
      const blob = await shrink(file);
      const ext = { "image/webp": "webp", "image/gif": "gif", "image/png": "png" }[blob.type] || "jpg";
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: "31536000" });
      if (error) throw error;
      paths.push(path);
    }
  } catch (e) { await removeImages(paths).catch(() => {}); throw e; }
  return paths;
}
