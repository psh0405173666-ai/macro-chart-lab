import { Eye, EyeOff } from "lucide-react";
import { CARD, LINE, Sec } from "../lib/ui";

const TC = { 금리: "#FBBF24", 셧다운: "#FF3B5C", 매크로: "#A78BFA" };

// 자동 수집된 헤드라인(제목+원문 링크만). 관리자는 숨김/보이기 가능
export default function News({ rows, admin, onHide }) {
  const list = rows.filter((n) => admin || !n.hidden).slice(0, 8);
  if (!list.length && !admin) return null;
  return (
    <Sec t="주요 매크로 뉴스" sub="금리·셧다운 등 키워드로 자동 수집한 헤드라인입니다. 제목과 링크만 가져오며(수집: GDELT), 정확한 내용은 원문에서 확인하세요.">
      <div className="space-y-2">
        {list.map((n) => {
          const c = TC[n.topic] || "#9CA3AF";
          return (
            <div key={n.id} className="flex items-start gap-3 rounded-xl border p-3" style={{ background: CARD, borderColor: LINE, opacity: n.hidden ? 0.5 : 1 }}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs mb-1">
                  <span className="px-2 py-0.5 rounded shrink-0" style={{ color: c, background: c + "1A" }}>{n.topic}</span>
                  <span className="text-gray-500 truncate">{n.source}</span>
                  <span className="font-mono text-gray-500 shrink-0">{n.date}</span>
                </div>
                <a href={/^https?:\/\//i.test(n.url) ? n.url : "#"} target="_blank" rel="noopener noreferrer nofollow" className="text-sm font-medium leading-snug hover:underline">{n.title}</a>
              </div>
              {admin && <button onClick={() => onHide(n)} aria-label={n.hidden ? "보이기" : "숨기기"} className="shrink-0 p-1.5 text-gray-500 hover:text-white">{n.hidden ? <Eye size={15} /> : <EyeOff size={15} />}</button>}
            </div>
          );
        })}
        {!list.length && <p className="text-sm text-gray-500">아직 수집된 뉴스가 없습니다.</p>}
      </div>
    </Sec>
  );
}
