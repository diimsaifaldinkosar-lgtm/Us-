
"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { AppShell } from "@/components/AppShell";

type Message = {
  id: string;
  user_id: string;
  content: string | null;
  created_at: string;
  edited_at: string | null;
  type: string;
  file_path: string | null;
};

export default function ChatPage() {
  const supabase = createClient();

  const [userId, setUserId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [recording, setRecording] = useState(false);
  const [sending, setSending] = useState(false);
  const [partnerOnline, setPartnerOnline] = useState(false);

  const bottom = useRef<HTMLDivElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let active = true;

    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        window.location.href = "/login";
        return;
      }

      setUserId(user.id);

      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(300);

      if (!active) return;

      if (error) {
        alert("تعذر تحميل المحادثة: " + error.message);
      }

      setMessages(data || []);
      setLoading(false);

      const chatChannel = supabase.channel("private-chat", {
        config: {
          presence: {
            key: user.id,
          },
        },
      });

      channel = chatChannel;

      chatChannel
        .on(
          "presence",
          { event: "sync" },
          () => {
            const state = chatChannel.presenceState();

            const online = Object.keys(state).some(
              (key) => key !== user.id && state[key].length > 0
            );

            setPartnerOnline(online);
          }
        )
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "messages",
          },
          (payload) => {
            const message = payload.new as Message;

            setMessages((old) =>
              old.some((m) => m.id === message.id)
                ? old
                : [...old, message]
            );
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "messages",
          },
          (payload) => {
            setMessages((old) =>
              old.map((m) =>
                m.id === payload.new.id
                  ? (payload.new as Message)
                  : m
              )
            );
          }
        )
        .on(
          "postgres_changes",
          {
            event: "DELETE",
            schema: "public",
            table: "messages",
          },
          (payload) => {
            setMessages((old) =>
              old.filter((m) => m.id !== payload.old.id)
            );
          }
        )
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            await chatChannel.track({
              user_id: user.id,
              online_at: new Date().toISOString(),
            });
          }
        });
    })();

    return () => {
      active = false;

      if (channel) {
        supabase.removeChannel(channel);
      }

      if (recorder.current?.state === "recording") {
        recorder.current.stop();
      }

      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function uploadAndSend(
    selectedFile: File,
    messageText: string | null = null
  ) {
    if (!userId) return;

    setSending(true);

    try {
      const ext = selectedFile.name.split(".").pop() || "bin";
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;

      const upload = await supabase.storage
        .from("chat-files")
        .upload(path, selectedFile);

      if (upload.error) {
        alert("تعذر رفع الملف: " + upload.error.message);
        return;
      }

      const type = selectedFile.type.startsWith("image/")
        ? "image"
        : selectedFile.type.startsWith("video/")
        ? "video"
        : selectedFile.type.startsWith("audio/")
        ? "audio"
        : "file";

      const { error } = await supabase.from("messages").insert({
        user_id: userId,
        content: messageText,
        type,
        file_path: path,
      });

      if (error) {
        alert("تعذر إرسال الرسالة: " + error.message);
      }
    } finally {
      setSending(false);
    }
  }

  async function send(e: FormEvent) {
    e.preventDefault();

    if ((!text.trim() && !file) || sending) return;

    const messageText = text.trim() || null;
    const selectedFile = file;

    setText("");
    setFile(null);

    if (selectedFile) {
      await uploadAndSend(selectedFile, messageText);
      return;
    }

    const { error } = await supabase.from("messages").insert({
      user_id: userId,
      content: messageText,
      type: "text",
      file_path: null,
    });

    if (error) {
      alert(error.message);
      setText(messageText || "");
    }
  }

  async function startRecording() {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        alert("التسجيل الصوتي غير مدعوم في هذا المتصفح.");
        return;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const mediaRecorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      const chunks: Blob[] = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(chunks, {
          type: mediaRecorder.mimeType || "audio/webm",
        });

        stream.getTracks().forEach((track) => track.stop());

        if (audioBlob.size === 0) {
          alert("لم يتم تسجيل صوت.");
          return;
        }

        const audioFile = new File(
          [audioBlob],
          `voice-${Date.now()}.webm`,
          { type: audioBlob.type }
        );

        await uploadAndSend(audioFile);
      };

      recorder.current = mediaRecorder;
      mediaRecorder.start();
      setRecording(true);
    } catch {
      alert("لم نتمكن من تشغيل الميكروفون. تأكدي من السماح باستخدامه.");
    }
  }

  function stopRecording() {
    if (recorder.current?.state === "recording") {
      recorder.current.stop();
      setRecording(false);
    }
  }

  async function edit(m: Message) {
    const next = prompt("تعديل الرسالة", m.content || "");

    if (next === null) return;

    const { error } = await supabase
      .from("messages")
      .update({
        content: next,
        edited_at: new Date().toISOString(),
      })
      .eq("id", m.id)
      .eq("user_id", userId);

    if (error) alert(error.message);
  }

  async function remove(m: Message) {
    if (!confirm("حذف الرسالة؟")) return;

    const { error } = await supabase
      .from("messages")
      .delete()
      .eq("id", m.id)
      .eq("user_id", userId);

    if (error) alert(error.message);
  }

  return (
    <AppShell active="Chat">
      <section className="chat-wrap">
        <header className="chat-head">
          <div className="avatar">♡</div>

          <div>
            <b>رُوحي ♡</b>
            <small>
              {partnerOnline ? "متصلة الآن" : "غير متصلة"}
            </small>
          </div>

          <span
            className="online-dot"
            style={{
              background: partnerOnline ? "#829b75" : "#b5a99c",
            }}
          />
        </header>

        <div className="messages">
          {loading ? (
            <p className="muted center">تحميل المحادثة...</p>
          ) : messages.length === 0 ? (
            <div className="empty">
              <span>♡</span>
              <b>بداية حكايتكما</b>
              <p>أرسلي أول رسالة!</p>
            </div>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`message ${
                  m.user_id === userId ? "mine" : "theirs"
                }`}
              >
                <div>
                  {m.content}
                  {m.file_path && (
                    <FilePreview path={m.file_path} type={m.type} />
                  )}
                </div>

                <small>
                  {new Date(m.created_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  {m.edited_at ? " · تم التعديل" : ""}
                </small>

                {m.user_id === userId && (
                  <div className="msg-actions">
                    {m.content && (
                      <button onClick={() => edit(m)}>تعديل</button>
                    )}
                    <button onClick={() => remove(m)}>حذف</button>
                  </div>
                )}
              </div>
            ))
          )}

          <div ref={bottom} />
        </div>

        {file && (
          <div
            style={{
              padding: "8px 12px",
              color: "#80634b",
              fontSize: "12px",
            }}
          >
            📎 {file.name}

            <button
              type="button"
              onClick={() => setFile(null)}
              style={{
                background: "transparent",
                color: "#80634b",
                marginRight: "10px",
              }}
            >
              ✕ إزالة
            </button>
          </div>
        )}

        <form className="composer" onSubmit={send}>
          <label className="attach" title="إرسال صورة أو ملف">
            📎
            <input
              type="file"
              accept="image/*,video/*,audio/*"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                e.target.value = "";
              }}
              hidden
            />
          </label>

          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={file ? "أضيفي تعليقًا..." : "اكتبي رسالة..."}
          />

          <button
            type="button"
            className="attach"
            onClick={recording ? stopRecording : startRecording}
            disabled={sending}
            title={recording ? "إيقاف التسجيل" : "تسجيل فويس"}
            style={{
              background: recording ? "#80634b" : undefined,
              color: recording ? "white" : undefined,
            }}
          >
            {recording ? "⏹" : "🎙️"}
          </button>

          <button
            className="send"
            disabled={(!text.trim() && !file) || sending || recording}
            title="إرسال"
          >
            {sending ? "…" : "➤"}
          </button>
        </form>

        {recording && (
          <p
            className="center"
            style={{
              color: "#80634b",
              fontSize: "12px",
              margin: "4px 0 10px",
            }}
          >
            🔴 جارٍ التسجيل... اضغطي زر الإيقاف لإرسال الفويس
          </p>
        )}
      </section>
    </AppShell>
  );
}

function FilePreview({
  path,
  type,
}: {
  path: string;
  type: string;
}) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    let active = true;

    createClient()
      .storage
      .from("chat-files")
      .createSignedUrl(path, 3600)
      .then(({ data, error }) => {
        if (active && !error) {
          setUrl(data?.signedUrl || "");
        }
      });

    return () => {
      active = false;
    };
  }, [path]);

  if (!url) return <p className="tiny">جارٍ تحميل الملف...</p>;

  if (type === "image") {
    return (
      <img className="chat-image" src={url} alt="صورة مرفقة" />
    );
  }

  if (type === "video") {
    return (
      <video className="chat-image" controls src={url} />
    );
  }

  if (type === "audio") {
    return (
      <div style={{ marginTop: "8px", maxWidth: "230px" }}>
        <audio controls src={url} style={{ width: "100%" }} />
      </div>
    );
  }

  return (
    <a href={url} target="_blank" rel="noreferrer">
      فتح الملف المرفق
    </a>
  );
}
