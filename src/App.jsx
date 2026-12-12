import { useState, useEffect, useRef } from "react";
import { Terminal, Mail, Lock, Unlock, Plus, Trash2, ChevronDown, AlertTriangle, RotateCcw } from "lucide-react";

// ── 설정: 소개·레퍼럴은 여기서 수정 ─────────────────────────
const CFG = {
  name: "씩씩꿀단지",
  bio: "매크로 흐름과 차트 시나리오, 그리고 내 실제 포지션을 숨김없이 기록하는 리서치 노트",
  live: false, // 실제 공개 시 true: 샘플 데이터를 숨깁니다
  contact: "contact@example.com", // 개인정보 보호책임자 연락처 (실제 이메일로 교체)
  nl: { live: false, vendor: "뉴스레터 발송 서비스명" }, // 구독 서비스 연결 후 live: true
};
const G = "#00FF9D", R = "#FF3B5C", BG = "#0B0F19", CARD = "#111827", LINE = "#1F2937";
const ST = { 진행중: G, 대기중: "#FBBF24", 익절완료: "#38BDF8" };
const CC = { 매크로: "#A78BFA", 코인: "#FBBF24", 주식: "#38BDF8" };
const MK = ["코인", "미국주식", "국내주식"], STS = Object.keys(ST), CATS = Object.keys(CC);
const KEY = "alpha-desk-v1";

const RAW = {
  pos: [
    { id: 1, name: "비트코인 (현물)", ticker: "BTC", market: "코인", entry: 88000, target: 120000, stop: 78000, status: "진행중" },
    { id: 2, name: "S&P500", ticker: "VOO", market: "미국주식", entry: 620, target: 700, stop: 580, status: "대기중" },
    { id: 3, name: "구글 (레버리지)", ticker: "GGLL", market: "미국주식", entry: 48, target: 66, stop: 41, status: "익절완료" },
    { id: 4, name: "SK하이닉스", ticker: "000660", market: "국내주식", entry: 520000, target: 650000, stop: 470000, status: "진행중" },
  ],
  sc: [
    { id: 11, cat: "매크로", date: "2026.12.10", title: "연준 금리 경로, 내년 상반기 인하가 재개될까", sum: "물가 둔화 속도와 고용 지표가 핵심 변수입니다.",
      main: { t: "물가 둔화가 이어지며 1분기 인하 재개. 달러 약세와 함께 위험자산 선호가 커집니다.", p: 60 },
      alt: { t: "서비스 물가 반등으로 동결 장기화. 장기금리가 오르면서 성장주와 코인이 조정을 받습니다.", p: 40 } },
    { id: 12, cat: "코인", date: "2026.12.08", title: "BTC 박스권 상단 돌파 여부", sum: "주간 종가 기준 상단 안착이 확인 포인트입니다.",
      main: { t: "ETF 자금 유입이 재개되고 상단에 안착하면 신고가 재도전. 눌림마다 분할 매수합니다.", p: 55 },
      alt: { t: "상단 안착 실패 후 박스 하단 재테스트. 무효화 가격 이탈 시 전량 정리합니다.", p: 45 } },
    { id: 13, cat: "주식", date: "2026.12.05", title: "AI 반도체 사이클, HBM 수요는 이어지나", sum: "메모리 업체 실적 가이던스와 CAPEX 발표를 점검합니다.",
      main: { t: "HBM 공급 부족이 이어져 실적 상향. 조정 시 비중을 늘리는 전략이 유효합니다.", p: 60 },
      alt: { t: "CAPEX 둔화 우려로 밸류에이션이 압축되고 변동성이 커집니다. 비중을 줄입니다.", p: 40 } },
  ],
};
// 샘플 표시용: 실제 공개(CFG.live) 시 sample 항목은 숨겨집니다
const HOLD = {
  11: "연관 포지션: S&P500(대기중, 미보유). 작성 시점에 매도 계획은 없습니다.",
  12: "BTC 현물 보유 중. 무효화 가격 이탈 시 정리할 계획이며 그 외 단기 매도 계획은 없습니다.",
  13: "SK하이닉스 보유 중. 목표가 도달 또는 무효화 가격 이탈 시 정리할 계획입니다.",
};
const SEED = {
  pos: RAW.pos.map((p) => ({ ...p, sample: true, updated: "2026.12.12 09:00" })),
  sc: RAW.sc.map((s) => ({ ...s, sample: true, hold: HOLD[s.id] })),
};

// 저장소 어댑터: 아티팩트(window.storage) → 일반 환경(localStorage) → 실패 시 메모리
const store = {
  async load() {
    try {
      if (window.storage) { const r = await window.storage.get(KEY); return JSON.parse(r.value); }
      const v = localStorage.getItem(KEY); return v ? JSON.parse(v) : null;
    } catch (e) { return null; }
  },
  async save(d) {
    try {
      const s = JSON.stringify(d);
      if (window.storage) await window.storage.set(KEY, s); else localStorage.setItem(KEY, s);
    } catch (e) { /* 메모리로만 유지 */ }
  },
};

const pc = (a, b) => { const v = ((a - b) / b) * 100; return (v > 0 ? "+" : "") + v.toFixed(1) + "%"; };
const now = () => new Date().toLocaleString("sv-SE").slice(0, 16).replace(/-/g, ".");
const inp = "mt-1 w-full rounded-md border border-gray-700 px-2 py-1.5 text-sm text-gray-100 outline-none focus:border-emerald-400";
const bgI = { background: "#070A12" };
const F = ({ l, children }) => <label className="block text-xs text-gray-400">{l}{children}</label>;
const In = (p) => <input {...p} style={bgI} className={inp} />;
const Sel = ({ opts, ...p }) => <select {...p} style={bgI} className={inp}>{opts.map((o) => <option key={o}>{o}</option>)}</select>;
const Ta = (p) => <textarea rows={2} {...p} style={bgI} className={inp} />;
const Btn = ({ off, ...p }) => <button {...p} disabled={off} className="w-full rounded-md py-2 text-sm font-bold flex items-center justify-center gap-1.5" style={{ background: G, color: "#04110B", opacity: off ? 0.4 : 1 }} />;
const Panel = ({ t, children }) => (
  <div className="rounded-xl border border-dashed p-4 mb-4 space-y-2" style={{ borderColor: G + "66", background: G + "08" }}>
    <div className="text-sm font-semibold flex items-center gap-1.5" style={{ color: G }}><Plus size={14} />{t}</div>
    {children}
  </div>
);
const Sec = ({ t, sub, children }) => (
  <section className="mt-10">
    <h2 className="text-lg font-bold flex items-center gap-2"><span className="font-mono" style={{ color: G }}>&gt;</span>{t}</h2>
    {sub && <p className="text-xs text-gray-500 mt-1 mb-3">{sub}</p>}
    {!sub && <div className="mb-3" />}
    {children}
  </section>
);

function PosForm({ onAdd }) {
  const e0 = { name: "", ticker: "", market: "코인", status: "대기중", entry: "", target: "", stop: "" };
  const [f, setF] = useState(e0);
  const s = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = f.name.trim() && [f.entry, f.target, f.stop].every((v) => Number(v) > 0);
  return (
    <Panel t="새 포지션 추가">
      <div className="grid grid-cols-2 gap-2">
        <F l="종목명"><In value={f.name} onChange={s("name")} placeholder="예: 이더리움" /></F>
        <F l="티커"><In value={f.ticker} onChange={s("ticker")} placeholder="ETH" /></F>
        <F l="시장"><Sel opts={MK} value={f.market} onChange={s("market")} /></F>
        <F l="상태"><Sel opts={STS} value={f.status} onChange={s("status")} /></F>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <F l="진입가"><In type="number" value={f.entry} onChange={s("entry")} /></F>
        <F l="목표가"><In type="number" value={f.target} onChange={s("target")} /></F>
        <F l="무효화가"><In type="number" value={f.stop} onChange={s("stop")} /></F>
      </div>
      <Btn off={!ok} onClick={() => { onAdd({ ...f, name: f.name.trim(), ticker: f.ticker.trim() || "-", entry: +f.entry, target: +f.target, stop: +f.stop, updated: now() }); setF(e0); }}>포지션 추가</Btn>
    </Panel>
  );
}

function ScForm({ onAdd }) {
  const e0 = { cat: "매크로", p: 60, title: "", sum: "", mt: "", at: "", hold: "" };
  const [f, setF] = useState(e0);
  const s = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const p = Math.min(95, Math.max(5, Number(f.p) || 60));
  const ok = f.title.trim() && f.mt.trim() && f.at.trim() && f.hold.trim();
  return (
    <Panel t="새 시나리오 작성">
      <div className="grid grid-cols-2 gap-2">
        <F l="카테고리"><Sel opts={CATS} value={f.cat} onChange={s("cat")} /></F>
        <F l="메인 확률(%)"><In type="number" value={f.p} onChange={s("p")} /></F>
      </div>
      <F l="제목"><In value={f.title} onChange={s("title")} /></F>
      <F l="한 줄 요약"><In value={f.sum} onChange={s("sum")} /></F>
      <F l="메인 시나리오"><Ta value={f.mt} onChange={s("mt")} /></F>
      <F l="대안 시나리오"><Ta value={f.at} onChange={s("at")} /></F>
      <F l="이해관계 고지 (필수): 작성 시점 보유 현황·매도 계획"><Ta value={f.hold} onChange={s("hold")} placeholder="예: BTC 현물 보유 중, 무효화 가격 이탈 시 정리 예정" /></F>
      <Btn off={!ok} onClick={() => { onAdd({ cat: f.cat, date: now(), hold: f.hold.trim(), title: f.title.trim(), sum: f.sum.trim(), main: { t: f.mt.trim(), p }, alt: { t: f.at.trim(), p: 100 - p } }); setF(e0); }}>시나리오 발행</Btn>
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

function PosCard({ p, admin, onDel, onUpd }) {
  const c = ST[p.status], cur = p.market === "국내주식" ? "₩" : "$", f = (v) => cur + Number(v).toLocaleString();
  const risk = p.entry - p.stop;
  return (
    <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: LINE }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold truncate">{p.name}</div>
          <div className="flex items-center gap-2 mt-1 text-xs text-gray-500"><span className="font-mono text-gray-400">{p.ticker}</span><span>{p.market}</span>{p.sample && <span>샘플</span>}</div>
        </div>
        <span className="text-xs px-2 py-0.5 rounded-full whitespace-nowrap" style={{ color: c, background: c + "1A", border: `1px solid ${c}66` }}>{p.status}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
        <Cell l="진입가" v={f(p.entry)} />
        <Cell l="목표가" v={f(p.target)} s={pc(p.target, p.entry)} c={G} />
        <Cell l="무효화" v={f(p.stop)} s={pc(p.stop, p.entry)} c={R} />
      </div>
      <div className="flex items-center justify-between mt-3 text-xs text-gray-500">
        <span>손익비 <span className="font-mono text-gray-300">1:{risk > 0 ? ((p.target - p.entry) / risk).toFixed(1) : "-"}</span></span>
        <span className="font-mono">업데이트 {p.updated || "기록 없음"}</span>
      </div>
      {admin && (
        <div className="flex items-center gap-2 mt-2">
          <div className="flex-1"><Sel opts={STS} value={p.status} onChange={(e) => onUpd({ status: e.target.value, updated: now() })} /></div>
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

export default function App() {
  const [d, setD] = useState(SEED);
  const [admin, setAdmin] = useState(false);
  const [cat, setCat] = useState("전체");
  const [open, setOpen] = useState(null);
  const [em, setEm] = useState("");
  const [ok, setOk] = useState(null);
  const [agree, setAgree] = useState(false);
  const [pv, setPv] = useState(false);
  const ready = useRef(false);

  useEffect(() => { store.load().then((v) => { if (v && v.pos && v.sc) setD(v); ready.current = true; }); }, []);
  useEffect(() => { if (ready.current) store.save(d); }, [d]);

  const add = (k) => (x) => setD((s) => ({ ...s, [k]: [{ ...x, id: Date.now() }, ...s[k]] }));
  const del = (k, id) => setD((s) => ({ ...s, [k]: s[k].filter((x) => x.id !== id) }));
  const upd = (id, patch) => setD((s) => ({ ...s, pos: s.pos.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));
  // 뉴스레터: CFG.nl.live가 false면 저장·발송 없이 화면만 동작합니다
  const sub = () => {
    if (!/^\S+@\S+\.\S+$/.test(em.trim())) return setOk(false);
    if (!agree) return setOk("agree");
    // TODO: 구독 서비스(스티비 등) API 호출. 개인정보(agree) 동의 여부와 동의 시각을 함께 저장하세요
    setOk(CFG.nl.live ? true : "demo");
    if (CFG.nl.live) setEm("");
  };
  const vis = (x) => !(CFG.live && x.sample);
  const pos = d.pos.filter(vis);
  const list = d.sc.filter((s) => vis(s) && (cat === "전체" || s.cat === cat));

  return (
    <div className="min-h-screen text-gray-200" style={{ background: BG }}>
      <header className="sticky top-0 z-20 border-b" style={{ background: BG + "EB", borderColor: LINE }}>
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2 font-mono font-bold">
            <Terminal size={18} color={G} />{CFG.name}<span className="animate-pulse text-xs" style={{ color: G }}>●</span>
          </div>
          <button onClick={() => setAdmin(!admin)} className="flex items-center gap-1.5 text-xs rounded-full px-3 py-1.5 border"
            style={admin ? { color: G, borderColor: G, background: G + "1A" } : { color: "#9CA3AF", borderColor: LINE }}>
            {admin ? <Unlock size={14} /> : <Lock size={14} />}관리자 모드 {admin ? "ON" : "OFF"}
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pb-6">
        {admin && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs border" style={{ borderColor: G + "55", background: G + "0D", color: G }}>
            <span>편집 모드: 추가·삭제한 내용은 자동 저장됩니다</span>
            <button onClick={() => setD(SEED)} className="flex items-center gap-1 text-gray-300 shrink-0"><RotateCcw size={12} />샘플로 초기화</button>
          </div>
        )}

        <section className="py-8 flex flex-col md:flex-row gap-6 md:items-center md:justify-between">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 shrink-0 rounded-full flex items-center justify-center text-xl font-bold font-mono" style={{ background: G + "1A", border: `1px solid ${G}`, color: G }}>{CFG.name[0]}</div>
            <div>
              <h1 className="text-xl font-bold">{CFG.name}</h1>
              <p className="text-sm text-gray-400 mt-1 leading-relaxed">{CFG.bio}</p>
            </div>
          </div>
          <div className="md:w-80 rounded-xl border p-4" style={{ background: CARD, borderColor: LINE }}>
            <div className="flex items-center gap-1.5 text-sm font-semibold"><Mail size={15} color={G} />주간 뉴스레터</div>
            <p className="text-xs text-gray-500 mt-1">매주 포지션 변경과 다음 주 시나리오를 보내드립니다.</p>
            <div className="flex gap-2 mt-3">
              <input value={em} onChange={(e) => { setEm(e.target.value); setOk(null); }} onKeyDown={(e) => e.key === "Enter" && sub()} placeholder="이메일 주소" inputMode="email"
                style={bgI} className="min-w-0 flex-1 rounded-md border border-gray-700 px-3 py-2 text-sm text-gray-100 outline-none focus:border-emerald-400" />
              <button onClick={sub} className="shrink-0 rounded-md px-4 text-sm font-bold" style={{ background: G, color: "#04110B" }}>구독</button>
            </div>
            <label className="flex items-start gap-2 mt-3 text-xs text-gray-400 leading-relaxed">
              <input type="checkbox" checked={agree} onChange={(e) => { setAgree(e.target.checked); setOk(null); }} className="mt-0.5 shrink-0" />
              <span>(필수) 개인정보 수집·이용 동의: 이메일 주소를 뉴스레터 발송 목적으로 수집하며 구독 해지 시까지 보관합니다. 동의를 거부할 수 있으나 구독이 제한됩니다.</span>
            </label>
            <button onClick={() => { setPv(true); setTimeout(() => document.getElementById("privacy")?.scrollIntoView({ behavior: "smooth" }), 60); }} className="mt-2 text-xs underline text-gray-300">개인정보 처리방침 보기</button>
            {ok !== null && <p className="text-xs mt-2" style={{ color: ok === true ? G : ok === "demo" ? "#FBBF24" : R }}>{{ true: "구독 신청이 접수되었습니다.", demo: "데모 화면입니다. 구독 서비스가 연결되지 않아 이메일은 저장되지 않았습니다.", agree: "개인정보 수집·이용에 동의해 주세요.", false: "이메일 형식을 확인해 주세요." }[ok]}</p>}
          </div>
        </section>

        <Sec t="현재 포지션 & 핵심 타점 현황" sub={CFG.live ? "각 카드에 표시된 업데이트 시각 기준의 개인 포지션입니다." : "샘플 데이터입니다. 관리자 모드에서 직접 수정해 보세요."}>
          {admin && <PosForm onAdd={add("pos")} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pos.map((p) => <PosCard key={p.id} p={p} admin={admin} onDel={() => del("pos", p.id)} onUpd={(x) => upd(p.id, x)} />)}
          </div>
          {!pos.length && <p className="text-sm text-gray-500">등록된 포지션이 없습니다. 관리자 모드에서 추가하세요.</p>}
        </Sec>


        <Sec t="최신 시나리오 브리핑" sub="제목을 누르면 메인 시나리오와 대안 시나리오를 비교할 수 있습니다.">
          {admin && <ScForm onAdd={add("sc")} />}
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
                        <span className="font-mono text-gray-500">{s.date}</span>{s.sample && <span className="text-gray-500">샘플</span>}
                      </div>
                      <div className="font-semibold leading-snug">{s.title}</div>
                      {s.sum && <p className="text-sm text-gray-400 mt-1">{s.sum}</p>}
                    </div>
                    <ChevronDown size={18} className={"shrink-0 mt-1 text-gray-500 transition-transform " + (o ? "rotate-180" : "")} />
                  </button>
                  {o && (
                    <div className="px-4 pb-4 grid md:grid-cols-2 gap-3">
                      <Case c={G} t="메인 시나리오" x={s.main} />
                      <Case c={R} t="대안 시나리오" x={s.alt} />
                      <div className="md:col-span-2 rounded-lg p-3 border text-xs leading-relaxed" style={{ borderColor: "#FBBF2455", background: "#FBBF240D", color: "#E5E7EB" }}>
                        <b style={{ color: "#FBBF24" }}>이해관계 고지</b> {s.hold || "작성 시점의 보유 현황과 매도 계획이 기재되지 않은 글입니다."}
                      </div>
                      {admin && <button onClick={() => del("sc", s.id)} className="md:col-span-2 flex items-center justify-center gap-1.5 text-xs text-gray-400 hover:text-red-400 py-1"><Trash2 size={13} />이 시나리오 삭제</button>}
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
          <p>이 사이트의 모든 내용은 정보 제공과 개인 기록을 위한 것이며, 특정 자산의 매수·매도를 권유하지 않습니다. 개별 투자 상담이나 1:1 자문은 제공하지 않습니다. 표시된 가격과 시나리오는 작성자 개인의 의견이며 실제 결과와 다를 수 있고, 수익을 보장하지 않습니다.{!CFG.live && " 현재 화면의 포지션과 시나리오는 샘플 데이터입니다."} 모든 투자 판단과 그 결과에 대한 책임은 투자자 본인에게 있습니다. 코인과 레버리지 상품은 원금 전액을 잃을 수 있습니다.</p>
          <p className="mt-2"><b className="text-gray-400">이해관계 고지</b> 운영자는 이 사이트에 기재된 자산을 보유하고 있을 수 있습니다. 각 시나리오에는 작성 시점의 보유 현황과 매도 계획을 함께 표시하고, 포지션이 바뀌면 업데이트 시각과 함께 갱신합니다.</p>
          {/* 처리방침은 구독 서비스 연결 후 실제 내용에 맞게 수정하고 전문가 검토를 받으세요 */}
          <details id="privacy" open={pv} onToggle={(e) => setPv(e.currentTarget.open)} className="mt-3">
            <summary className="cursor-pointer text-gray-400">개인정보 처리방침</summary>
            <div className="mt-2 space-y-1">
              <p>수집 항목: 이메일 주소 (뉴스레터 신청 시)</p>
              <p>수집·이용 목적: 뉴스레터 발송과 수신 거부 처리</p>
              <p>보유·이용 기간: 구독 해지 시까지 (해지 후 지체 없이 파기)</p>
              <p>처리 위탁: {CFG.nl.vendor} (뉴스레터 발송)</p>
              <p>정보주체의 권리: 열람·정정·삭제·처리정지를 요청할 수 있으며, 동의를 거부할 수 있습니다. 거부 시 구독이 제한됩니다.</p>
              <p>개인정보 보호책임자 및 문의: {CFG.contact}</p>
            </div>
          </details>
          <p className="mt-3 font-mono text-gray-600">© 2026 {CFG.name}</p>
        </footer>
      </main>
    </div>
  );
}
