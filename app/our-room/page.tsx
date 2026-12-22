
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
const hairs = ["#594332", "#30231f", "#a87945", "#d6ad75", "#bd705d", "#8c789f"];
const eyes = ["#604638", "#252525", "#638b82", "#6686a8", "#96734d"];
const clothes = ["#c4a582", "#d9a7a0", "#a9b8a0", "#a9b8ca", "#b8a0c7", "#f0d9a6", "#80634b"];
const walls = ["#f5e8dc", "#eadce1", "#e3e9df", "#e5e4f0", "#f4e6cb"];
const floors = ["#d9c2aa", "#c5a98e", "#b8a995", "#d6c8b9"];
const beds = ["#e9d7c5", "#d9b9b9", "#c4d2c0", "#c6c9dd", "#e6d6a9"];
const catColors = ["#d5b99c", "#77716c", "#302b29", "#f0e5d5", "#bd987c", "#eeeeea", "#b47c68"];

export default function OurRoomPage() {
  const supabase = createClient();

  const [userId, setUserId] = useState("");
  const [room, setRoom] = useState<RoomData>(defaultRoom);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("face");

  useEffect(() => {
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | undefined;

    async function loadRoom() {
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
        .from("shared_data")
        .select("data")
        .eq("id", "our_room")
        .maybeSingle();

      if (!active) return;

      if (error) {
        alert("تعذر تحميل الغرفة: " + error.message);
      }

      if (data?.data) {
        setRoom({
          ...defaultRoom,
          ...data.data,
          avatars: data.data.avatars || {},
          cats: data.data.cats || defaultCats,
        });
      } else {
        setRoom(defaultRoom);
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

      if (error) {
        console.error("Room save error:", error.message);
      }

      setSaving(false);
    }, 700);

    return () => window.clearTimeout(timer);
  }, [room, userId, loading]);

  const myAvatar = room.avatars[userId] || defaultAvatar;

  const partnerId = Object.keys(room.avatars).find(
    (id) => id !== userId
  );

  const partnerAvatar = partnerId
    ? room.avatars[partnerId] || defaultAvatar
    : defaultAvatar;

  function updateAvatar(key: keyof Avatar, value: string) {
    setRoom((old) => ({
      ...old,
      avatars: {
        ...old.avatars,
        [userId]: {
          ...(old.avatars[userId] || defaultAvatar),
          [key]: value,
        },
      },
    }));
  }

  function updateRoomColor(
    key: "wallColor" | "floorColor" | "bedColor",
    value: string
  ) {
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
        <div className="room-loading">نجهز غرفتكما الصغيرة... ♡</div>
      </AppShell>
    );
  }

  return (
    <AppShell active="Our Room">
      <main className="our-room-page">
        <header className="room-title">
          <div>
            <h2>Our Little Room ♡</h2>
            <p>عالمنا الصغير، نحن وقططنا 🐾</p>
          </div>
          <span className="room-save">
            {saving ? "جارٍ الحفظ..." : "♡ محفوظ"}
          </span>
        </header>

        <section
          className="bedroom"
          style={{
            background: room.wallColor,
            ["--floor" as any]: room.floorColor,
            ["--bed" as any]: room.bedColor,
          }}
        >
          <div className="wall-decoration wall-left" />
          <div className="wall-decoration wall-right" />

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
            <span>📚</span>
            <span>🌷</span>
            <span>🪴</span>
          </div>

          <div className="room-picture">
            <span>♡</span>
            <small>together</small>
          </div>

          <div className="bed">
            <div className="bed-head" />
            <div className="pillow pillow-one">♡</div>
            <div className="pillow pillow-two">♡</div>
            <div className="blanket">
              <span>✿</span>
              <span>♡</span>
              <span>✿</span>
            </div>
            <div className="bed-foot" />
          </div>

          <div className="night-table">
            <span>🪴</span>
            <span>🕯️</span>
          </div>

          <div className="lamp">💡</div>

          <div className="room-rug">
            <span>✿</span>
            <span>♡</span>
            <span>✿</span>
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

          <div className="room-sofa">
            <div className="sofa-back" />
            <div className="sofa-seat">♡</div>
          </div>

          <div className="room-floor">
            <div className="floor-line" />
          </div>
        </section>

        <section className="customizer">
          <h3>✨ صممي عالمكما</h3>
          <p className="customizer-subtitle">
            غيّري مظهركما واعتني بقططكما وزيّني الغرفة.
          </p>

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
                  <ColorOption
                    key={c}
                    color={c}
                    active={myAvatar.skin === c}
                    onClick={() => updateAvatar("skin", c)}
                  />
                ))}
              </OptionGroup>

              <OptionGroup title="لون العينين">
                {eyes.map((c) => (
                  <ColorOption
                    key={c}
                    color={c}
                    active={myAvatar.eyeColor === c}
                    onClick={() => updateAvatar("eyeColor", c)}
                  />
                ))}
              </OptionGroup>

              <OptionGroup title="شكل العينين">
                {[
                  ["round", "واسعة"],
                  ["soft", "ناعمة"],
                  ["sleepy", "ناعسة"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={`choice ${myAvatar.eyes === value ? "chosen" : ""}`}
                    onClick={() => updateAvatar("eyes", value)}
                  >
                    {label}
                  </button>
                ))}
              </OptionGroup>
            </div>
          )}

          {tab === "hair" && (
            <div className="custom-section">
              <OptionGroup title="لون الشعر">
                {hairs.map((c) => (
                  <ColorOption
                    key={c}
                    color={c}
                    active={myAvatar.hair === c}
                    onClick={() => updateAvatar("hair", c)}
                  />
                ))}
              </OptionGroup>

              <OptionGroup title="تسريحة الشعر">
                {[
                  ["long", "طويل"],
                  ["short", "قصير"],
                  ["curly", "كيرلي"],
                  ["ponytail", "ذيل حصان"],
                  ["bob", "كاريه"],
                  ["bangs", "مع غرة"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={`choice ${myAvatar.hairStyle === value ? "chosen" : ""}`}
                    onClick={() => updateAvatar("hairStyle", value)}
                  >
                    {label}
                  </button>
                ))}
              </OptionGroup>
            </div>
          )}

          {tab === "clothes" && (
            <div className="custom-section">
              <OptionGroup title="نوع الملابس">
                {[
                  ["dress", "فستان"],
                  ["pajamas", "بيجامة"],
                  ["casual", "بلوزة وبنطال"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={`choice ${myAvatar.outfit === value ? "chosen" : ""}`}
                    onClick={() => updateAvatar("outfit", value)}
                  >
                    {label}
                  </button>
                ))}
              </OptionGroup>

              <OptionGroup title="لون الملابس">
                {clothes.map((c) => (
                  <ColorOption
                    key={c}
                    color={c}
                    active={myAvatar.outfitColor === c}
                    onClick={() => updateAvatar("outfitColor", c)}
                  />
                ))}
              </OptionGroup>

              <OptionGroup title="الإكسسوارات">
                {[
                  ["none", "بدون"],
                  ["bow", "فيونكة"],
                  ["glasses", "نظارات"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={`choice ${myAvatar.accessory === value ? "chosen" : ""}`}
                    onClick={() => updateAvatar("accessory", value)}
                  >
                    {label}
                  </button>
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
                      onChange={(e) =>
                        updateCat(index, "name", e.target.value)
                      }
                      placeholder="اسم قطتك..."
                    />
                  </OptionGroup>

                  <OptionGroup title="لون الفرو">
                    {catColors.map((color) => (
                      <ColorOption
                        key={color}
                        color={color}
                        active={cat.color === color}
                        onClick={() => updateCat(index, "color", color)}
                      />
                    ))}
                  </OptionGroup>

                  <OptionGroup title="ماذا تفعل؟">
                    {[
                      ["sit", "🐈 جالسة"],
                      ["walk", "🐾 تتجول"],
                      ["sleep", "😴 نائمة"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        className={`choice ${cat.pose === value ? "chosen" : ""}`}
                        onClick={() => updateCat(index, "pose", value)}
                      >
                        {label}
                      </button>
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
                  <ColorOption
                    key={c}
                    color={c}
                    active={room.wallColor === c}
                    onClick={() => updateRoomColor("wallColor", c)}
                  />
                ))}
              </OptionGroup>

              <OptionGroup title="لون الأرضية">
                {floors.map((c) => (
                  <ColorOption
                    key={c}
                    color={c}
                    active={room.floorColor === c}
                    onClick={() => updateRoomColor("floorColor", c)}
                  />
                ))}
              </OptionGroup>

              <OptionGroup title="لون السرير">
                {beds.map((c) => (
                  <ColorOption
                    key={c}
                    color={c}
                    active={room.bedColor === c}
                    onClick={() => updateRoomColor("bedColor", c)}
                  />
                ))}
              </OptionGroup>
            </div>
          )}

          <div className="pose-section">
            <h4>ماذا تفعل شخصيتك؟</h4>
            <div className="pose-buttons">
              {[
                ["stand", "🚶 وقوف"],
                ["sit", "🪑 جلوس"],
                ["sleep", "😴 نوم"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  className={`choice ${myAvatar.pose === value ? "chosen" : ""}`}
                  onClick={() => updateAvatar("pose", value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      <style jsx global>{`
        .our-room-page {
          display: grid;
          gap: 14px;
          padding-bottom: 20px;
        }

        .room-title {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .room-title h2 {
          margin: 0;
          color: #80634b;
          font-size: 22px;
        }

        .room-title p {
          margin: 3px 0;
          color: #a58b74;
          font-size: 12px;
        }

        .room-save {
          color: #829b75;
          font-size: 11px;
        }

        .bedroom {
          height: 440px;
          border: 5px solid #e1cbb5;
          border-radius: 20px;
          position: relative;
          overflow: hidden;
          box-shadow: 0 8px 22px #80634b20;
          background-image:
            linear-gradient(#ffffff13 1px, transparent 1px),
            linear-gradient(90deg, #ffffff13 1px, transparent 1px);
          background-size: 35px 35px;
        }

        .wall-decoration {
          position: absolute;
          top: 0;
          width: 15px;
          height: 100%;
          background: #ffffff20;
        }

        .wall-left { left: 0; }
        .wall-right { right: 0; }

        .room-floor {
          position: absolute;
          bottom: 0;
          height: 25%;
          width: 100%;
          background:
            repeating-linear-gradient(
              90deg,
              transparent 0 68px,
              #80634b13 69px 71px
            ),
            var(--floor);
          border-top: 5px solid #c9ad91;
          z-index: 0;
        }

        .floor-line {
          height: 100%;
          background: repeating-linear-gradient(
            0deg,
            transparent 0 28px,
            #80634b12 29px 30px
          );
        }

        .room-window {
          position: absolute;
          top: 25px;
          left: 20px;
          width: 88px;
          height: 105px;
          border: 7px solid #fffaf2;
          border-radius: 9px;
          background: #d8e8e8;
          box-shadow: 2px 4px 9px #80634b30;
          z-index: 1;
          overflow: hidden;
        }

        .window-sky {
          height: 100%;
          background: linear-gradient(#b9d9e7, #edf1dc);
          position: relative;
          text-align: center;
          color: #d6a75f;
          padding-top: 6px;
        }

        .window-sky span { font-size: 20px; }
        .window-sky i {
          position: absolute;
          color: white;
          font-style: normal;
          font-size: 16px;
        }
        .window-sky i:nth-child(2) { top: 32px; left: 8px; }
        .window-sky i:nth-child(3) { top: 45px; right: 5px; }

        .window-cross {
          position: absolute;
          background: #fffaf2;
          z-index: 2;
        }

        .window-cross.vertical {
          width: 5px;
          height: 100%;
          left: 50%;
          top: 0;
        }

        .window-cross.horizontal {
          height: 5px;
          width: 100%;
          top: 50%;
          left: 0;
        }

        .curtain {
          position: absolute;
          top: -4px;
          height: 110%;
          width: 13px;
          background: #d9b9b9;
          z-index: 3;
        }

        .curtain-left { left: -7px; }
        .curtain-right { right: -7px; }

        .room-shelf {
          position: absolute;
          top: 28px;
          right: 18px;
          background: #b58f70;
          border-radius: 5px;
          padding: 8px;
          display: flex;
          gap: 5px;
          box-shadow: 0 4px 6px #80634b25;
          z-index: 1;
        }

        .room-picture {
          position: absolute;
          top: 120px;
          right: 35px;
          width: 55px;
          height: 62px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          background: #fff8ee;
          border: 5px solid #c4a582;
          color: #c58d91;
          box-shadow: 0 3px 8px #80634b20;
          z-index: 1;
        }

        .room-picture span { font-size: 23px; }
        .room-picture small { font-size: 7px; color: #80634b; }

        .bed {
          position: absolute;
          top: 185px;
          left: 50%;
          transform: translateX(-50%);
          width: 190px;
          height: 115px;
          border-radius: 18px;
          background: var(--bed);
          border: 5px solid #fff9ef;
          box-shadow: 0 6px 12px #80634b30;
          z-index: 1;
          display: flex;
          justify-content: space-around;
          padding-top: 12px;
        }

        .bed-head {
          position: absolute;
          top: -17px;
          left: -5px;
          right: -5px;
          height: 22px;
          background: #b58f70;
          border-radius: 12px 12px 3px 3px;
          z-index: -1;
        }

        .pillow {
          width: 58px;
          height: 31px;
          border-radius: 12px;
          background: #fffaf3;
          text-align: center;
          color: #c49b89;
          box-shadow: inset 0 -3px 4px #80634b12;
        }

        .blanket {
          position: absolute;
          bottom: 0;
          width: 100%;
          height: 48px;
          background: linear-gradient(135deg, var(--bed), #ffffff55);
          border-top: 2px solid #ffffff80;
          display: flex;
          justify-content: space-around;
          align-items: center;
          color: #b58f70;
        }

        .bed-foot {
          position: absolute;
          bottom: -9px;
          left: 12px;
          right: 12px;
          height: 8px;
          background: #a98263;
          border-radius: 4px;
        }

        .night-table {
          position: absolute;
          left: 8px;
          bottom: 105px;
          display: grid;
          gap: 4px;
          font-size: 20px;
          z-index: 2;
        }

        .lamp {
          position: absolute;
          right: 12px;
          bottom: 125px;
          font-size: 23px;
          z-index: 2;
        }

        .room-rug {
          position: absolute;
          bottom: 8px;
          left: 50%;
          transform: translateX(-50%);
          width: 85%;
          height: 90px;
          background: #eee0cf;
          border: 3px solid #d9c2aa;
          border-radius: 50%;
          z-index: 1;
          display: flex;
          align-items: center;
          justify-content: space-evenly;
          color: #c4a582;
          opacity: .9;
        }

        .room-characters {
          position: absolute;
          bottom: 30px;
          left: 0;
          right: 0;
          z-index: 4;
          display: flex;
          justify-content: space-evenly;
          align-items: flex-end;
          pointer-events: none;
        }

        .room-person,
        .room-cat {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0;
          color: #80634b;
          font-size: 11px;
          font-weight: 700;
          text-shadow: 0 1px 2px #fff;
        }

        .room-person svg {
          width: 112px;
          height: 175px;
          overflow: visible;
          filter: drop-shadow(0 4px 3px #80634b25);
        }

        .room-cats {
          position: absolute;
          bottom: 18px;
          left: 0;
          right: 0;
          z-index: 5;
          display: flex;
          justify-content: space-around;
          align-items: flex-end;
          pointer-events: none;
        }

        .room-cat svg {
          width: 73px;
          height: 70px;
          overflow: visible;
          filter: drop-shadow(0 3px 3px #59433235);
        }

        .room-cat small {
          font-size: 10px;
          color: #594332;
          font-weight: bold;
          text-shadow: 0 1px 3px white;
        }

        .room-sofa {
          position: absolute;
          right: 7px;
          bottom: 14px;
          width: 65px;
          height: 43px;
          z-index: 2;
        }

        .sofa-back {
          position: absolute;
          width: 100%;
          height: 35px;
          background: #bba28a;
          border-radius: 15px 15px 7px 7px;
          box-shadow: inset 0 4px 5px #ffffff35;
        }

        .sofa-seat {
          position: absolute;
          bottom: 0;
          left: 5px;
          right: 5px;
          height: 17px;
          background: #d4bba2;
          border-radius: 8px;
          text-align: center;
          color: white;
        }

        .customizer {
          background: #fffdf9;
          border: 1px solid #e9dccb;
          border-radius: 20px;
          padding: 15px;
        }

        .customizer h3 {
          margin: 0;
          color: #80634b;
          font-size: 17px;
        }

        .customizer-subtitle {
          color: #a58b74;
          font-size: 11px;
          margin: 3px 0 13px;
        }

        .custom-tabs {
          display: flex;
          gap: 6px;
          overflow-x: auto;
          padding-bottom: 10px;
        }

        .custom-tabs button {
          flex: 1;
          min-width: 62px;
          border-radius: 12px;
          padding: 9px 5px;
          background: #f5eee6;
          color: #80634b;
          font-size: 12px;
          white-space: nowrap;
        }

        .custom-tabs button.active {
          background: #80634b;
          color: white;
        }

        .custom-section {
          display: grid;
          gap: 15px;
          padding: 12px 0;
        }

        .option-group h4,
        .pose-section h4 {
          margin: 0 0 9px;
          color: #80634b;
          font-size: 13px;
        }

        .option-list {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
          align-items: center;
        }

        .color-option {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          border: 3px solid white;
          box-shadow: 0 0 0 1px #dfd0c0;
        }

        .color-option.active {
          box-shadow: 0 0 0 2px #80634b;
          transform: scale(1.08);
        }

        .choice {
          padding: 8px 12px;
          border-radius: 11px;
          background: #f5eee6;
          color: #80634b;
          font-size: 11px;
        }

        .choice.chosen {
          background: #80634b;
          color: white;
        }

        .pose-section {
          border-top: 1px solid #eee3d7;
          padding-top: 13px;
        }

        .pose-buttons {
          display: flex;
          gap: 7px;
          flex-wrap: wrap;
        }

        .cat-editor {
          padding: 13px;
          border: 1px solid #eaded1;
          border-radius: 15px;
          background: #fcf8f2;
          display: grid;
          gap: 13px;
        }

        .cat-editor-heading {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .cat-preview {
          width: 70px;
          height: 65px;
          display: grid;
          place-items: center;
          background: #f2e8dc;
          border-radius: 15px;
        }

        .cat-preview svg {
          width: 62px;
          height: 58px;
        }

        .cat-editor-heading h4 {
          margin: 0;
          color: #80634b;
        }

        .cat-editor-heading p {
          margin: 4px 0;
          color: #a58b74;
          font-size: 11px;
        }

        .cat-name-input {
          width: 100%;
          border: 1px solid #e4d5c5;
          background: white;
          color: #594332;
          border-radius: 10px;
          padding: 10px;
          outline: none;
        }

        .room-loading {
          padding: 70px 10px;
          text-align: center;
          color: #80634b;
        }

        @media (max-width: 380px) {
          .bedroom { height: 410px; }
          .room-person svg {
            width: 94px;
            height: 155px;
          }
          .bed { width: 155px; }
          .room-cat svg {
            width: 62px;
            height: 60px;
          }
        }
      `}</style>
    </AppShell>
  );
}

function Character({ avatar }: { avatar: Avatar }) {
  const hair = avatar.hair;
  const skin = avatar.skin;
  const outfit = avatar.outfitColor;

  return (
    <svg viewBox="0 0 120 190" role="img" aria-label="شخصية">
      <defs>
        <linearGradient id="skinShade" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".3" />
          <stop offset="100%" stopColor="#8b5540" stopOpacity=".12" />
        </linearGradient>
        <linearGradient id="hairShade" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".22" />
          <stop offset="100%" stopColor="#000000" stopOpacity=".18" />
        </linearGradient>
        <linearGradient id="dressShade" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".25" />
          <stop offset="100%" stopColor="#594332" stopOpacity=".13" />
        </linearGradient>
      </defs>

      <g
        style={{
          transform:
            avatar.pose === "sit"
              ? "translateY(10px) scaleY(.88)"
              : avatar.pose === "sleep"
              ? "rotate(65deg) translate(35px,-35px)"
              : "none",
          transformOrigin: "60px 150px",
          transition: "transform .3s ease",
        }}
      >
        <ellipse cx="60" cy="181" rx="32" ry="5" fill="#594332" opacity=".12" />

        <path
          d="M42 118 L40 137 L80 137 L78 118"
          fill={skin}
        />

        <path
          d="M30 132 Q60 116 90 132 L101 178 Q60 186 19 178 Z"
          fill={outfit}
          stroke="#ffffff"
          strokeWidth="1.5"
        />
        <path
          d="M30 132 Q60 116 90 132 L101 178 Q60 186 19 178 Z"
          fill="url(#dressShade)"
        />

        {avatar.outfit === "dress" && (
          <path
            d="M30 142 Q60 128 90 142 L109 184 L11 184 Z"
            fill={outfit}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        )}

        {avatar.outfit === "pajamas" && (
          <>
            <path d="M34 174 L57 174 L55 190 L35 190 Z" fill={outfit} />
            <path d="M63 174 L86 174 L85 190 L65 190 Z" fill={outfit} />
          </>
        )}

        {avatar.outfit === "casual" && (
          <>
            <path d="M35 170 L56 170 L54 190 L34 190 Z" fill="#80634b" />
            <path d="M64 170 L85 170 L87 190 L66 190 Z" fill="#80634b" />
          </>
        )}

        <path d="M30 139 Q13 145 18 165" fill="none" stroke={skin} strokeWidth="11" strokeLinecap="round" />
        <path d="M90 139 Q107 145 102 165" fill="none" stroke={skin} strokeWidth="11" strokeLinecap="round" />

        <path
          d={
            avatar.hairStyle === "short"
              ? "M29 65 Q20 4 60 9 Q105 7 94 68 L88 104 L32 104 Z"
              : avatar.hairStyle === "bob"
              ? "M25 66 Q18 5 60 9 Q104 5 95 66 L94 100 Q60 120 26 100 Z"
              : avatar.hairStyle === "ponytail"
              ? "M30 53 Q18 7 60 10 Q105 6 92 65 L100 100 L87 110 L32 105 Z"
              : "M23 65 Q15 4 60 8 Q108 5 97 65 L103 155 Q90 170 88 100 L32 100 L17 155 Z"
          }
          fill={hair}
        />

        {avatar.hairStyle === "ponytail" && (
          <path d="M91 48 Q115 75 103 125 Q94 111 86 78" fill={hair} />
        )}

        <ellipse cx="60" cy="64" rx="34" ry="42" fill={skin} />
        <ellipse cx="60" cy="64" rx="34" ry="42" fill="url(#skinShade)" />

        <path
          d={
            avatar.hairStyle === "short"
              ? "M26 63 Q20 7 60 10 Q104 8 94 65 Q83 39 60 37 Q42 37 26 63 Z"
              : avatar.hairStyle === "bangs"
              ? "M26 62 Q18 7 60 9 Q104 7 94 62 Q80 38 72 47 Q60 60 48 43 Q37 38 26 62 Z"
              : avatar.hairStyle === "curly"
              ? "M26 64 Q12 30 28 19 Q31 -1 53 12 Q70 -1 82 13 Q111 12 94 64 Q80 38 60 36 Q42 38 26 64 Z"
              : "M26 61 Q18 7 60 9 Q104 7 94 62 Q80 39 60 36 Q42 38 26 61 Z"
          }
          fill={hair}
        />

        <path
          d="M27 55 Q22 20 50 15"
          fill="none"
          stroke="#ffffff"
          strokeOpacity=".18"
          strokeWidth="4"
          strokeLinecap="round"
        />

        <path d="M42 65 Q48 60 54 65" fill="none" stroke="#694d42" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M66 65 Q72 60 78 65" fill="none" stroke="#694d42" strokeWidth="2.5" strokeLinecap="round" />

        {avatar.eyes === "round" ? (
          <>
            <ellipse cx="48" cy="75" rx="5.5" ry="7" fill="white" />
            <ellipse cx="72" cy="75" rx="5.5" ry="7" fill="white" />
            <ellipse cx="49" cy="76" rx="3.5" ry="4.5" fill={avatar.eyeColor} />
            <ellipse cx="73" cy="76" rx="3.5" ry="4.5" fill={avatar.eyeColor} />
            <circle cx="50" cy="74" r="1.5" fill="white" />
            <circle cx="74" cy="74" r="1.5" fill="white" />
          </>
        ) : avatar.eyes === "sleepy" ? (
          <>
            <path d="M42 75 Q49 80 56 75" fill="none" stroke={avatar.eyeColor} strokeWidth="3" />
            <path d="M64 75 Q72 80 79 75" fill="none" stroke={avatar.eyeColor} strokeWidth="3" />
          </>
        ) : (
          <>
            <ellipse cx="49" cy="75" rx="4" ry="5" fill={avatar.eyeColor} />
            <ellipse cx="72" cy="75" rx="4" ry="5" fill={avatar.eyeColor} />
            <circle cx="50" cy="74" r="1.3" fill="white" />
            <circle cx="73" cy="74" r="1.3" fill="white" />
          </>
        )}

        <path d="M57 84 Q60 87 63 84" fill="none" stroke="#bd8877" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M53 96 Q60 102 68 96" fill="none" stroke="#a75f61" strokeWidth="2" strokeLinecap="round" />

        <circle cx="37" cy="89" r="6" fill="#e99b98" opacity=".35" />
        <circle cx="83" cy="89" r="6" fill="#e99b98" opacity=".35" />

        {avatar.accessory === "bow" && (
          <g fill="#d58f99">
            <path d="M76 25 Q60 8 64 30 L77 34 Z" />
            <path d="M78 25 Q96 8 91 31 L78 34 Z" />
            <circle cx="77" cy="29" r="4" />
          </g>
        )}

        {avatar.accessory === "glasses" && (
          <g fill="none" stroke="#80634b" strokeWidth="2">
            <circle cx="48" cy="75" r="10" />
            <circle cx="72" cy="75" r="10" />
            <path d="M58 75 L62 75" />
          </g>
        )}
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
          transform:
            cat.pose === "sleep"
              ? "rotate(-12deg) translate(4px,8px)"
              : cat.pose === "walk"
              ? "translateY(-3px)"
              : "none",
          transformOrigin: "55px 65px",
          transition: "transform .3s ease",
        }}
      >
        <path
          d="M22 58 Q4 55 13 34 Q18 22 27 34"
          fill="none"
          stroke={color}
          strokeWidth="9"
          strokeLinecap="round"
        />

        <ellipse cx="54" cy="62" rx="30" ry="19" fill={color} />
        <ellipse cx="54" cy="62" rx="30" ry="19" fill="url(#catFur)" />

        <path d="M35 72 L33 82 L43 82 L45 72" fill={color} />
        <path d="M65 72 L67 82 L77 82 L75 72" fill={color} />

        <path d="M24 31 L27 7 L44 24 Z" fill={color} />
        <path d="M59 24 L77 7 L78 34 Z" fill={color} />

        <path d="M30 20 L31 13 L39 24 Z" fill="#d99b9b" />
        <path d="M65 24 L75 14 L72 29 Z" fill="#d99b9b" />

        <ellipse cx="52" cy="37" rx="28" ry="23" fill={color} />
        <ellipse cx="52" cy="37" rx="28" ry="23" fill="url(#catFur)" />

        <ellipse cx="42" cy="38" rx="3.5" ry="5" fill="#44352c" />
        <ellipse cx="62" cy="38" rx="3.5" ry="5" fill="#44352c" />
        <circle cx="43" cy="36" r="1.2" fill="white" />
        <circle cx="63" cy="36" r="1.2" fill="white" />

        <path d="M50 47 Q54 51 58 47" fill="none" stroke="#594332" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M51 44 Q54 41 57 44 L54 47 Z" fill="#d58f99" />

        <path d="M28 45 L9 41 M29 49 L10 52 M76 45 L94 41 M76 49 L95 52"
          stroke="#594332"
          strokeWidth="1"
          strokeLinecap="round"
          opacity=".7"
        />

        {cat.pose === "sleep" && (
          <g fill="#80634b" fontSize="11" fontWeight="bold">
            <text x="79" y="18">z</text>
            <text x="88" y="9">z</text>
          </g>
        )}
      </g>
    </svg>
  );
}

function OptionGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="option-group">
      <h4>{title}</h4>
      <div className="option-list">{children}</div>
    </div>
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
