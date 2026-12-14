import { useState, useEffect } from "react";
import { LINE } from "../lib/ui";
import { imageUrl } from "../lib/db";

// 관리자 폼의 첨부 미리보기 썸네일
export const Thumb = ({ src, onRemove }) => (
  <div className="relative w-16 h-16 rounded-md overflow-hidden border" style={{ borderColor: LINE }}>
    <img src={src} alt="" className="w-full h-full object-cover" />
    <button onClick={onRemove} aria-label="이미지 제거" className="absolute top-0 right-0 bg-black text-white text-xs px-1.5 py-0.5">×</button>
  </div>
);

// 시나리오 본문의 첨부 이미지: 원본 비율 그대로 보여 주고, 누르면 크게 보기(이전/다음, 키보드 ←→, Esc 지원)
export default function Gallery({ paths, title }) {
  const [z, setZ] = useState(null); // 크게 보고 있는 이미지 번호
  const n = paths.length;

  useEffect(() => {
    if (z === null) return;
    const k = (e) => {
      if (e.key === "Escape") setZ(null);
      if (e.key === "ArrowRight") setZ((z + 1) % n);
      if (e.key === "ArrowLeft") setZ((z - 1 + n) % n);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [z, n]);

  const go = (d) => (e) => { e.stopPropagation(); setZ((z + d + n) % n); };
  const cols = n > 4 ? "sm:grid-cols-2 lg:grid-cols-3" : n > 1 ? "sm:grid-cols-2" : "";

  return (
    <>
      <div className={"md:col-span-2 grid gap-2 grid-cols-1 " + cols}>
        {paths.map((p, i) => (
          <button key={p} onClick={() => setZ(i)} className="rounded-lg overflow-hidden border cursor-zoom-in" style={{ borderColor: LINE }}>
            <img src={imageUrl(p)} alt={`${title} 첨부 이미지 ${i + 1}`} loading="lazy" className="block w-full h-auto" />
          </button>
        ))}
      </div>
      {z !== null && (
        <div onClick={() => setZ(null)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 cursor-zoom-out">
          <img src={imageUrl(paths[z])} alt={`${title} 첨부 이미지 ${z + 1} (확대)`} className="max-w-full max-h-full object-contain" />
          {n > 1 && (
            <>
              <button onClick={go(-1)} aria-label="이전 이미지" className="absolute left-1 top-1/2 -translate-y-1/2 px-3 py-4 text-3xl text-white">‹</button>
              <button onClick={go(1)} aria-label="다음 이미지" className="absolute right-1 top-1/2 -translate-y-1/2 px-3 py-4 text-3xl text-white">›</button>
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs text-gray-300">{z + 1} / {n}</span>
            </>
          )}
        </div>
      )}
    </>
  );
}
