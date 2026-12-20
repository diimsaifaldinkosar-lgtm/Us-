 "use client";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
export default function Space(){
 const [wish,setWish]=useState("");const [items,setItems]=useState<string[]>([]);
 const [song,setSong]=useState("");
 return <AppShell active="Our Space"><div className="page"><h2>Our Space ♡</h2>
 <div className="panel"><h3>♡ اشتقت إليكِ</h3><p className="muted">أرسلي لصديقتك لمسة اشتياق.</p><button className="primary" onClick={()=>alert("ميزة الإشعار تحتاج إعداد حساب الطرف الآخر وربط الإشعارات.")}>أشتقت إليكِ 💗</button></div>
 <div className="panel"><h3>✦ Our Wishlist</h3><form onSubmit={e=>{e.preventDefault();if(wish.trim())setItems([...items,wish.trim()]);setWish("")}}><input value={wish} onChange={e=>setWish(e.target.value)} placeholder="أمنية جديدة..."/><button className="primary">إضافة</button></form>{items.map((x,i)=><p key={i}>♡ {x}</p>)}</div>
 <div className="panel"><h3>♫ Our Song</h3><input value={song} onChange={e=>setSong(e.target.value)} placeholder="رابط أغنيتكما (YouTube أو Spotify)"/>{song&&<a href={song} target="_blank" rel="noreferrer">فتح الأغنية ↗</a>}</div>
 </div></AppShell>;
}