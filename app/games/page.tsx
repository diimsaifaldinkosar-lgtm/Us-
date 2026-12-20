 "use client";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
export default function Games(){
 const [cells,setCells]=useState<string[]>(Array(9).fill("")); const [turn,setTurn]=useState("X");
 const [answer,setAnswer]=useState("");
 const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
 const winner=wins.map(([a,b,c])=>cells[a]&&cells[a]===cells[b]&&cells[a]===cells[c]?cells[a]:"").find(Boolean);
 function play(i:number){if(cells[i]||winner)return;const next=[...cells];next[i]=turn;setCells(next);setTurn(turn==="X"?"O":"X");}
 const questions=["ما أكثر ذكرى تضحكك بيننا؟","لو سافرنا الآن، إلى أين نذهب؟","ما الشيء الذي يذكرك بي؟","ما أكثر صفة تحبينها فيّ؟"];
 const [q,setQ]=useState(0);
 return <AppShell active="Mini Games"><div className="page"><h2>Mini Games <span>♡</span></h2><p className="muted">وقت اللعب معًا!</p>
 <div className="panel"><h3>⭕ XO</h3><p className="muted">X و O — تبادلا الأدوار على الجهاز أو أثناء مكالمة.</p><div className="xo">{cells.map((v,i)=><button key={i} onClick={()=>play(i)}>{v}</button>)}</div><b>{winner?`الفائزة: ${winner}`:cells.every(Boolean)?"تعادل!":`دور ${turn}`}</b><button className="secondary" onClick={()=>{setCells(Array(9).fill(""));setTurn("X")}}>إعادة اللعب</button></div>
 <div className="panel"><h3>💌 سؤال بينكما</h3><p>{questions[q]}</p><textarea value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="اكتبي إجابتك..." /><button className="primary" onClick={()=>{setQ((q+1)%questions.length);setAnswer("")}}>السؤال التالي</button></div>
 <div className="panel"><h3>✨ Guess the Emoji</h3><p className="emoji-puzzle">👭 🌙 💬 💗</p><p className="muted">خمنوا العبارة التي تصف هذه الرموز!</p></div>
 </div></AppShell>;
}