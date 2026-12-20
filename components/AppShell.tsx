 "use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, Heart, CalendarDays, Palette, Camera, Gamepad2, Music, Settings, LogOut, ListChecks } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
const nav=[["Chat","/chat",MessageCircle],["Our Space","/our-space",Heart],["Calendar","/calendar",CalendarDays],["Drawing Room","/drawing",Palette],["Memories","/memories",Camera],["Wishlist","/our-space",ListChecks],["Mini Games","/games",Gamepad2],["Our Song","/our-space",Music],["Settings","/settings",Settings]] as const;
export function AppShell({children,active}:{children:React.ReactNode;active:string}){
 const path=usePathname();
 async function logout(){await createClient().auth.signOut();window.location.href="/login";}
 return <main className="app-shell"><header className="topbar"><Link href="/chat" className="brand">Between Us <span>♡</span></Link><button className="logout" onClick={logout} aria-label="تسجيل الخروج"><LogOut size={18}/></button></header><div className="content">{children}</div><nav className="bottom-nav">{nav.slice(0,5).map(([name,href,Icon])=><Link key={name} href={href} className={active===name?"selected":""}><Icon size={19}/><small>{name==="Drawing Room"?"Draw":name==="Our Space"?"Space":name}</small></Link>)}</nav><nav className="more-nav">{nav.slice(5).map(([name,href,Icon])=><Link key={name} href={href} className={active===name?"selected":""}><Icon size={17}/><small>{name}</small></Link>)}</nav></main>;
}