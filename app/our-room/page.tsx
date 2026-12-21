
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

type RoomData = {
  avatars: Record<string, Avatar>;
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

const defaultRoom: RoomData = {
  avatars: {},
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
            <p>عالمنا الصغير</p>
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
          <div className="room-window">
            <span>☀</span>
            <div className="window-view">☁　☁</div>
          </div>

          <div className="room-shelf">
            📚 🌷 🪴
          </div>

          <div className="room-picture">♡</div>

          <div className="bed">
            <div className="pillow">♡</div>
            <div className="pillow">♡</div>
            <div className="blanket" />
          </div>

          <div className="night-table">
            <span>🪴</span>
            <span>🕯️</span>
          </div>

          <div className="room-rug" />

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

          <div className="room-sofa">
            <span>♡</span>
          </div>

          <div className="room-floor" />
        </section>

        <section className="customizer">
          <h3>✨ صممي شخصيتك</h3>
          <p className="customizer-subtitle">
            اختاري ملامحك وشعرك وملابسك بنفسك.
          </p>

          <div className="custom-tabs">
            {[
              ["face", "الوجه"],
              ["hair", "الشعر"],
              ["clothes", "الملابس"],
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
                    className={`choice ${
                      myAvatar.eyes === value ? "chosen" : ""
                    }`}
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
                    className={`choice ${
                      myAvatar.hairStyle === value ? "chosen" : ""
                    }`}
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
                    className={`choice ${
                      myAvatar.outfit === value ? "chosen" : ""
                    }`}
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
                    className={`choice ${
                      myAvatar.accessory === value ? "chosen" : ""
                    }`}
                    onClick={() => updateAvatar("accessory", value)}
                  >
                    {label}
                  </button>
                ))}
              </OptionGroup>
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
                  className={`choice ${
                    myAvatar.pose === value ? "chosen" : ""
                  }`}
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
          margin: 2px 0;
          color: #a58b74;
          font-size: 12px;
        }

        .room-save {
          color: #829b75;
          font-size: 11px;
        }

        .bedroom {
          height: 350px;
          border: 5px solid #e1cbb5;
          border-radius: 20px;
          position: relative;
          overflow: hidden;
          box-shadow: 0 6px 18px #80634b16;
        }

        .room-floor {
          position: absolute;
          bottom: 0;
          height: 24%;
          width: 100%;
          background: var(--floor);
          border-top: 5px solid #c9ad91;
          z-index: 0;
        }

        .room-window {
          position: absolute;
          top: 22px;
          left: 18px;
          width: 80px;
          height: 90px;
          border: 6px solid #fffaf2;
          border-radius: 8px;
          background: #d8e8e8;
          text-align: center;
          color: #c29b68;
          z-index: 1;
        }

        .window-view {
          font-size: 18px;
          padding-top: 8px;
        }

        .room-shelf {
          position: absolute;
          top: 24px;
          right: 18px;
          background: #c7a98c;
          padding: 8px;
          border-radius: 7px;
          z-index: 1;
        }

        .room-picture {
          position: absolute;
          top: 115px;
          right: 34px;
          width: 43px;
          height: 48px;
          display: grid;
          place-items: center;
          background: #fff8ee;
          border: 4px solid #c4a582;
          color: #c58d91;
          font-size: 23px;
          z-index: 1;
        }

        .bed {
          position: absolute;
          top: 165px;
          left: 50%;
          transform: translateX(-50%);
          width: 190px;
          height: 105px;
          border-radius: 20px 20px 8px 8px;
          background: var(--bed);
          border: 5px solid #fff9ef;
          z-index: 1;
          display: flex;
          justify-content: space-around;
          padding-top: 9px;
        }

        .pillow {
          width: 55px;
          height: 30px;
          border-radius: 12px;
          background: #fffaf3;
          text-align: center;
          color: #c49b89;
        }

        .blanket {
          position: absolute;
          bottom: 0;
          width: 100%;
          height: 37px;
          background: var(--bed);
          border-top: 2px solid #ffffff80;
        }

        .night-table {
          position: absolute;
          left: 8px;
          bottom: 95px;
          display: grid;
          gap: 4px;
          font-size: 20px;
          z-index: 2;
        }

        .room-rug {
          position: absolute;
          bottom: 10px;
          left: 50%;
          transform: translateX(-50%);
          width: 80%;
          height: 70px;
          background: #eee0cf;
          border-radius: 50%;
          z-index: 1;
        }

        .room-characters {
          position: absolute;
          bottom: 20px;
          left: 0;
          right: 0;
          z-index: 3;
          display: flex;
          justify-content: space-evenly;
          align-items: flex-end;
        }

        .room-person {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0;
          color: #80634b;
          font-size: 11px;
          font-weight: 700;
        }

        .room-person svg {
          width: 112px;
          height: 175px;
          overflow: visible;
        }

        .room-sofa {
          position: absolute;
          right: 8px;
          bottom: 12px;
          width: 70px;
          height: 42px;
          border-radius: 15px 15px 7px 7px;
          background: #bba28a;
          z-index: 2;
          text-align: center;
          color: white;
          padding-top: 5px;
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
          min-width: 65px;
          border-radius: 12px;
          padding: 9px 5px;
          background: #f5eee6;
          color: #80634b;
          font-size: 12px;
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

        .room-loading {
          padding: 70px 10px;
          text-align: center;
          color: #80634b;
        }

        @media (max-width: 380px) {
          .bedroom {
            height: 320px;
          }

          .room-person svg {
            width: 94px;
            height: 155px;
          }

          .bed {
            width: 155px;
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
    <svg viewBox="0 0 120 190" role="img" aria-label="شخصية كرتونية">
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

        <path
          d="M40 116 L40 130 L80 130 L80 116"
          fill={skin}
        />

        <path
          d="M30 130 Q60 115 90 130 L100 178 L20 178 Z"
          fill={outfit}
          stroke="#ffffff"
          strokeWidth="2"
        />

        {avatar.outfit === "dress" && (
          <path
            d="M30 140 Q60 127 90 140 L108 184 L12 184 Z"
            fill={outfit}
            stroke="#ffffff"
            strokeWidth="2"
          />
        )}

        {avatar.outfit === "pajamas" && (
          <>
            <path d="M32 174 L57 174 L55 190 L35 190 Z" fill={outfit} />
            <path d="M63 174 L88 174 L85 190 L65 190 Z" fill={outfit} />
          </>
        )}

        {avatar.outfit === "casual" && (
          <>
            <path d="M35 170 L56 170 L54 190 L34 190 Z" fill="#80634b" />
            <path d="M64 170 L85 170 L87 190 L66 190 Z" fill="#80634b" />
          </>
        )}

        <path
          d="M29 139 Q13 145 18 165"
          fill="none"
          stroke={skin}
          strokeWidth="11"
          strokeLinecap="round"
        />

        <path
          d="M91 139 Q107 145 102 165"
          fill="none"
          stroke={skin}
          strokeWidth="11"
          strokeLinecap="round"
        />

        <ellipse cx="60" cy="64" rx="34" ry="42" fill={skin} />

        <path
          d={
            avatar.hairStyle === "short"
              ? "M26 63 Q20 7 60 10 Q104 8 94 65 Q83 39 60 37 Q42 37 26 63 Z"
              : avatar.hairStyle === "bangs"
              ? "M26 62 Q18 7 60 9 Q104 7 94 62 Q80 38 72 47 Q60 60 48 43 Q37 38 26 62 Z"
              : "M26 61 Q18 7 60 9 Q104 7 94 62 Q80 39 60 36 Q42 38 26 61 Z"
          }
          fill={hair}
        />

        <path
          d="M42 65 Q48 60 54 65"
          fill="none"
          stroke="#694d42"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        <path
          d="M66 65 Q72 60 78 65"
          fill="none"
          stroke="#694d42"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {avatar.eyes === "round" ? (
          <>
            <ellipse cx="48" cy="75" rx="5" ry="7" fill="white" />
            <ellipse cx="72" cy="75" rx="5" ry="7" fill="white" />
            <circle cx="49" cy="76" r="3.5" fill={avatar.eyeColor} />
            <circle cx="73" cy="76" r="3.5" fill={avatar.eyeColor} />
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
          </>
        )}

        <path
          d="M57 84 Q60 87 63 84"
          fill="none"
          stroke="#bd8877"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        <path
          d="M53 96 Q60 102 68 96"
          fill="none"
          stroke="#a75f61"
          strokeWidth="2"
          strokeLinecap="round"
        />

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
