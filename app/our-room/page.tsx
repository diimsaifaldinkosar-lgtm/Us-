
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AppShell } from "@/components/AppShell";

type Avatar = {
  skin: string;
  hair: string;
  hairStyle: string;
  eyes: string;
  eyeColor: string;
  outfit: string;
  outfitColor: string;
  accessory: string;
  pose: string;
};

type Cat = {
  name: string;
  color: string;
  pose: string;
};

type RoomData = {
  avatars: Record<string, Avatar>;
  cats: Cat[];
  wallColor: string;
  floorColor: string;
  bedColor: string;
};

const defaultAvatar: Avatar = {
  skin: "#f1c5a5",
  hair: "#594332",
  hairStyle: "long",
  eyes: "round",
  eyeColor: "#604638",
  outfit: "dress",
  outfitColor: "#c4a582",
  accessory: "none",
  pose: "stand",
};

const defaultCats: Cat[] = [
  { name: "لولو", color: "#d5b99c", pose: "sit" },
  { name: "موكا", color: "#77716c", pose: "sleep" },
];

const defaultRoom: RoomData = {
  avatars: {},
  cats: defaultCats,
  wallColor: "#f5e8dc",
  floorColor: "#d9c2aa",
  bedColor: "#e9d7c5",
};

const skins = ["#f8ddc7", "#f1c5a5", "#d99d78", "#b97856", "#8e563e"];
const hairs = ["#594332", "#30231f", "#a87945", "#d6ad75", "#bd705d", "#8c789f", "#e5c6a1"];
const eyes = ["#604638", "#252525", "#638b82", "#6686a8", "#96734d", "#8d668e"];
const clothes = ["#c4a582", "#d9a7a0", "#a9b8a0", "#a9b8ca", "#b8a0c7", "#f0d9a6", "#80634b", "#e7b8a9", "#9babb0", "#d6c5b3"];
const walls = ["#f5e8dc", "#eadce1", "#e3e9df", "#e5e4f0", "#f4e6cb"];
const floors = ["#d9c2aa", "#c5a98e", "#b8a995", "#d6c8b9"];
const beds = ["#e9d7c5", "#d9b9b9", "#c4d2c0", "#c6c9dd", "#e6d6a9"];
const catColors = ["#d5b99c", "#77716c", "#302b29", "#f0e5d5", "#bd987c", "#eeeeea", "#b47c68"];

const hairStyles = [
  ["long", "شعر طويل"],
  ["short", "شعر قصير"],
  ["curly", "كيرلي"],
  ["ponytail", "ذيل حصان"],
  ["bob", "كاريه"],
  ["bangs", "غرة"],
];

const outfits = [
  ["dress", "👗 فستان"],
  ["sweater_skirt", "🧶 كنزة وتنورة"],
  ["blouse_pants", "👚 قميص وبنطال"],
  ["hoodie", "🧥 هودي"],
  ["cardigan", "🤎 كارديغان"],
  ["overalls", "👖 أوفرول"],
  ["pajamas", "🌙 بيجامة"],
  ["casual", "✨ كاجوال"],
];

export default function OurRoomPage() {
  const supabase = createClient();

  const [userId, setUserId] = useState("");
  const [room, setRoom] = useState<RoomData>(defaultRoom);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("face");
  const [characterSide, setCharacterSide] = useState<"me" | "partner">("me");

  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | undefined;

    async function loadRoom() {
      const { data: { user } } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        window.location.href = "/login";
        return;
      }

      setUserId(user.id);

      const { data, error } = await supabase
        .from("shared_data")
        .select("data")
        .eq("id", "our_room")
        .maybeSingle();

      if (!active) return;

      if (error) alert("تعذر تحميل الغرفة: " + error.message);

      if (data?.data) {
        setRoom({
          ...defaultRoom,
          ...data.data,
          avatars: data.data.avatars || {},
          cats: data.data.cats || defaultCats,
        });
      }

      setLoading(false);

      channel = supabase
        .channel("shared-our-room")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "shared_data",
            filter: "id=eq.our_room",
          },
          (payload) => {
            if (!active || !payload.new || !(payload.new as any).data) return;

            const incoming = (payload.new as any).data;

            setRoom({
              ...defaultRoom,
              ...incoming,
              avatars: incoming.avatars || {},
              cats: incoming.cats || defaultCats,
            });
          }
        )
        .subscribe();
    }

    loadRoom();

    return () => {
      active = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    if (!userId || loading) return;

    const timer = window.setTimeout(async () => {
      setSaving(true);

      const { error } = await supabase
        .from("shared_data")
        .upsert(
          {
            id: "our_room",
            data: room,
            updated_by: userId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );

      if (error) console.error("Room save error:", error.message);

      setSaving(false);
    }, 800);

    return () => window.clearTimeout(timer);
  }, [room, userId, loading]);

  const myAvatar = room.avatars[userId] || defaultAvatar;

  const partnerId = Object.keys(room.avatars).find((id) => id !== userId);

  const partnerAvatar = partnerId
    ? room.avatars[partnerId] || defaultAvatar
    : defaultAvatar;

  const activeAvatar = characterSide === "me" ? myAvatar : partnerAvatar;

  function updateAvatar(key: keyof Avatar, value: string) {
    const targetId = characterSide === "me" ? userId : partnerId;

    if (!targetId) {
      if (characterSide === "partner") {
        alert("عندما تدخل صديقتك الموقع وتخصص شخصيتها ستظهر هنا.");
      }
      return;
    }

    setRoom((old) => ({
      ...old,
      avatars: {
        ...old.avatars,
        [targetId]: {
          ...(old.avatars[targetId] || defaultAvatar),
          [key]: value,
        },
      },
    }));
  }

  function updateRoomColor(key: "wallColor" | "floorColor" | "bedColor", value: string) {
    setRoom((old) => ({ ...old, [key]: value }));
  }

  function updateCat(index: number, key: keyof Cat, value: string) {
    setRoom((old) => ({
      ...old,
      cats: old.cats.map((cat, i) =>
        i === index ? { ...cat, [key]: value } : cat
      ),
    }));
  }

  if (loading) {
    return (
      <AppShell active="Our Room">
        <div className="room-loading">نجهز عالمكما الصغير... ♡</div>
      </AppShell>
    );
  }

  return (
    <AppShell active="Our Room">
      <main className="our-room-page">
        <header className="room-title">
          <div>
            <h2>Our Little Room ♡</h2>
            <p>حكايتنا الصغيرة، نحن وقططنا 🐾</p>
          </div>
          <span className="room-save">
            {saving ? "جارٍ الحفظ..." : "♡ محفوظ"}
          </span>
        </header>

        <section
          className="bedroom"
          style={{
            backgroundColor: room.wallColor,
            ["--floor" as any]: room.floorColor,
            ["--bed" as any]: room.bedColor,
          }}
        >
          <div className="wall-glow" />
          <div className="room-window">
            <div className="window-sky">
              <span>☀</span>
              <i>☁</i>
              <i>☁</i>
            </div>
            <div className="window-cross vertical" />
            <div className="window-cross horizontal" />
            <div className="curtain curtain-left" />
            <div className="curtain curtain-right" />
          </div>

          <div className="room-shelf">
            <span>📚</span><span>🌷</span><span>🪴</span>
          </div>

          <div className="room-picture">
            <span>♡</span>
            <small>together</small>
          </div>

          <div className="fairy-lights">✦　·　✧　·　✦</div>

          <div className="bed">
            <div className="bed-head" />
            <div className="pillow pillow-one">♡</div>
            <div className="pillow pillow-two">♡</div>
            <div className="blanket">
              <span>✿</span><span>♡</span><span>✿</span>
            </div>
            <div className="bed-foot" />
          </div>

          <div className="night-table">
            <span>🪴</span><span>🕯️</span>
          </div>

          <div className="lamp">💡</div>

          <div className="room-rug">
            <span>✿</span><span>♡</span><span>✿</span>
          </div>

          <div className="room-sofa">
            <div className="sofa-back" />
            <div className="sofa-seat">♡</div>
          </div>

          <div className="room-characters">
            <div className="room-person">
              <Character avatar={myAvatar} />
              <small>أنا ♡</small>
            </div>
            <div className="room-person">
              <Character avatar={partnerAvatar} />
              <small>رُوحي ♡</small>
            </div>
          </div>

          <div className="room-cats">
            {room.cats.map((cat, index) => (
              <div className="room-cat" key={index}>
                <CatCharacter cat={cat} />
                <small>{cat.name}</small>
              </div>
            ))}
          </div>

          <div className="room-floor">
            <div className="floor-line" />
          </div>
        </section>

        <section className="customizer">
          <h3>✨ صممي شخصيتكما</h3>
          <p className="customizer-subtitle">
            اختاري مظهرك وتسريحتك وملابسك وزيّني غرفتكما.
          </p>

          <div className="character-switch">
            <button
              className={characterSide === "me" ? "selected" : ""}
              onClick={() => setCharacterSide("me")}
            >
              شخصيتي ♡
            </button>
            <button
              className={characterSide === "partner" ? "selected" : ""}
              onClick={() => setCharacterSide("partner")}
            >
              شخصية صديقتي ♡
            </button>
          </div>

          <div className="custom-tabs">
            {[
              ["face", "الوجه"],
              ["hair", "الشعر"],
              ["clothes", "الملابس"],
              ["cats", "القطط 🐾"],
              ["room", "الغرفة"],
            ].map(([key, label]) => (
              <button
                key={key}
                className={tab === key ? "active" : ""}
                onClick={() => setTab(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "face" && (
            <div className="custom-section">
              <OptionGroup title="لون البشرة">
                {skins.map((c) => (
                  <ColorOption key={c} color={c} active={activeAvatar.skin === c} onClick={() => updateAvatar("skin", c)} />
                ))}
              </OptionGroup>
              <OptionGroup title="لون العينين">
                {eyes.map((c) => (
                  <ColorOption key={c} color={c} active={activeAvatar.eyeColor === c} onClick={() => updateAvatar("eyeColor", c)} />
                ))}
              </OptionGroup>
              <OptionGroup title="شكل العينين">
                {[
                  ["round", "واسعة"],
                  ["soft", "ناعمة"],
                  ["sleepy", "ناعسة"],
                ].map(([value, label]) => (
                  <Choice key={value} value={value} current={activeAvatar.eyes} label={label} onClick={() => updateAvatar("eyes", value)} />
                ))}
              </OptionGroup>
            </div>
          )}

          {tab === "hair" && (
            <div className="custom-section">
              <OptionGroup title="لون الشعر">
                {hairs.map((c) => (
                  <ColorOption key={c} color={c} active={activeAvatar.hair === c} onClick={() => updateAvatar("hair", c)} />
                ))}
              </OptionGroup>
              <OptionGroup title="تسريحة الشعر">
                {hairStyles.map(([value, label]) => (
                  <Choice key={value} value={value} current={activeAvatar.hairStyle} label={label} onClick={() => updateAvatar("hairStyle", value)} />
                ))}
              </OptionGroup>
            </div>
          )}

          {tab === "clothes" && (
            <div className="custom-section">
              <div className="outfit-preview">
                <Character avatar={activeAvatar} />
                <div>
                  <strong>إطلالتك الحالية ♡</strong>
                  <p>اختاري الملابس التي تحبينها.</p>
                </div>
              </div>
              <OptionGroup title="اختاري نوع الملابس">
                {outfits.map(([value, label]) => (
                  <Choice key={value} value={value} current={activeAvatar.outfit} label={label} onClick={() => updateAvatar("outfit", value)} />
                ))}
              </OptionGroup>
              <OptionGroup title="لون الملابس">
                {clothes.map((c) => (
                  <ColorOption key={c} color={c} active={activeAvatar.outfitColor === c} onClick={() => updateAvatar("outfitColor", c)} />
                ))}
              </OptionGroup>
              <OptionGroup title="الإكسسوارات">
                {[
                  ["none", "بدون"],
                  ["bow", "🎀 فيونكة"],
                  ["glasses", "👓 نظارات"],
                ].map(([value, label]) => (
                  <Choice key={value} value={value} current={activeAvatar.accessory} label={label} onClick={() => updateAvatar("accessory", value)} />
                ))}
              </OptionGroup>
            </div>
          )}

          {tab === "cats" && (
            <div className="custom-section">
              {room.cats.map((cat, index) => (
                <div className="cat-editor" key={index}>
                  <div className="cat-editor-heading">
                    <div className="cat-preview">
                      <CatCharacter cat={cat} />
                    </div>
                    <div>
                      <h4>القطة {index + 1} 🐾</h4>
                      <p>اختاري شكلها واسمها.</p>
                    </div>
                  </div>
                  <OptionGroup title="اسم القطة">
                    <input
                      className="cat-name-input"
                      value={cat.name}
                      maxLength={15}
                      onChange={(e) => updateCat(index, "name", e.target.value)}
                      placeholder="اسم قطتك..."
                    />
                  </OptionGroup>
                  <OptionGroup title="لون الفرو">
                    {catColors.map((c) => (
                      <ColorOption key={c} color={c} active={cat.color === c} onClick={() => updateCat(index, "color", c)} />
                    ))}
                  </OptionGroup>
                  <OptionGroup title="حركة القطة">
                    {[
                      ["sit", "🐈 جالسة"],
                      ["walk", "🐾 تتجول"],
                      ["sleep", "😴 نائمة"],
                    ].map(([value, label]) => (
                      <Choice key={value} value={value} current={cat.pose} label={label} onClick={() => updateCat(index, "pose", value)} />
                    ))}
                  </OptionGroup>
                </div>
              ))}
            </div>
          )}

          {tab === "room" && (
            <div className="custom-section">
              <OptionGroup title="لون الجدران">
                {walls.map((c) => (
                  <ColorOption key={c} color={c} active={room.wallColor === c} onClick={() => updateRoomColor("wallColor", c)} />
                ))}
              </OptionGroup>
              <OptionGroup title="لون الأرضية">
                {floors.map((c) => (
                  <ColorOption key={c} color={c} active={room.floorColor === c} onClick={() => updateRoomColor("floorColor", c)} />
                ))}
              </OptionGroup>
              <OptionGroup title="لون السرير">
                {beds.map((c) => (
                  <ColorOption key={c} color={c} active={room.bedColor === c} onClick={() => updateRoomColor("bedColor", c)} />
                ))}
              </OptionGroup>
            </div>
          )}

          <div className="pose-section">
            <h4>وضعية الشخصية</h4>
            <div className="pose-buttons">
              {[
                ["stand", "🚶 وقوف"],
                ["sit", "🪑 جلوس"],
                ["sleep", "😴 نوم"],
              ].map(([value, label]) => (
                <Choice key={value} value={value} current={activeAvatar.pose} label={label} onClick={() => updateAvatar("pose", value)} />
              ))}
            </div>
          </div>
        </section>
      </main>

      <style jsx global>{`
        .our-room-page { display:grid; gap:15px; padding-bottom:25px; }
        .room-title { display:flex; align-items:center; justify-content:space-between; }
        .room-title h2 { margin:0; color:#80634b; font-size:22px; }
        .room-title p { margin:4px 0; color:#a58b74; font-size:12px; }
        .room-save { color:#829b75; font-size:11px; }
        .bedroom {
          height:450px; border:5px solid #e1cbb5; border-radius:22px;
          position:relative; overflow:hidden; box-shadow:0 8px 22px #80634b20;
          background-image:linear-gradient(#ffffff13 1px,transparent 1px),linear-gradient(90deg,#ffffff13 1px,transparent 1px);
          background-size:35px 35px;
        }
        .wall-glow { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 20%,#fff8 0%,transparent 65%); pointer-events:none; }
        .room-floor {
          position:absolute; bottom:0; height:25%; width:100%;
          background:repeating-linear-gradient(90deg,transparent 0 68px,#80634b13 69px 71px),var(--floor);
          border-top:5px solid #c9ad91; z-index:0;
        }
        .floor-line { height:100%; background:repeating-linear-gradient(0deg,transparent 0 28px,#80634b12 29px 30px); }
        .room-window { position:absolute; top:25px; left:20px; width:88px; height:105px; border:7px solid #fffaf2; border-radius:9px; background:#d8e8e8; box-shadow:2px 4px 9px #80634b30; z-index:1; overflow:hidden; }
        .window-sky { height:100%; background:linear-gradient(#b9d9e7,#edf1dc); position:relative; text-align:center; color:#d6a75f; padding-top:6px; }
        .window-sky span { font-size:20px; }
        .window-sky i { position:absolute; color:white; font-style:normal; font-size:16px; }
        .window-sky i:nth-child(2) { top:32px; left:8px; }
        .window-sky i:nth-child(3) { top:45px; right:5px; }
        .window-cross { position:absolute; background:#fffaf2; z-index:2; }
        .window-cross.vertical { width:5px; height:100%; left:50%; top:0; }
        .window-cross.horizontal { height:5px; width:100%; top:50%; left:0; }
        .curtain { position:absolute; top:-4px; height:110%; width:13px; background:#d9b9b9; z-index:3; }
        .curtain-left { left:-7px; } .curtain-right { right:-7px; }
        .room-shelf { position:absolute; top:28px; right:18px; background:#b58f70; border-radius:5px; padding:8px; display:flex; gap:5px; box-shadow:0 4px 6px #80634b25; z-index:1; }
        .room-picture { position:absolute; top:120px; right:35px; width:55px; height:62px; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#fff8ee; border:5px solid #c4a582; color:#c58d91; box-shadow:0 3px 8px #80634b20; z-index:1; }
        .room-picture span { font-size:23px; } .room-picture small { font-size:7px; color:#80634b; }
        .fairy-lights { position:absolute; top:155px; left:20px; color:#c49b70; font-size:13px; letter-spacing:4px; }
        .bed { position:absolute; top:185px; left:50%; transform:translateX(-50%); width:190px; height:115px; border-radius:18px; background:var(--bed); border:5px solid #fff9ef; box-shadow:0 6px 12px #80634b30; z-index:1; display:flex; justify-content:space-around; padding-top:12px; }
        .bed-head { position:absolute; top:-17px; left:-5px; right:-5px; height:22px; background:#b58f70; border-radius:12px 12px 3px 3px; z-index:-1; }
        .pillow { width:58px; height:31px; border-radius:12px; background:#fffaf3; text-align:center; color:#c49b89; box-shadow:inset 0 -3px 4px #80634b12; }
        .blanket { position:absolute; bottom:0; width:100%; height:48px; background:linear-gradient(135deg,var(--bed),#ffffff55); border-top:2px solid #ffffff80; display:flex; justify-content:space-around; align-items:center; color:#b58f70; }
        .bed-foot { position:absolute; bottom:-9px; left:12px; right:12px; height:8px; background:#a98263; border-radius:4px; }
        .night-table { position:absolute; left:8px; bottom:105px; display:grid; gap:4px; font-size:20px; z-index:2; }
        .lamp { position:absolute; right:12px; bottom:125px; font-size:23px; z-index:2; }
        .room-rug { position:absolute; bottom:8px; left:50%; transform:translateX(-50%); width:85%; height:90px; background:#eee0cf; border:3px solid #d9c2aa; border-radius:50%; z-index:1; display:flex; align-items:center; justify-content:space-evenly; color:#c4a582; opacity:.9; }
        .room-characters { position:absolute; bottom:30px; left:0; right:0; z-index:4; display:flex; justify-content:space-evenly; align-items:flex-end; pointer-events:none; }
        .room-person,.room-cat { display:flex; flex-direction:column; align-items:center; color:#80634b; font-size:11px; font-weight:700; text-shadow:0 1px 2px #fff; }
        .room-person svg { width:125px; height:205px; overflow:visible; filter:drop-shadow(0 5px 4px #80634b30); }
        .room-cats { position:absolute; bottom:15px; left:0; right:0; z-index:5; display:flex; justify-content:space-around; align-items:flex-end; pointer-events:none; }
        .room-cat svg { width:73px; height:70px; overflow:visible; filter:drop-shadow(0 3px 3px #59433235); }
        .room-cat small { font-size:10px; color:#594332; font-weight:bold; text-shadow:0 1px 3px white; }
        .room-sofa { position:absolute; right:7px; bottom:14px; width:65px; height:43px; z-index:2; }
        .sofa-back { position:absolute; width:100%; height:35px; background:#bba28a; border-radius:15px 15px 7px 7px; box-shadow:inset 0 4px 5px #ffffff35; }
        .sofa-seat { position:absolute; bottom:0; left:5px; right:5px; height:17px; background:#d4bba2; border-radius:8px; text-align:center; color:white; }
        .customizer { background:#fffdf9; border:1px solid #e9dccb; border-radius:20px; padding:15px; }
        .customizer h3 { margin:0; color:#80634b; font-size:17px; }
        .customizer-subtitle { color:#a58b74; font-size:11px; margin:3px 0 13px; }
        .character-switch { display:flex; gap:8px; margin-bottom:12px; }
        .character-switch button { flex:1; padding:10px; border-radius:12px; background:#f5eee6; color:#80634b; font-size:12px; }
        .character-switch button.selected { background:#80634b; color:white; }
        .custom-tabs { display:flex; gap:6px; overflow-x:auto; padding-bottom:10px; }
        .custom-tabs button { flex:1; min-width:62px; border-radius:12px; padding:9px 5px; background:#f5eee6; color:#80634b; font-size:12px; white-space:nowrap; }
        .custom-tabs button.active { background:#80634b; color:white; }
        .custom-section { display:grid; gap:15px; padding:12px 0; }
        .option-group h4,.pose-section h4 { margin:0 0 9px; color:#80634b; font-size:13px; }
        .option-list { display:flex; flex-wrap:wrap; gap:9px; align-items:center; }
        .color-option { width:32px; height:32px; border-radius:50%; border:3px solid white; box-shadow:0 0 0 1px #dfd0c0; cursor:pointer; }
        .color-option.active { box-shadow:0 0 0 2px #80634b; transform:scale(1.08); }
        .choice { padding:8px 12px; border-radius:11px; background:#f5eee6; color:#80634b; font-size:11px; cursor:pointer; }
        .choice.chosen { background:#80634b; color:white; }
        .pose-section { border-top:1px solid #eee3d7; padding-top:13px; }
        .pose-buttons { display:flex; gap:7px; flex-wrap:wrap; }
        .cat-editor { padding:13px; border:1px solid #eaded1; border-radius:15px; background:#fcf8f2; display:grid; gap:13px; }
        .cat-editor-heading { display:flex; align-items:center; gap:12px; }
        .cat-preview { width:70px; height:65px; display:grid; place-items:center; background:#f2e8dc; border-radius:15px; }
        .cat-preview svg { width:62px; height:58px; }
        .cat-editor-heading h4 { margin:0; color:#80634b; }
        .cat-editor-heading p { margin:4px 0; color:#a58b74; font-size:11px; }
        .cat-name-input { width:100%; border:1px solid #e4d5c5; background:white; color:#594332; border-radius:10px; padding:10px; outline:none; }
        .outfit-preview { display:flex; align-items:center; gap:14px; padding:10px; background:#f8f1e9; border-radius:15px; color:#80634b; }
        .outfit-preview svg { width:65px; height:105px; }
        .outfit-preview p { font-size:11px; color:#a58b74; margin:5px 0; }
        .room-loading { padding:70px 10px; text-align:center; color:#80634b; }
        @media(max-width:380px) {
          .bedroom { height:420px; }
          .room-person svg { width:105px; height:180px; }
          .bed { width:155px; }
          .room-cat svg { width:62px; height:60px; }
        }
      `}</style>
    </AppShell>
  );
}

function Character({ avatar }: { avatar: Avatar }) {
  const skin = avatar.skin;
  const hair = avatar.hair;
  const outfit = avatar.outfitColor;
  const isDress = avatar.outfit === "dress";
  const isSkirt = avatar.outfit === "sweater_skirt";
  const isHoodie = avatar.outfit === "hoodie";
  const isCardigan = avatar.outfit === "cardigan";
  const isOverall = avatar.outfit === "overalls";
  const isPajamas = avatar.outfit === "pajamas";

  return (
    <svg viewBox="0 0 140 230" role="img" aria-label="شخصية أنمي">
      <defs>
        <linearGradient id="animeSkin" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff1df" />
          <stop offset="100%" stopColor={skin} />
        </linearGradient>
        <linearGradient id="animeCloth" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".35" />
          <stop offset="45%" stopColor={outfit} />
          <stop offset="100%" stopColor="#594332" stopOpacity=".22" />
        </linearGradient>
        <linearGradient id="animeHair" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".4" />
          <stop offset="40%" stopColor={hair} />
          <stop offset="100%" stopColor="#201915" stopOpacity=".35" />
        </linearGradient>
      </defs>

      <g
        style={{
          transform: avatar.pose === "sit"
            ? "translateY(9px) scaleY(.9)"
            : avatar.pose === "sleep"
            ? "rotate(65deg) translate(32px,-32px)"
            : "none",
          transformOrigin: "70px 190px",
          transition: "transform .3s ease",
        }}
      >
        <ellipse cx="70" cy="219" rx="34" ry="5" fill="#594332" opacity=".15" />

        <path
          d={avatar.hairStyle === "short"
            ? "M33 67 Q20 5 70 7 Q120 5 107 70 L104 119 Q70 137 35 118 Z"
            : avatar.hairStyle === "bob"
            ? "M28 66 Q19 3 70 7 Q121 4 112 68 L109 139 Q70 154 31 138 Z"
            : avatar.hairStyle === "ponytail"
            ? "M34 60 Q19 7 70 8 Q119 5 107 66 L120 142 Q105 159 99 112 L38 112 Z"
            : "M29 66 Q19 4 70 7 Q121 4 111 68 L119 194 Q102 205 101 119 L38 119 L21 190 Z"}
          fill="url(#animeHair)"
        />

        {avatar.hairStyle === "ponytail" && (
          <path d="M104 38 Q139 70 118 151 Q111 128 96 96 Z" fill={hair} />
        )}

        <path d="M57 103 L56 127 Q70 140 84 127 L83 103 Z" fill="url(#animeSkin)" />

        {isDress || isSkirt ? (
          <>
            <path d="M49 164 L68 164 L64 211 L48 211 Z" fill="url(#animeSkin)" />
            <path d="M72 164 L91 164 L92 211 L76 211 Z" fill="url(#animeSkin)" />
          </>
        ) : (
          <>
            <path d="M47 158 L69 158 L67 211 L45 211 Z" fill="url(#animeCloth)" />
            <path d="M71 158 L93 158 L96 211 L74 211 Z" fill="url(#animeCloth)" />
          </>
        )}

        <path d="M43 205 Q52 201 65 207 L67 216 Q53 220 39 215 Z" fill="#80634b" />
        <path d="M75 207 Q87 201 97 207 L101 216 Q85 220 73 215 Z" fill="#80634b" />

        <path
          d={isDress
            ? "M48 125 Q70 115 92 125 L105 183 Q70 193 35 183 Z"
            : isSkirt
            ? "M48 125 Q70 116 92 125 L95 161 L45 161 Z"
            : "M46 125 Q70 114 94 125 L98 164 L42 164 Z"}
          fill="url(#animeCloth)"
          stroke="#ffffff"
          strokeOpacity=".6"
          strokeWidth="1.5"
        />

        {(isDress || isSkirt) && (
          <path
            d={isDress
              ? "M46 145 Q70 153 94 145 L111 188 Q70 199 29 188 Z"
              : "M47 151 Q70 158 93 151 L106 177 Q70 187 34 177 Z"}
            fill="url(#animeCloth)"
            stroke="#ffffff"
            strokeOpacity=".8"
            strokeWidth="1.5"
          />
        )}

        <path d="M47 128 Q34 128 31 151 L24 171 Q21 180 30 182 Q37 183 40 171 L56 143 Z" fill="url(#animeSkin)" />
        <path d="M93 128 Q106 128 109 151 L116 171 Q119 180 110 182 Q103 183 100 171 L84 143 Z" fill="url(#animeSkin)" />

        <path d="M47 126 Q35 128 31 150 L43 155 L57 137 Z" fill="url(#animeCloth)" />
        <path d="M93 126 Q105 128 109 150 L97 155 L83 137 Z" fill="url(#animeCloth)" />

        {isHoodie && (
          <>
            <path d="M51 124 Q70 106 89 124 L82 145 L58 145 Z" fill={outfit} />
            <path d="M58 144 Q70 152 82 144" fill="none" stroke="#ffffff" strokeWidth="2" />
            <path d="M62 146 L62 160 M78 146 L78 160" stroke="#ffffff" strokeWidth="1.5" />
          </>
        )}

        {isCardigan && (
          <>
            <path d="M50 125 L70 139 L65 168 L49 164 Z" fill="#ffffff" opacity=".25" />
            <path d="M90 125 L70 139 L75 168 L91 164 Z" fill="#ffffff" opacity=".25" />
            <path d="M70 139 L70 165" stroke="#ffffff" strokeWidth="2" />
            {[145, 153, 161].map((y) => <circle key={y} cx="73" cy={y} r="1.5" fill="#fff5df" />)}
          </>
        )}

        {isOverall && (
          <>
            <path d="M48 126 L56 121 L62 144 L54 148 Z" fill="#80634b" opacity=".7" />
            <path d="M92 126 L84 121 L78 144 L86 148 Z" fill="#80634b" opacity=".7" />
            <path d="M55 148 Q70 155 85 148 L86 177 L54 177 Z" fill="#80634b" opacity=".3" />
            <circle cx="57" cy="143" r="2" fill="#fff" />
            <circle cx="83" cy="143" r="2" fill="#fff" />
          </>
        )}

        {(avatar.outfit === "blouse_pants" || isPajamas) && (
          <path d="M55 123 L70 139 L85 123 L79 119 L70 128 L61 119 Z" fill="#fff5e8" />
        )}

        <ellipse cx="70" cy="69" rx="34" ry="44" fill="url(#animeSkin)" />
        <ellipse cx="36" cy="75" rx="6" ry="10" fill={skin} />
        <ellipse cx="104" cy="75" rx="6" ry="10" fill={skin} />

        <path
          d={avatar.hairStyle === "curly"
            ? "M37 65 Q19 45 35 23 Q43 1 57 17 Q71 -1 84 15 Q112 7 105 48 L101 68 Q87 39 70 47 Q52 59 37 65 Z"
            : avatar.hairStyle === "bangs"
            ? "M36 62 Q20 4 70 9 Q120 5 104 65 Q91 45 82 50 Q69 62 58 48 Q46 43 36 62 Z"
            : "M36 62 Q20 5 70 8 Q120 5 104 64 Q89 42 70 44 Q50 43 36 62 Z"}
          fill="url(#animeHair)"
        />

        <path d="M43 35 Q55 12 78 22" fill="none" stroke="#ffffff" strokeOpacity=".3" strokeWidth="4" strokeLinecap="round" />

        <path d="M42 69 Q53 59 63 70" fill="none" stroke={hair} strokeWidth="2.5" />
        <path d="M77 70 Q87 59 98 69" fill="none" stroke={hair} strokeWidth="2.5" />

        {avatar.eyes === "sleepy" ? (
          <>
            <path d="M43 77 Q53 83 63 77" fill="none" stroke={avatar.eyeColor} strokeWidth="3" />
            <path d="M77 77 Q87 83 97 77" fill="none" stroke={avatar.eyeColor} strokeWidth="3" />
          </>
        ) : (
          <>
            <ellipse cx="53" cy="79" rx={avatar.eyes === "round" ? 8 : 6} ry={avatar.eyes === "round" ? 12 : 9} fill="#fff" />
            <ellipse cx="87" cy="79" rx={avatar.eyes === "round" ? 8 : 6} ry={avatar.eyes === "round" ? 12 : 9} fill="#fff" />
            <ellipse cx="54" cy="80" rx="5" ry="8" fill={avatar.eyeColor} />
            <ellipse cx="88" cy="80" rx="5" ry="8" fill={avatar.eyeColor} />
            <ellipse cx="55" cy="77" rx="2.5" ry="3.5" fill="#fff" />
            <ellipse cx="89" cy="77" rx="2.5" ry="3.5" fill="#fff" />
            <circle cx="51" cy="85" r="1.5" fill="#fff" />
            <circle cx="85" cy="85" r="1.5" fill="#fff" />
          </>
        )}

        <path d="M68 91 Q70 94 72 91" fill="none" stroke="#bd8877" strokeWidth="1.5" />
        <path d="M62 101 Q70 108 78 101" fill="none" stroke="#a75f61" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="42" cy="96" rx="7" ry="4" fill="#ee9295" opacity=".4" />
        <ellipse cx="98" cy="96" rx="7" ry="4" fill="#ee9295" opacity=".4" />

        {avatar.accessory === "bow" && (
          <g fill="#d58f99" stroke="#fff0e8" strokeWidth="1">
            <path d="M88 29 Q65 9 70 34 L88 39 Z" />
            <path d="M89 29 Q112 9 107 34 L89 39 Z" />
            <circle cx="89" cy="34" r="4" />
          </g>
        )}

        {avatar.accessory === "glasses" && (
          <g fill="none" stroke="#80634b" strokeWidth="2">
            <circle cx="53" cy="79" r="11" />
            <circle cx="87" cy="79" r="11" />
            <path d="M64 79 L76 79" />
          </g>
        )}

        <path d="M42 158 Q49 166 49 178" fill="none" stroke="#ffffff" strokeOpacity=".35" strokeWidth="2" />
        <path d="M97 158 Q91 168 91 180" fill="none" stroke="#ffffff" strokeOpacity=".35" strokeWidth="2" />
      </g>
    </svg>
  );
}

function CatCharacter({ cat }: { cat: Cat }) {
  const color = cat.color;

  return (
    <svg viewBox="0 0 110 90" role="img" aria-label={`القطة ${cat.name}`}>
      <defs>
        <linearGradient id="catFur" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".3" />
          <stop offset="100%" stopColor="#594332" stopOpacity=".18" />
        </linearGradient>
      </defs>
      <g
        style={{
          transform: cat.pose === "sleep"
            ? "rotate(-12deg) translate(4px,8px)"
            : cat.pose === "walk"
            ? "translateY(-3px)"
            : "none",
          transformOrigin: "55px 65px",
          transition: "transform .3s ease",
        }}
      >
        <path d="M22 58 Q4 55 13 34 Q18 22 27 34" fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" />
        <ellipse cx="54" cy="62" rx="30" ry="19" fill={color} />
        <ellipse cx="54" cy="62" rx="30" ry="19" fill="url(#catFur)" />
        <path d="M35 72 L33 82 L43 82 L45 72" fill={color} />
        <path d="M65 72 L67 82 L77 82 L75 72" fill={color} />
        <path d="M24 31 L27 7 L44 24 Z" fill={color} />
        <path d="M59 24 L77 7 L78 34 Z" fill={color} />
        <path d="M30 20 L31 13 L39 24 Z" fill="#d99b9b" />
        <path d="M65 24 L75 14 L72 29 Z" fill="#d99b9b" />
        <ellipse cx="52" cy="37" rx="28" ry="23" fill={color} />
        <ellipse cx="42" cy="38" rx="3.5" ry="5" fill="#44352c" />
        <ellipse cx="62" cy="38" rx="3.5" ry="5" fill="#44352c" />
        <circle cx="43" cy="36" r="1.2" fill="white" />
        <circle cx="63" cy="36" r="1.2" fill="white" />
        <path d="M50 47 Q54 51 58 47" fill="none" stroke="#594332" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M51 44 Q54 41 57 44 L54 47 Z" fill="#d58f99" />
        <path d="M28 45 L9 41 M29 49 L10 52 M76 45 L94 41 M76 49 L95 52" stroke="#594332" strokeWidth="1" strokeLinecap="round" opacity=".7" />
        {cat.pose === "sleep" && (
          <g fill="#80634b" fontSize="11" fontWeight="bold">
            <text x="79" y="18">z</text><text x="88" y="9">z</text>
          </g>
        )}
      </g>
    </svg>
  );
}

function OptionGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="option-group">
      <h4>{title}</h4>
      <div className="option-list">{children}</div>
    </div>
  );
}

function Choice({
  value,
  current,
  label,
  onClick,
}: {
  value: string;
  current: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`choice ${current === value ? "chosen" : ""}`}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function ColorOption({
  color,
  active,
  onClick,
}: {
  color: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`اختيار اللون ${color}`}
      className={`color-option ${active ? "active" : ""}`}
      style={{ background: color }}
      onClick={onClick}
    />
  );
}
