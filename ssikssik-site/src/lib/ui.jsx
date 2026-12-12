import { Plus } from "lucide-react";

export const G = "#00FF9D", R = "#FF3B5C", BG = "#0B0F19", CARD = "#111827", LINE = "#1F2937";
export const inp = "mt-1 w-full rounded-md border border-gray-700 px-2 py-1.5 text-sm text-gray-100 outline-none focus:border-emerald-400";
export const bgI = { background: "#070A12" };
export const F = ({ l, children }) => <label className="block text-xs text-gray-400">{l}{children}</label>;
export const In = (p) => <input {...p} style={bgI} className={inp} />;
export const Sel = ({ opts, ...p }) => <select {...p} style={bgI} className={inp}>{opts.map((o) => <option key={o}>{o}</option>)}</select>;
export const Ta = (p) => <textarea rows={2} {...p} style={bgI} className={inp} />;
export const Btn = ({ off, ...p }) => <button {...p} disabled={off} className="w-full rounded-md py-2 text-sm font-bold flex items-center justify-center gap-1.5" style={{ background: G, color: "#04110B", opacity: off ? 0.4 : 1 }} />;
export const Panel = ({ t, children }) => (
  <div className="rounded-xl border border-dashed p-4 mb-4 space-y-2" style={{ borderColor: G + "66", background: G + "08" }}>
    <div className="text-sm font-semibold flex items-center gap-1.5" style={{ color: G }}><Plus size={14} />{t}</div>
    {children}
  </div>
);
export const Sec = ({ t, sub, children }) => (
  <section className="mt-10">
    <h2 className="text-lg font-bold flex items-center gap-2"><span className="font-mono" style={{ color: G }}>&gt;</span>{t}</h2>
    {sub && <p className="text-xs text-gray-500 mt-1 mb-3">{sub}</p>}
    {!sub && <div className="mb-3" />}
    {children}
  </section>
);
