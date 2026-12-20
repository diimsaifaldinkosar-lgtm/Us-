

"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";

type Question = {
  id: string;
  text: string;
  asked_by: string;
  answer: string;
  answered_by: string;
  created_at: string;
};

export default function QuestionsPage() {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [question, setQuestion] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [userId, setUserId] = useState("");
  const [status, setStatus] = useState("جارٍ تحميل الأسئلة...");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function loadQuestions() {
      const { data: userData } = await supabase.auth.getUser();

      if (!active) return;

      if (!userData.user) {
        setStatus("يرجى تسجيل الدخول أولًا.");
        setLoading(false);
        return;
      }

      setUserId(userData.user.id);

      const { data, error } = await supabase
        .from("shared_data")
        .select("data")
        .eq("id", "our_questions")
        .maybeSingle();

      if (!active) return;

      if (error) {
        setStatus("تعذر تحميل الأسئلة: " + error.message);
      } else {
        const saved = data?.data as { questions?: Question[] } | null;
        setQuestions(
          Array.isArray(saved?.questions) ? saved.questions : []
        );
        setStatus("مساحتكما الخاصة للأسئلة ❤️");
      }

      setLoading(false);
    }

    const channel = supabase
      .channel("our-questions-live")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shared_data",
          filter: "id=eq.our_questions",
        },
        (payload) => {
          const row = payload.new as {
            data?: { questions?: Question[] };
          };

          if (Array.isArray(row.data?.questions)) {
            setQuestions(row.data.questions);
          }
        }
      )
      .subscribe();

    loadQuestions();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  async function saveQuestions(next: Question[]) {
    const supabase = createClient();

    const { error } = await supabase
      .from("shared_data")
      .upsert({
        id: "our_questions",
        data: { questions: next },
        updated_by: userId,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      setStatus("لم يتم الحفظ: " + error.message);
      return false;
    }

    setStatus("تم الحفظ بنجاح ❤️");
    return true;
  }

  async function sendQuestion(e: FormEvent) {
    e.preventDefault();

    if (!question.trim() || !userId) return;

    const newQuestion: Question = {
      id: crypto.randomUUID(),
      text: question.trim(),
      asked_by: userId,
      answer: "",
      answered_by: "",
      created_at: new Date().toISOString(),
    };

    const next = [...questions, newQuestion];

    setQuestions(next);
    setQuestion("");

    const success = await saveQuestions(next);

    if (!success) {
      setQuestions(questions);
    }
  }

  async function answerQuestion(item: Question) {
    const answer = answers[item.id]?.trim();

    if (!answer) return;

    const next = questions.map((q) =>
      q.id === item.id
        ? { ...q, answer, answered_by: userId }
        : q
    );

    setQuestions(next);

    const success = await saveQuestions(next);

    if (success) {
      setAnswers((old) => ({ ...old, [item.id]: "" }));
    } else {
      setQuestions(questions);
    }
  }

  return (
    <AppShell active="Our Questions">
      <div className="page">
        <h2>Our Questions ♡</h2>
        <p className="muted">
          أسئلة  💌
        </p>

        <div className="panel">
          <p className="muted">{status}</p>
          <h3>اسأليها سؤالًا جديدًا ✨</h3>

          <form onSubmit={sendQuestion}>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="اكتبي السؤال الذي تريدين أن تجيب عنه..."
              required
            />

            <button
              className="primary"
              type="submit"
              disabled={loading || !userId}
            >
              إرسال السؤال ♡
            </button>
          </form>
        </div>

        <div className="panel">
          <h3>أسئلتنا وإجاباتنا 💗</h3>

          {loading ? (
            <p className="muted">جارٍ التحميل...</p>
          ) : questions.length === 0 ? (
            <p className="muted">
              لا توجد أسئلة بعد، ابدئي بأول سؤال!
            </p>
          ) : (
            [...questions]
              .reverse()
              .map((item) => (
                <div
                  key={item.id}
                  className="panel"
                  style={{ marginBottom: "14px" }}
                >
                  <p className="muted">
                    {item.asked_by === userId
                      ? "سؤالك إليها 💌"
                      : "سؤالها إليكِ 💌"}
                  </p>

                  <h3>{item.text}</h3>

                  {item.answer ? (
                    <>
                      <p><b>الإجابة:</b></p>
                      <p>{item.answer}</p>
                      <p className="muted">
                        أجابت: {item.answered_by === userId
                          ? "أنتِ"
                          : "صديقتك"} ❤️
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="muted">
                        بانتظار الإجابة...
                      </p>

                      {item.asked_by !== userId && (
                        <>
                          <textarea
                            value={answers[item.id] || ""}
                            onChange={(e) =>
                              setAnswers((old) => ({
                                ...old,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder="اكتبي إجابتك..."
                          />

                          <button
                            className="primary"
                            onClick={() => answerQuestion(item)}
                          >
                            إرسال الإجابة ♡
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
