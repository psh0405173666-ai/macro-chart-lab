import { useState } from "react";
import { Terminal } from "lucide-react";
import { supabase } from "../lib/supabase";
import { isAdmin } from "../lib/db";
import { G, R, BG, CARD, LINE, F, In, Btn } from "../lib/ui";

export default function Login() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const go = async () => {
    setBusy(true); setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (error) setErr("이메일 또는 비밀번호가 올바르지 않습니다.");
    else if (!(await isAdmin())) { await supabase.auth.signOut(); setErr("관리자 권한이 없는 계정입니다."); }
    setBusy(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: BG }}>
      <div className="w-full max-w-sm rounded-xl border p-6 space-y-3" style={{ background: CARD, borderColor: LINE }}>
        <div className="flex items-center gap-2 font-mono font-bold text-gray-200"><Terminal size={18} color={G} />관리자 로그인</div>
        <F l="이메일"><In type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" /></F>
        <F l="비밀번호"><In type="password" value={pw} onChange={(e) => setPw(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} autoComplete="current-password" /></F>
        {err && <p className="text-xs" style={{ color: R }}>{err}</p>}
        <Btn off={busy || !email || !pw} onClick={go}>로그인</Btn>
        <a href="/" className="block text-center text-xs text-gray-500">사이트로 돌아가기</a>
      </div>
    </div>
  );
}
