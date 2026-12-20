
"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";

type GameState = {
  cells: string[];
  turn: string;
};

const initialGame: GameState = {
  cells: Array(9).fill(""),
  turn: "X",
};

export default function Games() {
  const [cells, setCells] = useState<string[]>(Array(9).fill(""));
  const [turn, setTurn] = useState("X");
  const [answer, setAnswer] = useState("");
  const [q, setQ] = useState(0);
  const [status, setStatus] = useState("جارٍ الاتصال باللعبة...");
  const [loading, setLoading] = useState(true);

  const wins = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  const winner = wins
    .map(([a, b, c]) =>
      cells[a] && cells[a] === cells[b] && cells[a] === cells[c]
        ? cells[a]
        : ""
    )
    .find(Boolean);

  const questions = [
    "ما أكثر ذكرى تضحكك بيننا؟",
    "لو سافرنا الآن، إلى أين نذهب؟",
    "ما الشيء الذي يذكرك بي؟",
    "ما أكثر صفة تحبينها فيّ؟",
  ];

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function loadGame() {
      const { data, error } = await supabase
        .from("shared_data")
        .select("data")
        .eq("id", "xo_game")
        .maybeSingle();

      if (!active) return;

      if (error) {
        setStatus("تعذر تحميل اللعبة: " + error.message);
        setLoading(false);
        return;
      }

      if (data?.data) {
        const game = data.data as GameState;
        if (Array.isArray(game.cells) && game.cells.length === 9) {
          setCells(game.cells);
          setTurn(game.turn === "O" ? "O" : "X");
        }
      }

      setStatus("اللعبة متصلة بينكما ❤️");
      setLoading(false);
    }

    const channel = supabase
      .channel("xo-game-live")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shared_data",
          filter: "id=eq.xo_game",
        },
        (payload) => {
          const row = payload.new as { data?: GameState };
          if (row.data && Array.isArray(row.data.cells)) {
            setCells(row.data.cells);
            setTurn(row.data.turn === "O" ? "O" : "X");
            setStatus("اللعبة متصلة بينكما ❤️");
          }
        }
      )
      .subscribe((state) => {
        if (state === "SUBSCRIBED") {
          setStatus("اللعبة متصلة بينكما ❤️");
        }
        if (state === "CHANNEL_ERROR") {
          setStatus("حدث خطأ في الاتصال المباشر.");
        }
      });

    loadGame();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  async function saveGame(next: GameState) {
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("shared_data")
      .upsert({
        id: "xo_game",
        data: next,
        updated_by: userData.user?.id ?? null,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      setStatus("تعذر حفظ الحركة: " + error.message);
    }
  }

  function play(i: number) {
    if (loading || cells[i] || winner || cells.every(Boolean)) return;

    const next = [...cells];
    next[i] = turn;

    const nextTurn = turn === "X" ? "O" : "X";

    setCells(next);
    setTurn(nextTurn);

    saveGame({
      cells: next,
      turn: nextTurn,
    });
  }

  function resetGame() {
    if (loading) return;

    setCells(Array(9).fill(""));
    setTurn("X");
    saveGame(initialGame);
  }

  return (
    <AppShell active="Mini Games">
      <div className="page">
        <h2>Mini Games <span>♡</span></h2>
        <p className="muted">وقت اللعب معًا!</p>

        <div className="panel">
          <h3>⭕ XO</h3>
          <p className="muted">
            العبا معًا من هاتفين مختلفين!
          </p>

          <p className="muted">{status}</p>

          <div className="xo">
            {cells.map((v, i) => (
              <button key={i} onClick={() => play(i)}>
                {v}
              </button>
            ))}
          </div>

          <b>
            {winner
              ? `الفائزة: ${winner}`
              : cells.every(Boolean)
                ? "تعادل!"
                : `دور ${turn}`}
          </b>

          <button
            className="secondary"
            onClick={resetGame}
            disabled={loading}
          >
            إعادة اللعب
          </button>
        </div>

        <div className="panel">
          <h3>💌 سؤال بينكما</h3>
          <p>{questions[q]}</p>
          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="اكتبي إجابتك..."
          />
          <button
            className="primary"
            onClick={() => {
              setQ((q + 1) % questions.length);
              setAnswer("");
            }}
          >
            السؤال التالي
          </button>
        </div>

        <div className="panel">
          <h3>✨ Guess the Emoji</h3>
          <p className="emoji-puzzle">👭 🌙 💬 💗</p>
          <p className="muted">
            خمنوا العبارة التي تصف هذه الرموز!
          </p>
        </div>
      </div>
    </AppShell>
  );
}
