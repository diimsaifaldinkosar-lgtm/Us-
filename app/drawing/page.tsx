
"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";

type Painting = {
  id: string;
  image: string;
  date: string;
};

type DrawingData = {
  current_image?: string;
  paintings?: Painting[];
};

export default function Drawing() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [color, setColor] = useState("#d58baa");
  const [drawing, setDrawing] = useState(false);
  const [currentImage, setCurrentImage] = useState("");
  const [paintings, setPaintings] = useState<Painting[]>([]);
  const [status, setStatus] = useState("جارٍ الاتصال...");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function loadDrawing() {
      const { data, error } = await supabase
        .from("shared_data")
        .select("data")
        .eq("id", "drawing_room")
        .maybeSingle();

      if (!active) return;

      if (error) {
        setStatus("تعذر تحميل اللوحة: " + error.message);
      } else if (data?.data) {
        const saved = data.data as DrawingData;
        setCurrentImage(saved.current_image || "");
        setPaintings(
          Array.isArray(saved.paintings) ? saved.paintings : []
        );
        setStatus("غرفة الرسم متصلة بينكما ❤️");
      } else {
        setStatus("غرفة الرسم جاهزة ❤️");
      }

      setLoaded(true);
    }

    const channel = supabase
      .channel("shared-drawing-room")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "shared_data",
          filter: "id=eq.drawing_room",
        },
        (payload) => {
          const row = payload.new as { data?: DrawingData };

          if (row.data) {
            setCurrentImage(row.data.current_image || "");
            setPaintings(
              Array.isArray(row.data.paintings)
                ? row.data.paintings
                : []
            );
          }
        }
      )
      .subscribe((state) => {
        if (state === "SUBSCRIBED") {
          setStatus("غرفة الرسم متصلة بينكما ❤️");
        }
      });

    loadDrawing();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!loaded || !canvas.current) return;

    const ctx = canvas.current.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.current.width, canvas.current.height);

    if (!currentImage) return;

    const img = new Image();

    img.onload = () => {
      ctx.clearRect(0, 0, 680, 720);
      ctx.drawImage(img, 0, 0, 680, 720);
    };

    img.src = currentImage;
  }, [currentImage, loaded]);

  async function saveCurrentImage(image: string) {
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("shared_data")
      .upsert({
        id: "drawing_room",
        data: {
          current_image: image,
          paintings,
        },
        updated_by: userData.user?.id ?? null,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      setStatus("تعذر مزامنة الرسم: " + error.message);
    }
  }

  function startDrawing(e: PointerEvent<HTMLCanvasElement>) {
    const c = canvas.current;
    if (!c) return;

    c.setPointerCapture(e.pointerId);

    const rect = c.getBoundingClientRect();
    const ctx = c.getContext("2d")!;

    const x = (e.clientX - rect.left) * (c.width / rect.width);
    const y = (e.clientY - rect.top) * (c.height / rect.height);

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;

    setDrawing(true);
  }

  function draw(e: PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return;

    const c = canvas.current;
    if (!c) return;

    const rect = c.getBoundingClientRect();
    const ctx = c.getContext("2d")!;

    const x = (e.clientX - rect.left) * (c.width / rect.width);
    const y = (e.clientY - rect.top) * (c.height / rect.height);

    ctx.lineTo(x, y);
    ctx.stroke();
  }

  async function finishDrawing() {
    if (!drawing) return;

    setDrawing(false);

    const c = canvas.current;
    if (!c) return;

    const image = c.toDataURL("image/png");
    setCurrentImage(image);
    await saveCurrentImage(image);
  }

  async function savePainting() {
    const c = canvas.current;
    if (!c) return;

    const image = c.toDataURL("image/png");

    const newPainting: Painting = {
      id: crypto.randomUUID(),
      image,
      date: new Date().toLocaleDateString("ar"),
    };

    const next = [newPainting, ...paintings];

    setPaintings(next);

    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("shared_data")
      .upsert({
        id: "drawing_room",
        data: {
          current_image: image,
          paintings: next,
        },
        updated_by: userData.user?.id ?? null,
        updated_at: new Date().toISOString(),
      });

    if (error) {
      setStatus("تعذر حفظ اللوحة: " + error.message);
    } else {
      setStatus("حُفظت لوحتكما في معرض الذكريات ❤️");
    }
  }

  async function clearCanvas() {
    const c = canvas.current;
    if (!c) return;

    c.getContext("2d")?.clearRect(0, 0, c.width, c.height);

    setCurrentImage("");
    await saveCurrentImage("");
    setStatus("أصبحت اللوحة فارغة، واللوحات المحفوظة بأمان ❤️");
  }

  return (
    <AppShell active="Drawing Room">
      <div className="page">
        <h2>Drawing Room 🎨</h2>
        <p className="muted">{status}</p>

        <div className="panel">
          <h3>لوحتنا المشتركة ♡</h3>
          <p className="muted">
            ارسما معًا، وستظهر الخطوط عند كل واحدة منكما.
          </p>

          <label>اختاري لونك</label>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />

          <canvas
            ref={canvas}
            width={680}
            height={720}
            className="draw-canvas"
            style={{
              width: "100%",
              height: "auto",
              background: "white",
              touchAction: "none",
              borderRadius: "12px",
            }}
            onPointerDown={startDrawing}
            onPointerMove={draw}
            onPointerUp={finishDrawing}
            onPointerCancel={finishDrawing}
          />

          <button
            className="primary"
            onClick={savePainting}
            disabled={!loaded}
          >
            💗 حفظ اللوحة
          </button>

          <button
            className="secondary"
            onClick={clearCanvas}
            disabled={!loaded}
          >
            لوحة جديدة
          </button>
        </div>

        <div className="panel">
          <h3>معرض لوحاتنا 🖼️</h3>

          {paintings.length === 0 ? (
            <p className="muted">
              لم تحفظا أي لوحة بعد. ابدآ أول ذكرى فنية!
            </p>
          ) : (
            paintings.map((painting) => (
              <div key={painting.id} style={{ marginBottom: "20px" }}>
                <img
                  src={painting.image}
                  alt="لوحة من لوحاتنا"
                  style={{
                    width: "100%",
                    borderRadius: "12px",
                    background: "white",
                  }}
                />
                <p className="muted">{painting.date}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
