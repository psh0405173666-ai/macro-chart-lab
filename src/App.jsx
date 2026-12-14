import { useState, useEffect, useMemo } from "react";
import { Terminal, Lock, Unlock, Trash2, ChevronDown, AlertTriangle, Pencil, LogOut, Image as ImageIcon } from "lucide-react";
import { supabase } from "./lib/supabase";
import { loadAll, save, remove, isAdmin, uploadImages, removeImages, imageUrl } from "./lib/db";
import { MAX_IMAGES } from "./lib/image";
import { G, R, BG, CARD, LINE, F, In, Sel, Ta, Btn, Panel, Sec } from "./lib/ui";
import Login from "./components/Login";
import { Banner, ReferralAdmin } from "./components/Referral";
import News from "./components/News";
import Gallery, { Thumb } from "./components/Gallery";

const CFG = {
  name: "씩씩꿀단지",
  bio: "매크로 흐름과 차트 시나리오, 그리고 내 실제 포지션을 숨김없이 기록하는 리서치 노트",
};
const ST = { 진행중: G, 대기중: "#FBBF24", 익절완료: "#38BDF8" };
const CC = { 매크로: "#A78BFA", 코인: "#FBBF24", 주식: "#38BDF8" };
const MK = ["코인", "미국주식", "국내주식"], STS = Object.keys(ST), CATS = Object.keys(CC);

const pc = (a, b) => { const v = ((a - b) / b) * 100; return (v > 0 ? "+" : "") + v.toFixed(1) + "%"; };
// 손익비 = 이익폭 ÷ 손실폭. 매수(손절가 < 진입가 < 목표가)와 매도(목표가 < 진입가 < 손절가) 모두 계산하고, 순서가 맞지 않으면 null
const calc = (e, t, s) => {
  e = +e; t = +t; s = +s;
  const long = t > e && e > s, short = t < e && e < s;
  if (!(e > 0 && t > 0 && s > 0) || !(long || short)) return null;
  const gain = Math.abs(t - e), loss = Math.abs(e - s);
  return { ratio: gain / loss, gain: (gain / e) * 100, loss: (loss / e) * 100, dir: long ? "매수" : "매도(숏)" };
};
function PosForm({ onSave, edit, onCancel }) {
  const e0 = { name: "", ticker: "", market: "코인", status: "대기중", currency: "USD", entry: "", target: "", stop: "" };
  const [f, setF] = useState(e0);
  const s = (k) => (e) => setF({ ...f, [k]: e.target.value });
  useEffect(() => setF(edit ? { name: edit.name, ticker: edit.ticker === "-" ? "" : edit.ticker, market: edit.market, status: edit.status, currency: edit.currency || "USD", entry: edit.entry, target: edit.target, stop: edit.stop } : e0), [edit]);
  const r = calc(f.entry, f.target, f.stop);
  const filled = [f.entry, f.target, f.stop].every((v) => Number(v) > 0);
  const ok = f.name.trim() && r;
  return (
    <Panel t={edit ? "포지션 수정" : "새 포지션 추가"}>
      <div className="grid grid-cols-2 gap-2">
        <F l="종목명"><In value={f.name} onChange={s("name")} placeholder="예: 이더리움" /></F>
        <F l="티커"><In value={f.ticker} onChange={s("ticker")} placeholder="ETH" /></F>
        <F l="시장"><Sel opts={MK} value={f.market} onChange={(e) => setF({ ...f, market: e.target.value, currency: e.target.value === "국내주식" ? "KRW" : f.currency })} /></F>
        <F l="통화 ($ / ₩)"><Sel opts={["USD", "KRW"]} value={f.currency} onChange={s("currency")} /></F>
        <F l="상태"><Sel opts={STS} value={f.status} onChange={s("status")} /></F>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <F l="진입가"><In type="number" value={f.entry} onChange={s("entry")} /></F>
        <F l="목표가"><In type="number" value={f.target} onChange={s("target")} /></F>
        <F l="손절가"><In type="number" value={f.stop} onChange={s("stop")} /></F>
      </div>
      {filled && (
        <p className="text-xs font-mono" style={{ color: r ? G : R }}>
          {r ? `손익비 1 : ${+r.ratio.toFixed(2)} (${r.dir} 기준, 이익 +${r.gain.toFixed(1)}% / 손실 -${r.loss.toFixed(1)}%)` : "손절가·진입가·목표가 순서를 확인하세요 (매수는 손절가 < 진입가 < 목표가, 매도는 반대)"}
        </p>
      )}
      <Btn off={!ok} onClick={() => { onSave({ ...f, name: f.name.trim(), ticker: f.ticker.trim() || "-", entry: +f.entry, target: +f.target, stop: +f.stop }); if (!edit) setF(e0); }}>{edit ? "수정 저장" : "포지션 추가"}</Btn>
      {edit && <button onClick={onCancel} className="w-full text-xs text-gray-400 py-1">수정 취소</button>}
    </Panel>
  );
}

function ScForm({ onSave, edit, onCancel }) {
  const e0 = { cat: "매크로", p: 60, title: "", sum: "", mt: "", at: "", hold: "" };
  const [f, setF] = useState(e0);
  const s = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const [keep, setKeep] = useState([]);   // 이미 올라가 있는 이미지(경로)
  const [files, setFiles] = useState([]);   // 새로 고른 파일
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    setF(edit ? { cat: edit.cat, p: edit.main.p, title: edit.title, sum: edit.sum, mt: edit.main.t, at: edit.alt.t, hold: edit.hold || "" } : e0);
    setKeep(edit ? edit.images || [] : []); setFiles([]); setErr("");
  }, [edit]);
  const p = Math.min(95, Math.max(5, Number(f.p) || 60));
  const ok = f.title.trim() && f.mt.trim() && f.at.trim() && f.hold.trim();
  const previews = useMemo(() => files.map((x) => URL.createObjectURL(x)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);
  const submit = async () => {
    setBusy(true); setErr("");
    let added = [];
    try {
      added = await uploadImages(files);
      const done = await onSave({ cat: f.cat, hold: f.hold.trim(), title: f.title.trim(), sum: f.sum.trim(), main: { t: f.mt.trim(), p }, alt: { t: f.at.trim(), p: 100 - p }, images: [...keep, ...added] });
      if (!done) { await removeImages(added).catch(() => {}); setErr("저장에 실패했습니다. 위 오류 메시지를 확인하세요."); }
      else {
        const gone = edit ? (edit.images || []).filter((x) => !keep.includes(x)) : [];
        if (gone.length) await removeImages(gone).catch(() => {});
        if (!edit) { setF(e0); setKeep([]); }
        setFiles([]);
      }
    } catch (e) { await removeImages(added).catch(() => {}); setErr("이미지 업로드 실패: " + e.message); }
    setBusy(false);
  };
  return (
    <Panel t={edit ? "시나리오 수정" : "새 시나리오 작성"}>
      <div className="grid grid-cols-2 gap-2">
        <F l="카테고리"><Sel opts={CATS} value={f.cat} onChange={s("cat")} /></F>
        <F l="메인 확률(%)"><In type="number" value={f.p} onChange={s("p")} /></F>
      </div>
      <F l="제목"><In value={f.title} onChange={s("title")} /></F>
      <F l="한 줄 요약"><In value={f.sum} onChange={s("sum")} /></F>
      <F l="메인 시나리오"><Ta value={f.mt} onChange={s("mt")} /></F>
      <F l="대안 시나리오"><Ta value={f.at} onChange={s("at")} /></F>
      <F l={`이미지 첨부 (최대 ${MAX_IMAGES}장, 차트 캡처 등)`}>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple disabled={keep.length + files.length >= MAX_IMAGES}
          onChange={(e) => { setFiles([...files, ...e.target.files].slice(0, MAX_IMAGES - keep.length)); e.target.value = ""; }}
          className="mt-1 block w-full text-xs text-gray-400 file:mr-3 file:rounded-md file:border-0 file:bg-gray-700 file:px-3 file:py-1.5 file:text-xs file:text-gray-100" />
      </F>
      {(keep.length > 0 || files.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {keep.map((k) => <Thumb key={k} src={imageUrl(k)} onRemove={() => setKeep(keep.filter((x) => x !== k))} />)}
          {previews.map((u, i) => <Thumb key={u} src={u} onRemove={() => setFiles(files.filter((_, j) => j !== i))} />)}
        </div>
      )}
      <F l="이해관계 고지 (필수): 작성 시점 보유 현황·매도 계획"><Ta value={f.hold} onChange={s("hold")} placeholder="예: BTC 현물 보유 중, 손절가 이탈 시 정리 예정" /></F>
      {err && <p className="text-xs" style={{ color: R }}>{err}</p>}
      <Btn off={!ok || busy} onClick={submit}>{busy ? "저장 중..." : edit ? "수정 저장" : "시나리오 발행"}</Btn>
      {edit && <button onClick={onCancel} className="w-full text-xs text-gray-400 py-1">수정 취소</button>}
    </Panel>
  );
}

const Cell = ({ l, v, s, c }) => (
  <div className="rounded-lg py-2 px-1" style={{ background: BG }}>
    <div className="text-xs text-gray-500">{l}</div>
    <div className="text-sm font-bold font-mono mt-0.5" style={{ color: c || "#E5E7EB" }}>{v}</div>
    {s && <div className="text-xs font-mono" style={{ color: c }}>{s}</div>}
  </div>
);

function PosCard({ p, admin, onDel, onUpd, onEdit }) {
  const c = ST[p.status], cur = (p.currency || (p.market === "국내주식" ? "KRW" : "USD")) === "KRW" ? "₩" : "$", f = (v) => cur + Number(v).toLocaleString();
  const r = calc(p.entry, p.target, p.stop);
  return (
    <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: LINE }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold truncate">{p.name}</div>
          <div className="flex items-center gap-2 mt-1 text-xs text-gray-500"><span className="font-mono text-gray-400">{p.ticker}</span><span>{p.market}</span></div>
        </div>
        <span className="text-xs px-2 py-0.5 rounded-full whitespace-nowrap" style={{ color: c, background: c + "1A", border: `1px solid ${c}66` }}>{p.status}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
        <Cell l="진입가" v={f(p.entry)} />
        <Cell l="목표가" v={f(p.target)} s={pc(p.target, p.entry)} c={G} />
        <Cell l="손절가" v={f(p.stop)} s={pc(p.stop, p.entry)} c={R} />
      </div>
      <div className="flex items-center justify-between mt-3 text-xs text-gray-500">
        <span>손익비 <span className="font-mono" style={{ color: r ? (r.ratio >= 2 ? G : r.ratio >= 1 ? "#FBBF24" : R) : "#9CA3AF" }}>{r ? `1 : ${+r.ratio.toFixed(2)}` : "-"}</span></span>
        <span className="font-mono">업데이트 {p.updated || "기록 없음"}</span>
      </div>
      {admin && (
        <div className="flex items-center gap-2 mt-2">
          <div className="flex-1"><Sel opts={STS} value={p.status} onChange={(e) => onUpd({ status: e.target.value })} /></div>
          <button onClick={onEdit} aria-label="수정" className="text-gray-500 hover:text-white p-2"><Pencil size={15} /></button>
          <button onClick={onDel} aria-label="삭제" className="text-gray-500 hover:text-red-400 p-2"><Trash2 size={15} /></button>
        </div>
      )}
    </div>
  );
}

const Case = ({ c, t, x }) => (
  <div className="rounded-lg p-3 border" style={{ borderColor: c + "55", background: c + "0D" }}>
    <div className="flex justify-between text-xs mb-2"><b style={{ color: c }}>{t}</b><span className="font-mono" style={{ color: c }}>확률 {x.p}%</span></div>
    <p className="text-sm text-gray-300 leading-relaxed">{x.t}</p>
  </div>
);

function App() {
  const [d, setD] = useState({ pos: [], sc: [], ref: [], news: [] });
  const [st, setSt] = useState("loading");
  const [msg, setMsg] = useState("");
  const [auth, setAuth] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [edit, setEdit] = useState(null);
  const onAdmin = window.location.pathname.startsWith("/admin");
  const [admin, setAdmin] = useState(false);
  const [cat, setCat] = useState("전체");
  const [open, setOpen] = useState(null);

  const load = () => loadAll().then((x) => { setD(x); setSt("ready"); }).catch((e) => { setSt("error"); setMsg(e.message); });
  useEffect(() => {
    load();
    const check = () => isAdmin().then((v) => { setAuth(v); setAuthReady(true); });
    const { data } = supabase.auth.onAuthStateChange(() => setTimeout(check, 0));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (!auth) { setAdmin(false); setEdit(null); } else if (onAdmin) setAdmin(true); }, [auth]);

  const run = async (fn) => { try { await fn(); setMsg(""); await load(); return true; } catch (e) { setMsg("저장 실패: " + e.message); return false; } };
  const onSave = (k) => (x) => run(() => save(k, x, edit && edit.k === k ? edit.row.id : undefined)).then((done) => { if (done) setEdit(null); return done; });
  const saveRef = (x, id) => run(() => save("ref", x, id));
  const del = (k, id) => window.confirm("정말 삭제할까요?") && run(async () => {
    const imgs = k === "sc" ? (d.sc.find((x) => x.id === id) || {}).images || [] : [];
    await remove(k, id);
    if (imgs.length) await removeImages(imgs).catch(() => {}); // 첨부 이미지도 함께 정리
  });
  const upd = (id, patch) => run(() => save("pos", patch, id));
  const logout = async () => { await supabase.auth.signOut(); if (onAdmin) window.location.replace("/"); };
  const pos = d.pos;
  const list = d.sc.filter((s) => cat === "전체" || s.cat === cat);
  const refShow = d.ref.find((r) => r.active && r.fiu_checked);
  if (onAdmin && !auth) return authReady ? <Login /> : null;

  return (
    <div className="min-h-screen text-gray-200" style={{ background: BG }}>
      <header className="sticky top-0 z-20 border-b" style={{ background: BG + "EB", borderColor: LINE }}>
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 font-mono font-bold">
            <Terminal size={18} color={G} />{CFG.name}<span className="animate-pulse text-xs" style={{ color: G }}>●</span>
          </div>
          {auth && (
            <div className="flex items-center gap-2">
              <button onClick={() => setAdmin(!admin)} className="flex items-center gap-1.5 text-xs rounded-full px-3 py-1.5 border"
                style={admin ? { color: G, borderColor: G, background: G + "1A" } : { color: "#9CA3AF", borderColor: LINE }}>
                {admin ? <Unlock size={14} /> : <Lock size={14} />}관리자 모드 {admin ? "ON" : "OFF"}
              </button>
              <button onClick={logout} aria-label="로그아웃" className="text-gray-400 hover:text-white p-1.5"><LogOut size={16} /></button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pb-6">
        {st === "error" && <p className="mt-4 text-sm" style={{ color: R }}>데이터를 불러오지 못했습니다: {msg}</p>}
        {admin && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs border" style={{ borderColor: G + "55", background: G + "0D", color: G }}>
            <span>{msg ? <b style={{ color: R }}>{msg}</b> : "편집 모드: 변경 내용은 즉시 서버에 저장되고, 업데이트 시각이 기록됩니다"}</span>
          </div>
        )}

        <section className="py-8 flex flex-col md:flex-row gap-6 md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 shrink-0 rounded-full flex items-center justify-center text-xl font-bold font-mono" style={{ background: G + "1A", border: `1px solid ${G}`, color: G }}>{CFG.name[0]}</div>
            <div>
              <h1 className="text-xl font-bold">{CFG.name}</h1>
              <p className="text-sm text-gray-400 mt-1 leading-relaxed">{CFG.bio}</p>
              {refShow && <p className="text-xs mt-2" style={{ color: "#FBBF24" }}>광고 포함: 이 사이트의 거래소 링크는 제휴(레퍼럴) 광고이며, 가입 시 운영자가 수수료를 지급받습니다.</p>}
            </div>
          </div>
        </section>

        <Sec t="현재 포지션 & 핵심 타점 현황" sub="각 카드에 표시된 업데이트 시각 기준의 개인 포지션입니다.">
          {admin && <PosForm onSave={onSave("pos")} edit={edit && edit.k === "pos" ? edit.row : null} onCancel={() => setEdit(null)} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pos.map((p) => <PosCard key={p.id} p={p} admin={admin} onDel={() => del("pos", p.id)} onUpd={(x) => upd(p.id, x)} onEdit={() => setEdit({ k: "pos", row: p })} />)}
          </div>
          {!pos.length && <p className="text-sm text-gray-500">등록된 포지션이 없습니다. 관리자 모드에서 추가하세요.</p>}
        </Sec>


        <News rows={d.news} admin={admin} onHide={(n) => run(() => save("news", { hidden: !n.hidden }, n.id))} />
        {refShow && <Banner r={refShow} />}
        {admin && <div className="mt-10"><ReferralAdmin rows={d.ref} onSave={saveRef} onDel={(id) => del("ref", id)} /></div>}

        <Sec t="최신 시나리오 브리핑" sub="제목을 누르면 메인 시나리오와 대안 시나리오를 비교할 수 있습니다.">
          {admin && <ScForm onSave={onSave("sc")} edit={edit && edit.k === "sc" ? edit.row : null} onCancel={() => setEdit(null)} />}
          <div className="flex gap-2 overflow-x-auto pb-2 mb-2">
            {["전체", ...CATS].map((c) => (
              <button key={c} onClick={() => { setCat(c); setOpen(null); }} className="px-4 py-1.5 rounded-full text-sm border whitespace-nowrap"
                style={cat === c ? { color: "#04110B", background: G, borderColor: G, fontWeight: 700 } : { color: "#9CA3AF", borderColor: LINE, background: CARD }}>{c}</button>
            ))}
          </div>
          <div className="space-y-3">
            {list.map((s) => {
              const o = open === s.id;
              return (
                <div key={s.id} className="rounded-xl border overflow-hidden" style={{ background: CARD, borderColor: o ? G + "66" : LINE }}>
                  <button onClick={() => setOpen(o ? null : s.id)} className="w-full text-left p-4 flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 text-xs mb-1.5">
                        <span className="px-2 py-0.5 rounded" style={{ color: CC[s.cat], background: CC[s.cat] + "1A" }}>{s.cat}</span>
                        <span className="font-mono text-gray-500">{s.date}</span>{s.images.length > 0 && <span className="flex items-center gap-1 text-gray-500"><ImageIcon size={12} />{s.images.length}</span>}
                      </div>
                      <div className="font-semibold leading-snug">{s.title}</div>
                      {s.sum && <p className="text-sm text-gray-400 mt-1">{s.sum}</p>}
                    </div>
                    <ChevronDown size={18} className={"shrink-0 mt-1 text-gray-500 transition-transform " + (o ? "rotate-180" : "")} />
                  </button>
                  {o && (
                    <div className="px-4 pb-4 grid md:grid-cols-2 gap-3">
                      {s.images.length > 0 && <Gallery paths={s.images} title={s.title} />}
                      <Case c={G} t="메인 시나리오" x={s.main} />
                      <Case c={R} t="대안 시나리오" x={s.alt} />
                      <div className="md:col-span-2 rounded-lg p-3 border text-xs leading-relaxed" style={{ borderColor: "#FBBF2455", background: "#FBBF240D", color: "#E5E7EB" }}>
                        <b style={{ color: "#FBBF24" }}>이해관계 고지</b> {s.hold || "작성 시점의 보유 현황과 매도 계획이 기재되지 않은 글입니다."}
                      </div>
                      {admin && (
                        <div className="md:col-span-2 flex items-center justify-center gap-4 text-xs text-gray-400">
                          <button onClick={() => setEdit({ k: "sc", row: s })} className="flex items-center gap-1.5 hover:text-white py-1"><Pencil size={13} />수정</button>
                          <button onClick={() => del("sc", s.id)} className="flex items-center gap-1.5 hover:text-red-400 py-1"><Trash2 size={13} />삭제</button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            {!list.length && <p className="text-sm text-gray-500">이 카테고리에는 아직 시나리오가 없습니다.</p>}
          </div>
        </Sec>

        <footer className="mt-12 pt-6 border-t text-xs text-gray-500 leading-relaxed" style={{ borderColor: LINE }}>
          <div className="flex items-center gap-1.5 text-gray-400 mb-2"><AlertTriangle size={14} />투자 면책 조항</div>
          <p>이 사이트의 모든 내용은 정보 제공과 개인 기록을 위한 것이며, 특정 자산의 매수·매도를 권유하지 않습니다. 개별 투자 상담이나 1:1 자문은 제공하지 않습니다. 표시된 가격과 시나리오는 작성자 개인의 의견이며 실제 결과와 다를 수 있고, 수익을 보장하지 않습니다. 모든 투자 판단과 그 결과에 대한 책임은 투자자 본인에게 있습니다. 코인과 레버리지 상품은 원금 전액을 잃을 수 있습니다.</p>
          <p className="mt-2"><b className="text-gray-400">이해관계 고지</b> 운영자는 이 사이트에 기재된 자산을 보유하고 있을 수 있습니다. 각 시나리오에는 작성 시점의 보유 현황과 매도 계획을 함께 표시하고, 포지션이 바뀌면 업데이트 시각과 함께 갱신합니다.</p>
          {refShow && <p className="mt-2"><b className="text-gray-400">광고 고지</b> 이 사이트의 거래소 링크는 제휴(레퍼럴) 광고이며, 가입 시 운영자가 수수료를 지급받습니다.</p>}
          <p className="mt-3 font-mono text-gray-600">© 2026 {CFG.name}</p>
        </footer>
      </main>
    </div>
  );
}

export default function Root() {
  if (supabase) return <App />;
  return (
    <div className="min-h-screen flex items-center justify-center p-6 text-sm text-gray-300" style={{ background: BG }}>
      <div className="max-w-md rounded-xl border p-5 leading-relaxed" style={{ background: CARD, borderColor: LINE }}>
        <b style={{ color: R }}>Supabase 환경 변수가 없습니다.</b>
        <p className="mt-2">.env 파일(로컬) 또는 Vercel 환경 변수에 VITE_SUPABASE_URL과 VITE_SUPABASE_ANON_KEY를 설정한 뒤 다시 실행/배포하세요.</p>
      </div>
    </div>
  );
}
