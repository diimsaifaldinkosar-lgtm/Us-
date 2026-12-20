 "use client";
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AppShell } from "@/components/AppShell";
type Message = {id:string; user_id:string; content:string|null; created_at:string; edited_at:string|null; type:string; file_path:string|null;};
export default function ChatPage() {
  const supabase = createClient();
  const [userId,setUserId] = useState("");
  const [messages,setMessages] = useState<Message[]>([]);
  const [text,setText] = useState("");
  const [loading,setLoading] = useState(true);
  const [file,setFile] = useState<File|null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(()=>{ let channel:any;
    (async()=>{
      const {data:{user}}=await supabase.auth.getUser();
      if(!user){window.location.href="/login";return;}
      setUserId(user.id);
      const {data}=await supabase.from("messages").select("*").order("created_at",{ascending:true}).limit(300);
      setMessages(data||[]); setLoading(false);
      channel=supabase.channel("private-chat").on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},payload=>{
        setMessages(old=>old.some(m=>m.id===payload.new.id)?old:[...old,payload.new as Message]);
      }).on("postgres_changes",{event:"UPDATE",schema:"public",table:"messages"},payload=>{
        setMessages(old=>old.map(m=>m.id===payload.new.id?payload.new as Message:m));
      }).on("postgres_changes",{event:"DELETE",schema:"public",table:"messages"},payload=>{
        setMessages(old=>old.filter(m=>m.id!==payload.old.id));
      }).subscribe();
    })();
    return ()=>{if(channel)supabase.removeChannel(channel)};
  },[]);
  useEffect(()=>{bottom.current?.scrollIntoView({behavior:"smooth"});},[messages]);
  async function send(e:React.FormEvent){
    e.preventDefault(); if(!text.trim()&&!file)return;
    let file_path:string|null=null; let type="text";
    if(file){
      const ext=file.name.split(".").pop()||"bin"; const path=`${userId}/${crypto.randomUUID()}.${ext}`;
      const up=await supabase.storage.from("chat-files").upload(path,file);
      if(up.error){alert(up.error.message);return;} file_path=path; type=file.type.startsWith("image/")?"image":file.type.startsWith("video/")?"video":file.type.startsWith("audio/")?"audio":"file";
    }
    const {error}=await supabase.from("messages").insert({user_id:userId,content:text.trim()||null,type,file_path});
    if(error)alert(error.message); else {setText("");setFile(null);}
  }
  async function edit(m:Message){const next=prompt("تعديل الرسالة",m.content||"");if(next===null)return;const {error}=await supabase.from("messages").update({content:next,edited_at:new Date().toISOString()}).eq("id",m.id).eq("user_id",userId);if(error)alert(error.message);}
  async function remove(m:Message){if(!confirm("حذف الرسالة؟"))return;const {error}=await supabase.from("messages").delete().eq("id",m.id).eq("user_id",userId);if(error)alert(error.message);}
  return <AppShell active="Chat"><section className="chat-wrap">
    <header className="chat-head"><div className="avatar">♡</div><div><b>Our Chat</b><small>مساحتكما الخاصة</small></div><span className="online-dot"/> </header>
    <div className="messages">{loading?<p className="muted center">تحميل المحادثة...</p>:messages.length===0?<div className="empty"><span>♡</span><b>بداية حكايتكما</b><p>أرسلي أول رسالة!</p></div>:messages.map(m=><div key={m.id} className={`message ${m.user_id===userId?"mine":"theirs"}`}><div>{m.content}{m.file_path&&<FilePreview path={m.file_path} type={m.type}/>}</div><small>{new Date(m.created_at).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})}{m.edited_at?" · تم التعديل":""}</small>{m.user_id===userId&&<div className="msg-actions"><button onClick={()=>edit(m)}>تعديل</button><button onClick={()=>remove(m)}>حذف</button></div>}</div>)}<div ref={bottom}/></div>
    <form className="composer" onSubmit={send}><label className="attach">＋<input type="file" accept="image/*,video/*,audio/*" onChange={e=>setFile(e.target.files?.[0]||null)} hidden/></label><input value={text} onChange={e=>setText(e.target.value)} placeholder={file?file.name:"اكتبي رسالة..."} /><button className="send" disabled={!text.trim()&&!file}>➤</button></form>
  </section></AppShell>;
}
function FilePreview({path,type}:{path:string;type:string}){
 const [url,setUrl]=useState("");
 useEffect(()=>{createClient().storage.from("chat-files").createSignedUrl(path,3600).then(({data})=>setUrl(data?.signedUrl||""));},[path]);
 if(!url)return <p className="tiny">ملف مرفق</p>;
 if(type==="image")return <img className="chat-image" src={url} alt="attachment"/>;
 if(type==="video")return <video className="chat-image" controls src={url}/>;
 if(type==="audio")return <audio controls src={url}/>;
 return <a href={url} target="_blank">فتح الملف المرفق</a>;
}