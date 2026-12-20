 "use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
export default function Login() {
  const [mode,setMode] = useState<"in"|"up">("in");
  const [username,setUsername] = useState("");
  const [password,setPassword] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    const supabase = createClient();
    const email = `${username.trim().toLowerCase()}@betweenus.app`;
    const result = mode === "up"
      ? await supabase.auth.signUp({email,password})
      : await supabase.auth.signInWithPassword({email,password});
    if (result.error) setError(result.error.message);
    else if (mode === "up" && !result.data.session) setError("تم إنشاء الحساب. عطّلي تأكيد البريد في إعدادات Supabase أو أكملي تأكيد الحساب.");
    else window.location.href = "/chat";
    setBusy(false);
  }
  return <main className="auth-screen"><div className="auth-card">
    <div className="sparkle">✦　♡　✦</div><h1>Between Us</h1><p className="muted">A little world for two</p>
    <div className="tabs"><button className={mode==="in"?"active":""} onClick={()=>setMode("in")}>تسجيل الدخول</button><button className={mode==="up"?"active":""} onClick={()=>setMode("up")}>إنشاء حساب</button></div>
    <form onSubmit={submit}><label>اسم المستخدم<input required minLength={3} value={username} onChange={e=>setUsername(e.target.value)} placeholder="yourname" autoComplete="username"/></label>
    <label>كلمة المرور<input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="8 أحرف على الأقل" autoComplete={mode==="in"?"current-password":"new-password"}/></label>
    {error && <p className="error">{error}</p>}<button className="primary" disabled={busy}>{busy?"...":"♡ متابعة"}</button></form>
    <p className="tiny">هذا الموقع خاص. لا تشاركي بيانات الدخول مع أي شخص.</p>
  </div></main>;
}