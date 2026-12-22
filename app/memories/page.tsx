
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";

type MediaItem = {
  path: string;
  type: string;
  name: string;
  url?: string;
};

type DailyPost = {
  id: string;
  user_id: string;
  content: string;
  media: MediaItem[];
  created_at: string;
};

export default function Memories() {
  const supabase = useMemo(() => createClient(), []);

  const [userId, setUserId] = useState("");
  const [posts, setPosts] = useState<DailyPost[]>([]);
  const [content, setContent] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const loadPosts = useCallback(async () => {
    const { data, error: fetchError } = await supabase
      .from("daily_posts")
      .select("*")
      .order("created_at", { ascending: false });

    if (fetchError) {
      setError("تعذر تحميل اليوميات: " + fetchError.message);
      setLoading(false);
      return;
    }

    const rows = data || [];

    const prepared = await Promise.all(
      rows.map(async (post: any) => {
        const media = await Promise.all(
          ((post.media || []) as MediaItem[]).map(async (item) => {
            const { data: signed } = await supabase.storage
              .from("daily-posts")
              .createSignedUrl(item.path, 3600);

            return {
              ...item,
              url: signed?.signedUrl || "",
            };
          })
        );

        return {
          ...post,
          media,
        } as DailyPost;
      })
    );

    setPosts(prepared);
    setLoading(false);
    setError("");
  }, [supabase]);

  useEffect(() => {
    let active = true;

    async function initialize() {
      const { data, error: authError } = await supabase.auth.getUser();

      if (!active) return;

      if (authError || !data.user) {
        setError("يجب تسجيل الدخول أولًا.");
        setLoading(false);
        return;
      }

      setUserId(data.user.id);
      await loadPosts();
    }

    initialize();

    const channel = supabase
      .channel("daily-posts-live")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "daily_posts",
        },
        () => {
          if (active) loadPosts();
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [supabase, loadPosts]);

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [files]);

  function chooseFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files || []);

    if (selected.length + files.length > 10) {
      setError("يمكنك إضافة 10 ملفات كحد أقصى للمنشور.");
      event.target.value = "";
      return;
    }

    const valid = selected.filter((file) => {
      const isImage = file.type.startsWith("image/");
      const isVideo = file.type.startsWith("video/");
      const allowed = isImage || isVideo;
      const sizeOK = file.size <= 100 * 1024 * 1024;

      if (!allowed) {
        setError("يمكن رفع الصور والفيديوهات فقط.");
        return false;
      }

      if (!sizeOK) {
        setError("حجم الملف الواحد يجب ألا يتجاوز 100 ميغابايت.");
        return false;
      }

      return true;
    });

    setFiles((previous) => [...previous, ...valid]);
    setError("");
    event.target.value = "";
  }

  function removeSelectedFile(index: number) {
    setFiles((previous) => previous.filter((_, i) => i !== index));
  }

  async function publishPost() {
    if (!content.trim() && files.length === 0) {
      setError("أضيفي صورة أو فيديو أو اكتبي شيئًا من يومك.");
      return;
    }

    if (!userId) {
      setError("لم يتم التعرف على حسابك. أعيدي تسجيل الدخول.");
      return;
    }

    setUploading(true);
    setError("");
    setSuccess("");

    const uploadedPaths: string[] = [];
    const media: MediaItem[] = [];

    try {
      for (const file of files) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${userId}/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2)}-${safeName}`;

        const { error: uploadError } = await supabase.storage
          .from("daily-posts")
          .upload(path, file, {
            contentType: file.type,
            upsert: false,
          });

        if (uploadError) throw uploadError;

        uploadedPaths.push(path);

        media.push({
          path,
          type: file.type,
          name: file.name,
        });
      }

      const { error: insertError } = await supabase
        .from("daily_posts")
        .insert({
          user_id: userId,
          content: content.trim(),
          media,
        });

      if (insertError) throw insertError;

      setContent("");
      setFiles([]);
      setSuccess("تم نشر لحظتك بنجاح 🤎");

      await loadPosts();
    } catch (err: any) {
      if (uploadedPaths.length) {
        await supabase.storage
          .from("daily-posts")
          .remove(uploadedPaths);
      }

      setError(err?.message || "حدث خطأ أثناء نشر اليوميات.");
    } finally {
      setUploading(false);
    }
  }

  async function deletePost(post: DailyPost) {
    if (post.user_id !== userId) return;

    const confirmed = window.confirm(
      "هل تريدين حذف هذا المنشور نهائيًا؟"
    );

    if (!confirmed) return;

    setError("");

    const { error: deleteError } = await supabase
      .from("daily_posts")
      .delete()
      .eq("id", post.id)
      .eq("user_id", userId);

    if (deleteError) {
      setError("تعذر حذف المنشور: " + deleteError.message);
      return;
    }

    const paths = (post.media || []).map((item) => item.path);

    if (paths.length) {
      await supabase.storage.from("daily-posts").remove(paths);
    }

    setSuccess("تم حذف المنشور.");
    await loadPosts();
  }

  function formatDate(date: string) {
    return new Date(date).toLocaleString("ar", {
      dateStyle: "long",
      timeStyle: "short",
    });
  }

  return (
    <AppShell active="Memories">
      <div className="days-page">
        <header className="days-header">
          <div>
            <span className="days-eyebrow">OUR LITTLE WORLD</span>
            <h1>يومياتنا 🤎</h1>
            <p>كل يوم يحمل لحظة تستحق أن نتذكرها.</p>
          </div>
          <div className="days-count">
            <strong>{posts.length}</strong>
            <span>لحظة محفوظة</span>
          </div>
        </header>

        <section className="days-composer">
          <div className="composer-heading">
            <div className="composer-icon">✎</div>
            <div>
              <h2>شاركي يومك</h2>
              <p>صورة، فيديو، أو حتى تفصيل صغير.</p>
            </div>
          </div>

          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="ماذا حدث معك اليوم؟ 🤎"
            rows={4}
          />

          {previews.length > 0 && (
            <div className="days-previews">
              {previews.map((url, index) => (
                <div className="preview-item" key={url}>
                  {files[index]?.type.startsWith("video/") ? (
                    <video src={url} controls />
                  ) : (
                    <img src={url} alt="معاينة الصورة" />
                  )}

                  <button
                    type="button"
                    className="remove-preview"
                    onClick={() => removeSelectedFile(index)}
                    aria-label="حذف الملف"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <input
            ref={fileInput}
            type="file"
            accept="image/*,video/*"
            multiple
            hidden
            onChange={chooseFiles}
          />

          <div className="composer-actions">
            <button
              type="button"
              className="media-button"
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
            >
              <span>＋</span>
              إضافة صور وفيديو
            </button>

            <span className="file-count">
              {files.length}/10 ملفات
            </span>

            <button
              type="button"
              className="publish-button"
              onClick={publishPost}
              disabled={uploading}
            >
              {uploading ? "جارٍ النشر..." : "نشر اللحظة 🤎"}
            </button>
          </div>

          <p className="composer-note">
            يمكنك إضافة حتى 10 صور أو فيديوهات في المنشور الواحد.
          </p>
        </section>

        {error && <div className="days-message error">{error}</div>}
        {success && <div className="days-message success">{success}</div>}

        <div className="feed-heading">
          <div>
            <span className="days-eyebrow">LITTLE MOMENTS</span>
            <h2>لحظاتنا اليومية</h2>
          </div>
          <span className="feed-total">{posts.length} منشور</span>
        </div>

        {loading ? (
          <div className="days-empty">
            <div className="empty-icon">☁️</div>
            <p>نجهّز يومياتكما...</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="days-empty">
            <div className="empty-icon">📷</div>
            <h3>هنا ستبدأ حكايتكما</h3>
            <p>
              لم تنشرا أي لحظة بعد. شاركي أول صورة من يومك
              لتكون بداية ألبومكما المشترك.
            </p>
          </div>
        ) : (
          <div className="days-feed">
            {posts.map((post) => {
              const mine = post.user_id === userId;

              return (
                <article className="days-post" key={post.id}>
                  <div className="post-top">
                    <div className="post-avatar">
                      {mine ? "🌷" : "🦋"}
                    </div>

                    <div className="post-author">
                      <strong>{mine ? "أنا" : "صديقتي"}</strong>
                      <span>{formatDate(post.created_at)}</span>
                    </div>

                    {mine && (
                      <button
                        type="button"
                        className="delete-post"
                        onClick={() => deletePost(post)}
                        title="حذف المنشور"
                      >
                        حذف
                      </button>
                    )}
                  </div>

                  {post.content && (
                    <p className="post-content">{post.content}</p>
                  )}

                  {post.media?.length > 0 && (
                    <div
                      className={
                        post.media.length === 1
                          ? "post-media single-media"
                          : "post-media"
                      }
                    >
                      {post.media.map((item, index) => (
                        <div className="post-media-item" key={item.path}>
                          {!item.url ? (
                            <div className="media-unavailable">
                              تعذر تحميل الملف
                            </div>
                          ) : item.type.startsWith("video/") ? (
                            <video
                              src={item.url}
                              controls
                              playsInline
                              preload="metadata"
                            />
                          ) : (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <img
                                src={item.url}
                                alt={`صورة من اليوميات ${index + 1}`}
                                loading="lazy"
                              />
                            </a>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="post-footer">
                    <span>♡</span>
                    <span>لحظة من يومنا</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <style jsx>{`
          .days-page {
            width: 100%;
            max-width: 760px;
            margin: 0 auto;
            padding: 22px 14px 60px;
            color: #594332;
          }

          .days-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 25px;
          }

          .days-eyebrow {
            font-size: 10px;
            letter-spacing: 2px;
            color: #ad8968;
            font-weight: 800;
          }

          .days-header h1 {
            margin: 6px 0;
            font-size: 29px;
            font-weight: 800;
          }

          .days-header p {
            margin: 0;
            color: #967e68;
            font-size: 13px;
          }

          .days-count {
            background: #f0e6d9;
            border-radius: 17px;
            padding: 12px;
            min-width: 76px;
            display: flex;
            flex-direction: column;
            align-items: center;
          }

          .days-count strong {
            font-size: 23px;
          }

          .days-count span {
            font-size: 10px;
            color: #80634b;
          }

          .days-composer,
          .days-post,
          .days-empty {
            background: #fffdf9;
            border: 1px solid #eee3d6;
            border-radius: 20px;
            padding: 17px;
            box-shadow: 0 5px 20px #80634b0b;
          }

          .days-composer {
            margin-bottom: 34px;
          }

          .composer-heading {
            display: flex;
            align-items: center;
            gap: 11px;
            margin-bottom: 15px;
          }

          .composer-icon {
            width: 43px;
            height: 43px;
            border-radius: 14px;
            display: grid;
            place-items: center;
            background: #f0e5d8;
            font-size: 24px;
          }

          .composer-heading h2,
          .feed-heading h2 {
            margin: 0;
            font-size: 18px;
          }

          .composer-heading p {
            margin: 4px 0 0;
            color: #a18b76;
            font-size: 12px;
          }

          .days-composer textarea {
            display: block;
            width: 100%;
            resize: vertical;
            min-height: 95px;
            padding: 13px;
            border-radius: 13px;
            border: 1px solid #eadfD2;
            background: #fcf8f2;
            color: #594332;
            font: inherit;
            font-size: 14px;
            outline: none;
            box-sizing: border-box;
          }

          .days-composer textarea:focus {
            border-color: #c4a582;
          }

          .days-composer textarea::placeholder {
            color: #b7a38e;
          }

          .days-previews {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 8px;
            margin-top: 12px;
          }

          .preview-item {
            position: relative;
            aspect-ratio: 1;
            overflow: hidden;
            border-radius: 12px;
            background: #eee4d8;
          }

          .preview-item img,
          .preview-item video {
            width: 100%;
            height: 100%;
            object-fit: cover;
          }

          .remove-preview {
            position: absolute;
            top: 5px;
            right: 5px;
            border: 0;
            border-radius: 50%;
            width: 26px;
            height: 26px;
            background: #594332dd;
            color: white;
            font-size: 20px;
          }

          .composer-actions {
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 9px;
            margin-top: 13px;
          }

          .media-button,
          .publish-button {
            border: 0;
            border-radius: 12px;
            padding: 11px 13px;
            font: inherit;
            font-size: 12px;
            font-weight: 700;
            cursor: pointer;
          }

          .media-button {
            color: #80634b;
            background: #f0e7dc;
          }

          .media-button span {
            font-size: 17px;
            margin-left: 4px;
          }

          .publish-button {
            margin-right: auto;
            background: #80634b;
            color: white;
          }

          .publish-button:disabled,
          .media-button:disabled {
            opacity: 0.5;
            cursor: wait;
          }

          .file-count {
            font-size: 11px;
            color: #a18b76;
          }

          .composer-note {
            margin: 10px 0 0;
            font-size: 10px;
            color: #a18b76;
          }

          .feed-heading {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 15px;
          }

          .feed-heading h2 {
            margin-top: 5px;
            font-size: 21px;
          }

          .feed-total {
            font-size: 11px;
            color: #967e68;
          }

          .days-feed {
            display: flex;
            flex-direction: column;
            gap: 17px;
          }

          .days-post {
            overflow: hidden;
          }

          .post-top {
            display: flex;
            align-items: center;
            gap: 10px;
          }

          .post-avatar {
            width: 42px;
            height: 42px;
            border-radius: 50%;
            display: grid;
            place-items: center;
            background: #f0e5d8;
            font-size: 20px;
          }

          .post-author {
            display: flex;
            flex-direction: column;
            gap: 4px;
          }

          .post-author strong {
            font-size: 13px;
          }

          .post-author span {
            font-size: 10px;
            color: #a18b76;
          }

          .delete-post {
            margin-right: auto;
            border: 0;
            background: transparent;
            color: #a77d70;
            font: inherit;
            font-size: 11px;
            cursor: pointer;
          }

          .post-content {
            margin: 16px 0;
            white-space: pre-wrap;
            overflow-wrap: anywhere;
            line-height: 1.9;
            font-size: 14px;
          }

          .post-media {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 5px;
            overflow: hidden;
            border-radius: 13px;
          }

          .post-media.single-media {
            grid-template-columns: 1fr;
          }

          .post-media-item {
            min-width: 0;
            overflow: hidden;
            background: #f0e7dc;
            aspect-ratio: 1;
          }

          .single-media .post-media-item {
            aspect-ratio: auto;
            max-height: 520px;
          }

          .post-media-item img,
          .post-media-item video {
            display: block;
            width: 100%;
            height: 100%;
            object-fit: cover;
          }

          .single-media .post-media-item img,
          .single-media .post-media-item video {
            max-height: 520px;
            object-fit: contain;
          }

          .post-media-item a {
            display: block;
            width: 100%;
            height: 100%;
          }

          .media-unavailable {
            padding: 20px;
            font-size: 12px;
            color: #967e68;
          }

          .post-footer {
            display: flex;
            align-items: center;
            gap: 7px;
            padding-top: 13px;
            margin-top: 13px;
            border-top: 1px solid #f0e8de;
            color: #a18b76;
            font-size: 11px;
          }

          .post-footer span:first-child {
            font-size: 19px;
            color: #ad8968;
          }

          .days-empty {
            text-align: center;
            padding: 35px 20px;
          }

          .empty-icon {
            font-size: 38px;
            margin-bottom: 10px;
          }

          .days-empty h3 {
            margin: 5px 0;
          }

          .days-empty p {
            color: #a18b76;
            font-size: 13px;
            line-height: 1.8;
          }

          .days-message {
            padding: 12px;
            margin-bottom: 15px;
            border-radius: 12px;
            font-size: 12px;
            overflow-wrap: anywhere;
          }

          .days-message.error {
            background: #f8e8e5;
            color: #934d43;
          }

          .days-message.success {
            background: #e9f1e5;
            color: #55734c;
          }

          @media (max-width: 430px) {
            .days-header h1 {
              font-size: 25px;
            }

            .days-composer,
            .days-post {
              padding: 13px;
            }

            .days-previews {
              grid-template-columns: repeat(2, minmax(0, 1fr));
            }
          }
        `}</style>
      </div>
    </AppShell>
  );
}
