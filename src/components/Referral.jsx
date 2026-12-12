import { useState } from "react";
import { Gift, Pencil, Trash2 } from "lucide-react";
import { G, CARD, LINE, F, In, Btn, Panel } from "../lib/ui";

// 방문자에게 보이는 배너: DB에서 active + FIU 확인(fiu_checked)된 링크만 내려옵니다
export function Banner({ r }) {
  return (
    <a href={/^https:\/\//i.test(r.url) ? r.url : "#"} target="_blank" rel="sponsored noopener noreferrer" className="mt-10 flex items-center gap-3 rounded-xl border p-4"
      style={{ borderColor: G + "55", background: `linear-gradient(90deg, ${G}1F, ${CARD} 75%)` }}>
      <div className="shrink-0 w-10 h-10 rounded-lg flex items-center justify-center" style={{ background: G + "22" }}><Gift size={20} color={G} /></div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold flex items-center gap-2">
          <span className="text-xs px-1.5 py-0.5 rounded font-bold shrink-0" style={{ background: "#FBBF24", color: "#1F1300" }}>광고</span>
          <span className="truncate">{r.exchange} {r.title}</span>
        </div>
        <div className="text-xs text-gray-400 mt-0.5">{r.description}{r.code && <> 추천 코드 <b className="font-mono" style={{ color: G }}>{r.code}</b></>}</div>
        <div className="text-xs text-gray-300 mt-1">이 링크는 제휴(레퍼럴) 광고이며, 가입 시 운영자가 수수료를 지급받습니다.</div>
      </div>
      <span className="shrink-0 text-xs font-bold rounded-md px-3 py-2" style={{ background: G, color: "#04110B" }}>혜택 받기</span>
    </a>
  );
}

// 관리자 전용: 레퍼럴 링크 등록·수정·삭제
export function ReferralAdmin({ rows, onSave, onDel }) {
  const e0 = { exchange: "", title: "수수료 페이백", description: "", code: "", url: "", fiu_checked: false, active: false };
  const [f, setF] = useState(e0);
  const [id, setId] = useState(null);
  const s = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = f.exchange.trim() && /^https:\/\//i.test(f.url.trim()) && (!f.active || f.fiu_checked);
  const reset = () => { setF(e0); setId(null); };
  return (
    <Panel t="레퍼럴 링크 관리">
      <p className="text-xs text-gray-400 leading-relaxed">FIU 신고 사업자임을 kofiu.go.kr에서 확인한 국내 거래소만 등록하세요. 확인 체크 없이는 노출할 수 없고, 노출되면 "광고" 표시와 수수료 고지가 자동으로 붙습니다. 여러 개를 노출로 두면 가장 최근 1개만 보입니다.</p>
      {rows.map((r) => (
        <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs" style={{ borderColor: LINE, background: CARD }}>
          <span className="min-w-0 truncate">{r.exchange} <span className="text-gray-500">{r.active && r.fiu_checked ? "노출 중" : "숨김"}</span></span>
          <span className="shrink-0 flex">
            <button onClick={() => { setId(r.id); setF({ exchange: r.exchange, title: r.title, description: r.description, code: r.code, url: r.url, fiu_checked: r.fiu_checked, active: r.active }); }} className="p-1.5 text-gray-400 hover:text-white" aria-label="수정"><Pencil size={14} /></button>
            <button onClick={() => onDel(r.id)} className="p-1.5 text-gray-400 hover:text-red-400" aria-label="삭제"><Trash2 size={14} /></button>
          </span>
        </div>
      ))}
      <div className="grid grid-cols-2 gap-2">
        <F l="거래소명"><In value={f.exchange} onChange={s("exchange")} /></F>
        <F l="추천 코드 (선택)"><In value={f.code} onChange={s("code")} /></F>
      </div>
      <F l="링크 (https://로 시작)"><In value={f.url} onChange={s("url")} placeholder="https://" /></F>
      <F l="제목"><In value={f.title} onChange={s("title")} /></F>
      <F l="설명"><In value={f.description} onChange={s("description")} placeholder="예: 가입 시 거래 수수료 일부 환급" /></F>
      <label className="flex items-start gap-2 text-xs text-gray-300"><input type="checkbox" checked={f.fiu_checked} onChange={(e) => setF({ ...f, fiu_checked: e.target.checked })} className="mt-0.5" />FIU 신고 사업자임을 직접 확인했습니다</label>
      <label className="flex items-center gap-2 text-xs text-gray-300"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />사이트에 노출</label>
      <Btn off={!ok} onClick={async () => { if (await onSave({ ...f, exchange: f.exchange.trim(), url: f.url.trim() }, id)) reset(); }}>{id ? "수정 저장" : "링크 추가"}</Btn>
      {id && <button onClick={reset} className="w-full text-xs text-gray-400 py-1">수정 취소</button>}
    </Panel>
  );
}
