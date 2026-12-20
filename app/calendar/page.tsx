
"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";

type CalendarItem = {
  date: string;
  event: string;
};

export default function CalendarPage() {
  const [date, setDate] = useState("");
  const [event, setEvent] = useState("");
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [status, setStatus] = useState("جارٍ تحميل المناسبات...");

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function loadItems() {
      const { data, error } = await supabase
        .from("shared_data")
        .select("data")
        .eq("id", "shared_calendar")
        .maybeSingle();

      if (!active) return;

      if (error) {
        setStatus("تعذر تحميل المناسبات: " + error.message);
        return;
      }

      const saved = data?.data as { items?: CalendarItem[] } | null;

      setItems(Array.isArray(saved?.items) ? saved.items : []);
      setStatus("التقويم متصل بينكما ❤️");
    }

    const channel = supabase
      .channel("shared-calendar-live")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shared_data",
          filter: "id=eq.shared_calendar",
        },
        (payload) => {
          const row = payload.new as {
            data?: { items?: CalendarItem[] };
          };

          if (Array.isArray(row.data?.items)) {
            setItems(row.data.items);
            setStatus("التقويم متصل بينكما ❤️");
          }
        }
      )
      .subscribe((state) => {
        if (state === "SUBSCRIBED") {
          setStatus("التقويم متصل بينكما ❤️");
        }
      });

    loadItems();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  async function saveItems(next: CalendarItem[]) {
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("shared_data")
      .upsert({
        id: "shared_calendar",
        data: { items: next },
        updated_by: userData.user?.id ?? null,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      setStatus("تعذر الحفظ: " + error.message);
    } else {
      setStatus("تم حفظ المناسبة ❤️");
    }
  }

  async function addEvent(e: React.FormEvent) {
    e.preventDefault();

    if (!date || !event.trim()) return;

    const next = [...items, { date, event: event.trim() }];
    setItems(next);
    setDate("");
    setEvent("");

    await saveItems(next);
  }

  async function deleteEvent(index: number) {
    const next = items.filter((_, i) => i !== index);
    setItems(next);
    await saveItems(next);
  }

  return (
    <AppShell active="Calendar">
      <div className="page">
        <h2>Our Calendar ♡</h2>

        <div className="panel">
          <p className="muted">{status}</p>

          <form onSubmit={addEvent}>
            <label>
              التاريخ
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </label>

            <label>
              المناسبة
              <input
                value={event}
                onChange={(e) => setEvent(e.target.value)}
                placeholder="موعد أو ذكرى..."
                required
              />
            </label>

            <button className="primary" type="submit">
              إضافة مناسبة
            </button>
          </form>
        </div>

        <div className="panel">
          <h3>ذكرياتنا ومواعيدنا ♡</h3>

          {items.length === 0 ? (
            <p className="muted">لا توجد مناسبات بعد.</p>
          ) : (
            [...items]
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((item, index) => (
                <div key={`${item.date}-${index}`}>
                  <p>
                    ♡ {item.date} — {item.event}
                  </p>
                  <button
                    className="secondary"
                    onClick={() => deleteEvent(index)}
                  >
                    حذف
                  </button>
                </div>
              ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
