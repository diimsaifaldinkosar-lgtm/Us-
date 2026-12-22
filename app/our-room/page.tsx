
"use client";

import { useEffect, useId, useState } from "react";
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
  outfitColor2: string;
  accessory: string;
  pose: string;
};

type Pet = {
  name: string;
  color: string;
  pose: string;
};

type RoomData = {
  avatars: Record<string, Avatar>;
  pets: Record<string, Pet>;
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
  outfitColor2: "#80634b",
  accessory: "none",
  pose: "stand",
};

const defaultPet: Pet = {
  name: "لولو",
  color: "#d5b99c",
  pose: "sit",
};

const defaultRoom: RoomData = {
  avatars: {},
  pets: {},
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
const petColors = ["#d5b99c", "#77716c", "#302b29", "#f0e5d5", "#bd987c", "#eeeeea", "#b47c68"];

const hairStyles = [
  ["long", "طويل"],
  ["short", "قصير"],
  ["curly", "كيرلي"],
  ["ponytail", "ذيل حصان"],
  ["bob", "كاريه"],
  ["bangs", "غرة"],
  ["braid", "ضفيرة"],
  ["twintails", "ذيلان"],
];

const outfits = [
  ["dress", "👗 فستان"],
  ["sweater_skirt", "كنزة وتنورة"],
  ["blouse_pants", "قميص وبنطال"],
  ["hoodie", "هودي"],
  ["cardigan", "كارديغان"],
  ["overalls", "أوفرول"],
  ["pajamas", "بيجامة"],
  ["casual", "كاجوال"],
];

function normalizeRoom(data: any, userId: string): RoomData {
  const avatars = data?.avatars || {};
  const pets = { ...(data?.pets || {}) };

  if (data?.cats && Object.keys(pets).length === 0) {
    const ids = Object.keys(avatars).sort();

    if (data.cats[0]) pets[ids[0] || userId] = data.cats[0];

    if (data.cats[1]) {
      if (ids[1]) pets[ids[1]] = data.cats[1];
      else pets["__pending_partner__"] = data.cats[1];
    }
  }

  const partnerId = Object.keys(avatars).find((id) => id !== userId);

  if (partnerId && pets["__pending_partner__"] && !pets[partnerId]) {
    pets[partnerId] = pets["__pending_partner__"];
    delete pets["__pending_partner__"];
  }

  const upgradedAvatars: Record<string, Avatar> = {};

  Object.keys(avatars).forEach((id) => {
    upgradedAvatars[id] = {
      ...defaultAvatar,
      ...avatars[id],
      outfitColor2: avatars[id]?.outfitColor2 || defaultAvatar.outfitColor2,
    };
  });

  return {
    ...defaultRoom,
    ...data,
    avatars: upgradedAvatars,
    pets,
  };
}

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

      setRoom(normalizeRoom(data?.data || {}, user.id));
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
            setRoom(normalizeRoom((payload.new as any).data, user.id));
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
  const myPet = room.pets[userId] || defaultPet;

  const partnerId = Object.keys(room.avatars).find((id) => id !== userId);
  const partnerAvatar = partnerId
    ? { ...defaultAvatar, ...room.avatars[partnerId] }
    : defaultAvatar;
  const partnerPet = partnerId ? room.pets[partnerId] || null : null;

  function updateAvatar(key: keyof Avatar, value: string) {
    if (!userId) return;

    setRoom((old) => ({
      ...old,
      avatars: {
        ...old.avatars,
        [userId]: {
          ...defaultAvatar,
          ...(old.avatars[userId] || {}),
          [key]: value,
        },
      },
    }));
  }

  function updateMyPet(key: keyof Pet, value: string) {
    if (!userId) return;

    setRoom((old) => ({
      ...old,
      pets: {
        ...old.pets,
        [userId]: {
          ...(old.pets[userId] || defaultPet),
          [key]: value,
        },
      },
    }));
  }

  function updateRoomColor(key: "wallColor" | "floorColor" | "bedColor", value: string) {
    setRoom((old) => ({ ...old, [key]: value }));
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
            <p>عالمنا الصغير، نحن وحيواناتنا الأليفة 🐾</p>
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
          <div className="room-window">
            <div className="window-sky"><span>☀</span><i>☁</i><i>☁</i></div>
            <div className="window-cross vertical" />
            <div className="window-cross horizontal" />
            <div className="curtain curtain-left" />
            <div className="curtain curtain-right" />
          </div>

          <div className="room-shelf"><span>📚</span><span>🌷</span><span>🪴</span></div>
          <div className="room-picture"><span>♡</span><small>together</small></div>
          <div className="fairy-lights">✦　·　✧　·　✦</div>

          <div className="bed">
            <div className="bed-head" />
            <div className="pillow pillow-one">♡</div>
            <div className="pillow pillow-two">♡</div>
            <div className="blanket"><span>✿</span><span>♡</span><span>✿</span></div>
            <div className="bed-foot" />
          </div>

          <div className="night-table"><span>🪴</span><span>🕯️</span></div>
          <div className="lamp">💡</div>
          <div className="room-rug"><span>✿</span><span>♡</span><span>✿</span></div>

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
              <small>صديقتي ♡</small>
            </div>
          </div>

          <div className="room-pets">
            <div className="room-pet">
              <PetCharacter pet={myPet} />
              <small>{myPet.name}</small>
            </div>
            {partnerPet && (
              <div className="room-pet">
                <PetCharacter pet={partnerPet} />
                <small>{partnerPet.name}</small>
              </div>
            )}
          </div>

          <div className="room-floor"><div className="floor-line" /></div>
        </section>

        <section className="customizer">
          <h3>✨ خصصي شخصيتك</h3>
          <p className="customizer-subtitle">
            مظهرك وحيوانك الأليف ملكك وحدك، وصديقتك تخصص شخصيتها بنفسها.
          </p>

          <div className="custom-tabs">
            {[
              ["face", "الوجه"],
              ["hair", "الشعر"],
              ["clothes", "الملابس"],
              ["pet", "حيواني 🐾"],
              ["room", "الغرفة"],
            ].map(([key, label]) => (
              <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>
                {label}
              </button>
            ))}
          </div>

          {tab === "face" && (
            <div className="custom-section">
              <OptionGroup title="لون البشرة">
                {skins.map((c) => <ColorOption key={c} color={c} active={myAvatar.skin === c} onClick={() => updateAvatar("skin", c)} />)}
              </OptionGroup>
              <OptionGroup title="لون العينين">
                {eyes.map((c) => <ColorOption key={c} color={c} active={myAvatar.eyeColor === c} onClick={() => updateAvatar("eyeColor", c)} />)}
              </OptionGroup>
              <OptionGroup title="شكل العينين">
                <Choice current={myAvatar.eyes} value="round" label="واسعة" onClick={() => updateAvatar("eyes", "round")} />
                <Choice current={myAvatar.eyes} value="soft" label="ناعمة" onClick={() => updateAvatar("eyes", "soft")} />
                <Choice current={myAvatar.eyes} value="sleepy" label="ناعسة" onClick={() => updateAvatar("eyes", "sleepy")} />
              </OptionGroup>
            </div>
          )}

          {tab === "hair" && (
            <div className="custom-section">
              <OptionGroup title="لون الشعر">
                {hairs.map((c) => <ColorOption key={c} color={c} active={myAvatar.hair === c} onClick={() => updateAvatar("hair", c)} />)}
              </OptionGroup>
              <OptionGroup title="تسريحة الشعر">
                {hairStyles.map(([value, label]) => (
                  <Choice key={value} current={myAvatar.hairStyle} value={value} label={label} onClick={() => updateAvatar("hairStyle", value)} />
                ))}
              </OptionGroup>
            </div>
          )}

          {tab === "clothes" && (
            <div className="custom-section">
              <div className="outfit-preview">
                <Character avatar={myAvatar} />
                <div>
                  <strong>إطلالتك الحالية ♡</strong>
                  <p>شاهدي شكل الملابس على الشخصية قبل اختيار لونها.</p>
                </div>
              </div>

              <OptionGroup title="اختاري تصميم الملابس">
                {outfits.map(([value, label]) => (
                  <Choice key={value} current={myAvatar.outfit} value={value} label={label} onClick={() => updateAvatar("outfit", value)} />
                ))}
              </OptionGroup>

              <OptionGroup title="اللون الأساسي">
                {clothes.map((c) => <ColorOption key={c} color={c} active={myAvatar.outfitColor === c} onClick={() => updateAvatar("outfitColor", c)} />)}
              </OptionGroup>

              <OptionGroup title="اللون الثاني (للتنورة أو البنطال أو البلوزة)">
                {clothes.map((c) => <ColorOption key={c} color={c} active={myAvatar.outfitColor2 === c} onClick={() => updateAvatar("outfitColor2", c)} />)}
              </OptionGroup>

              <OptionGroup title="الإكسسوارات">
                <Choice current={myAvatar.accessory} value="none" label="بدون" onClick={() => updateAvatar("accessory", "none")} />
                <Choice current={myAvatar.accessory} value="bow" label="🎀 فيونكة" onClick={() => updateAvatar("accessory", "bow")} />
                <Choice current={myAvatar.accessory} value="glasses" label="👓 نظارات" onClick={() => updateAvatar("accessory", "glasses")} />
              </OptionGroup>
            </div>
          )}

          {tab === "pet" && (
            <div className="custom-section">
              <div className="pet-editor-preview">
                <PetCharacter pet={myPet} />
                <div>
                  <strong>حيوانك الأليف ♡</strong>
                  <p>صديقتك لديها حيوانها الخاص وتخصصه بنفسها.</p>
                </div>
              </div>
              <OptionGroup title="اسم حيوانك">
                <input className="pet-name-input" value={myPet.name} maxLength={15} onChange={(e) => updateMyPet("name", e.target.value)} placeholder="اكتبي الاسم..." />
              </OptionGroup>
              <OptionGroup title="لون الفرو">
                {petColors.map((c) => <ColorOption key={c} color={c} active={myPet.color === c} onClick={() => updateMyPet("color", c)} />)}
              </OptionGroup>
              <OptionGroup title="الحركة">
                <Choice current={myPet.pose} value="sit" label="🐈 جالس" onClick={() => updateMyPet("pose", "sit")} />
                <Choice current={myPet.pose} value="walk" label="🐾 يتجول" onClick={() => updateMyPet("pose", "walk")} />
                <Choice current={myPet.pose} value="sleep" label="😴 نائم" onClick={() => updateMyPet("pose", "sleep")} />
              </OptionGroup>
            </div>
          )}

          {tab === "room" && (
            <div className="custom-section">
              <OptionGroup title="لون الجدران">
                {walls.map((c) => <ColorOption key={c} color={c} active={room.wallColor === c} onClick={() => updateRoomColor("wallColor", c)} />)}
              </OptionGroup>
              <OptionGroup title="لون الأرضية">
                {floors.map((c) => <ColorOption key={c} color={c} active={room.floorColor === c} onClick={() => updateRoomColor("floorColor", c)} />)}
              </OptionGroup>
              <OptionGroup title="لون السرير">
                {beds.map((c) => <ColorOption key={c} color={c} active={room.bedColor === c} onClick={() => updateRoomColor("bedColor", c)} />)}
              </OptionGroup>
            </div>
          )}

          <div className="pose-section">
            <h4>وضعية شخصيتك</h4>
            <div className="pose-buttons">
              <Choice current={myAvatar.pose} value="stand" label="🚶 وقوف" onClick={() => updateAvatar("pose", "stand")} />
              <Choice current={myAvatar.pose} value="sit" label="🪑 جلوس" onClick={() => updateAvatar("pose", "sit")} />
              <Choice current={myAvatar.pose} value="sleep" label="😴 نوم" onClick={() => updateAvatar("pose", "sleep")} />
            </div>
          </div>
        </section>
      </main>

      <style jsx global>{`
        .our-room-page{display:grid;gap:15px;padding-bottom:25px}
        .room-title{display:flex;align-items:center;justify-content:space-between}
        .room-title h2{margin:0;color:#80634b;font-size:22px}
        .room-title p{margin:4px 0;color:#a58b74;font-size:12px}
        .room-save{color:#829b75;font-size:11px}
        .bedroom{height:450px;border:5px solid #e1cbb5;border-radius:22px;position:relative;overflow:hidden;box-shadow:0 8px 22px #80634b20;background-image:radial-gradient(ellipse at 50% 20%,#fff8,transparent 65%),linear-gradient(#ffffff13 1px,transparent 1px),linear-gradient(90deg,#ffffff13 1px,transparent 1px);background-size:auto,35px 35px,35px 35px}
        .room-floor{position:absolute;bottom:0;height:25%;width:100%;background:repeating-linear-gradient(90deg,transparent 0 68px,#80634b13 69px 71px),var(--floor);border-top:5px solid #c9ad91;z-index:0}
        .floor-line{height:100%;background:repeating-linear-gradient(0deg,transparent 0 28px,#80634b12 29px 30px)}
        .room-window{position:absolute;top:25px;left:20px;width:88px;height:105px;border:7px solid #fffaf2;border-radius:9px;background:#d8e8e8;box-shadow:2px 4px 9px #80634b30;z-index:1;overflow:hidden}
        .window-sky{height:100%;background:linear-gradient(#b9d9e7,#edf1dc);position:relative;text-align:center;color:#d6a75f;padding-top:6px}
        .window-sky span{font-size:20px}.window-sky i{position:absolute;color:white;font-style:normal;font-size:16px}
        .window-sky i:nth-child(2){top:32px;left:8px}.window-sky i:nth-child(3){top:45px;right:5px}
        .window-cross{position:absolute;background:#fffaf2;z-index:2}.window-cross.vertical{width:5px;height:100%;left:50%;top:0}.window-cross.horizontal{height:5px;width:100%;top:50%;left:0}
        .curtain{position:absolute;top:-4px;height:110%;width:13px;background:#d9b9b9;z-index:3}.curtain-left{left:-7px}.curtain-right{right:-7px}
        .room-shelf{position:absolute;top:28px;right:18px;background:#b58f70;border-radius:5px;padding:8px;display:flex;gap:5px;box-shadow:0 4px 6px #80634b25;z-index:1}
        .room-picture{position:absolute;top:120px;right:35px;width:55px;height:62px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#fff8ee;border:5px solid #c4a582;color:#c58d91;box-shadow:0 3px 8px #80634b20;z-index:1}
        .room-picture span{font-size:23px}.room-picture small{font-size:7px;color:#80634b}
        .fairy-lights{position:absolute;top:155px;left:20px;color:#c49b70;font-size:13px;letter-spacing:4px}
        .bed{position:absolute;top:185px;left:50%;transform:translateX(-50%);width:190px;height:115px;border-radius:18px;background:var(--bed);border:5px solid #fff9ef;box-shadow:0 6px 12px #80634b30;z-index:1;display:flex;justify-content:space-around;padding-top:12px}
        .bed-head{position:absolute;top:-17px;left:-5px;right:-5px;height:22px;background:#b58f70;border-radius:12px 12px 3px 3px;z-index:-1}
        .pillow{width:58px;height:31px;border-radius:12px;background:#fffaf3;text-align:center;color:#c49b89;box-shadow:inset 0 -3px 4px #80634b12}
        .blanket{position:absolute;bottom:0;width:100%;height:48px;background:linear-gradient(135deg,var(--bed),#ffffff55);border-top:2px solid #ffffff80;display:flex;justify-content:space-around;align-items:center;color:#b58f70}
        .bed-foot{position:absolute;bottom:-9px;left:12px;right:12px;height:8px;background:#a98263;border-radius:4px}
        .night-table{position:absolute;left:8px;bottom:105px;display:grid;gap:4px;font-size:20px;z-index:2}.lamp{position:absolute;right:12px;bottom:125px;font-size:23px;z-index:2}
        .room-rug{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);width:85%;height:90px;background:#eee0cf;border:3px solid #d9c2aa;border-radius:50%;z-index:1;display:flex;align-items:center;justify-content:space-evenly;color:#c4a582;opacity:.9}
        .room-characters{position:absolute;bottom:30px;left:0;right:0;z-index:4;display:flex;justify-content:space-evenly;align-items:flex-end;pointer-events:none}
        .room-person,.room-pet{display:flex;flex-direction:column;align-items:center;color:#80634b;font-size:11px;font-weight:700;text-shadow:0 1px 2px #fff}
        .room-person svg{width:125px;height:205px;overflow:visible;filter:drop-shadow(0 5px 4px #80634b30)}
        .room-pets{position:absolute;bottom:12px;left:0;right:0;z-index:5;display:flex;justify-content:space-around;align-items:flex-end;pointer-events:none}
        .room-pet svg{width:70px;height:65px;filter:drop-shadow(0 3px 3px #59433235)}
        .room-pet small{font-size:10px;color:#594332;font-weight:bold;text-shadow:0 1px 3px white}
        .room-sofa{position:absolute;right:7px;bottom:14px;width:65px;height:43px;z-index:2}.sofa-back{position:absolute;width:100%;height:35px;background:#bba28a;border-radius:15px 15px 7px 7px;box-shadow:inset 0 4px 5px #ffffff35}
        .sofa-seat{position:absolute;bottom:0;left:5px;right:5px;height:17px;background:#d4bba2;border-radius:8px;text-align:center;color:white}
        .customizer{background:#fffdf9;border:1px solid #e9dccb;border-radius:20px;padding:15px}.customizer h3{margin:0;color:#80634b;font-size:17px}.customizer-subtitle{color:#a58b74;font-size:11px;margin:3px 0 13px}
        .custom-tabs{display:flex;gap:6px;overflow-x:auto;padding-bottom:10px}.custom-tabs button{flex:1;min-width:62px;border-radius:12px;padding:9px 5px;background:#f5eee6;color:#80634b;font-size:12px;white-space:nowrap}.custom-tabs button.active{background:#80634b;color:white}
        .custom-section{display:grid;gap:15px;padding:12px 0}.option-group h4,.pose-section h4{margin:0 0 9px;color:#80634b;font-size:13px}.option-list{display:flex;flex-wrap:wrap;gap:9px;align-items:center}
        .color-option{width:32px;height:32px;border-radius:50%;border:3px solid white;box-shadow:0 0 0 1px #dfd0c0;cursor:pointer}.color-option.active{box-shadow:0 0 0 2px #80634b;transform:scale(1.08)}
        .choice{padding:8px 12px;border-radius:11px;background:#f5eee6;color:#80634b;font-size:11px;cursor:pointer}.choice.chosen{background:#80634b;color:white}
        .pose-section{border-top:1px solid #eee3d7;padding-top:13px}.pose-buttons{display:flex;gap:7px;flex-wrap:wrap}
        .outfit-preview,.pet-editor-preview{display:flex;align-items:center;gap:14px;padding:10px;background:#f8f1e9;border-radius:15px;color:#80634b}
        .outfit-preview svg{width:75px;height:125px}.outfit-preview p,.pet-editor-preview p{font-size:11px;color:#a58b74;margin:5px 0}
        .pet-editor-preview svg{width:75px;height:70px}.pet-name-input{width:100%;border:1px solid #e4d5c5;background:white;color:#594332;border-radius:10px;padding:10px;outline:none}
        .room-loading{padding:70px 10px;text-align:center;color:#80634b}
        @media(max-width:380px){.bedroom{height:420px}.room-person svg{width:105px;height:180px}.bed{width:155px}.room-pet svg{width:58px;height:55px}}
      `}</style>
    </AppShell>
  );
}

function Character({ avatar }: { avatar: Avatar }) {
  const uid = useId().replace(/:/g, "");
  const skinId = `skin-${uid}`;
  const hairId = `hair-${uid}`;
  const clothId = `cloth-${uid}`;

  const skin = avatar.skin;
  const hair = avatar.hair;
  const top = avatar.outfitColor;
  const bottom = avatar.outfitColor2 || "#80634b";

  const dress = avatar.outfit === "dress";
  const skirt = avatar.outfit === "sweater_skirt";
  const blouse = avatar.outfit === "blouse_pants";
  const hoodie = avatar.outfit === "hoodie";
  const cardigan = avatar.outfit === "cardigan";
  const overall = avatar.outfit === "overalls";
  const pajamas = avatar.outfit === "pajamas";
  const casual = avatar.outfit === "casual";

  const pants = !dress && !skirt;

  const hairBack: Record<string, string> = {
    short: "M31 69 Q20 5 70 7 Q120 5 109 70 L105 125 Q70 140 35 125 Z",
    bob: "M27 68 Q19 4 70 7 Q121 4 113 68 L110 145 Q70 158 30 145 Z",
    ponytail: "M33 60 Q19 7 70 8 Q120 5 108 67 L119 145 Q106 160 99 112 Z",
    curly: "M29 69 Q12 40 28 18 Q34 -5 54 14 Q72 -5 87 14 Q119 8 109 65 L116 180 L25 180 Z",
    braid: "M30 67 Q20 5 70 7 Q120 5 109 68 L117 180 L25 180 Z",
    twintails: "M31 65 Q19 5 70 7 Q120 5 109 65 L119 165 L21 165 Z",
    bangs: "M30 67 Q20 5 70 7 Q120 5 109 67 L115 180 L25 180 Z",
    long: "M29 67 Q19 4 70 7 Q121 4 111 68 L119 194 Q103 205 101 119 L38 119 L21 190 Z",
  };

  return (
    <svg viewBox="0 0 140 230" role="img" aria-label="شخصية أنمي">
      <defs>
        <linearGradient id={skinId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff1df" />
          <stop offset="100%" stopColor={skin} />
        </linearGradient>
        <linearGradient id={hairId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".4" />
          <stop offset="40%" stopColor={hair} />
          <stop offset="100%" stopColor="#201915" stopOpacity=".4" />
        </linearGradient>
        <linearGradient id={clothId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".3" />
          <stop offset="45%" stopColor={top} />
          <stop offset="100%" stopColor="#594332" stopOpacity=".18" />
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
        <ellipse cx="70" cy="220" rx="35" ry="5" fill="#594332" opacity=".15" />

        <path d={hairBack[avatar.hairStyle] || hairBack.long} fill={`url(#${hairId})`} />

        {avatar.hairStyle === "ponytail" && (
          <path d="M105 38 Q139 70 118 151 Q111 128 96 96 Z" fill={hair} />
        )}
        {avatar.hairStyle === "twintails" && (
          <>
            <path d="M34 49 Q8 72 23 143 Q42 124 43 85 Z" fill={hair} />
            <path d="M106 49 Q132 72 117 143 Q98 124 97 85 Z" fill={hair} />
          </>
        )}
        {avatar.hairStyle === "braid" && (
          <path d="M103 60 Q125 90 109 112 Q127 131 105 147 Q124 165 105 185" fill="none" stroke={hair} strokeWidth="13" strokeLinecap="round" />
        )}

        {/* الساقان والحذاء */}
        {pants ? (
          <>
            <path d="M48 157 L69 157 L67 207 L44 207 Z" fill={`url(#${clothId})`} />
            <path d="M71 157 L92 157 L96 207 L73 207 Z" fill={`url(#${clothId})`} />
            <path d="M48 202 L66 202 L66 207 L44 207 Z" fill={bottom} />
            <path d="M75 202 L94 202 L96 207 L73 207 Z" fill={bottom} />
          </>
        ) : (
          <>
            <path d="M49 172 L67 172 L64 209 L48 209 Z" fill={`url(#${skinId})`} />
            <path d="M73 172 L91 172 L92 209 L76 209 Z" fill={`url(#${skinId})`} />
          </>
        )}

        <path d="M43 204 Q52 200 65 206 L67 216 Q52 220 39 215 Z" fill="#80634b" />
        <path d="M75 206 Q87 200 97 206 L101 216 Q85 220 73 215 Z" fill="#80634b" />

        {/* الملابس الأساسية */}
        {dress && (
          <>
            <path d="M49 124 Q70 114 91 124 L97 159 Q70 168 43 159 Z" fill={`url(#${clothId})`} stroke="#fff" strokeWidth="1.5" />
            <path d="M44 151 Q70 160 96 151 L113 190 Q70 204 27 190 Z" fill={`url(#${clothId})`} stroke="#fff" strokeWidth="1.5" />
            <path d="M44 151 Q70 160 96 151" fill="none" stroke={bottom} strokeWidth="3" />
            <path d="M38 177 Q70 185 102 177 M34 186 Q70 195 106 186" fill="none" stroke="#ffffff" strokeOpacity=".65" strokeWidth="1.5" />
            <path d="M61 122 L70 135 L79 122" fill="none" stroke="#fff" strokeWidth="2" />
          </>
        )}

        {skirt && (
          <>
            <path d="M48 124 Q70 115 92 124 L97 159 L43 159 Z" fill={`url(#${clothId})`} stroke="#fff" strokeWidth="1.5" />
            <path d="M42 154 Q70 162 98 154 L108 185 Q70 195 32 185 Z" fill={bottom} stroke="#fff" strokeWidth="1.5" />
            <path d="M48 158 L43 183 M59 160 L57 188 M70 161 L70 190 M81 160 L84 188 M92 158 L98 183" stroke="#ffffff" strokeOpacity=".55" strokeWidth="2" />
            <path d="M43 154 Q70 163 98 154" fill="none" stroke="#fff" strokeWidth="2" />
            <path d="M61 124 L70 136 L79 124" fill="none" stroke="#fff" strokeWidth="2" />
          </>
        )}

        {blouse && (
          <>
            <path d="M48 124 Q70 113 92 124 L99 164 L41 164 Z" fill={`url(#${clothId})`} stroke="#fff" strokeWidth="1.5" />
            <path d="M56 120 L70 139 L84 120 L77 117 L70 127 L63 117 Z" fill="#fff5e8" stroke="#c7a98a" strokeWidth="1" />
            <path d="M70 138 L70 163" stroke="#fff8ed" strokeWidth="2" />
            {[145, 152, 159].map((y) => <circle key={y} cx="73" cy={y} r="1.8" fill="#fff" />)}
            <path d="M42 164 L98 164" stroke="#80634b" strokeWidth="2" />
            <path d="M48 166 L48 204 L66 204 L68 166 M72 166 L74 204 L94 204 L92 166" fill="none" stroke={bottom} strokeWidth="1.5" />
          </>
        )}

        {hoodie && (
          <>
            <path d="M48 126 Q70 110 92 126 L102 169 L38 169 Z" fill={`url(#${clothId})`} stroke="#fff" strokeWidth="1.5" />
            <path d="M50 128 Q70 94 90 128 Q84 146 70 147 Q56 146 50 128 Z" fill={top} stroke="#fff" strokeWidth="2" />
            <path d="M50 148 Q70 157 90 148 L88 166 L52 166 Z" fill={top} />
            <path d="M55 151 Q70 157 85 151 L83 165 L57 165 Z" fill="#ffffff" opacity=".2" />
            <path d="M62 145 L62 154 M78 145 L78 154" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
            <path d="M38 133 Q25 143 29 173 L43 177 L55 145 Z" fill={top} />
            <path d="M102 133 Q115 143 111 173 L97 177 L85 145 Z" fill={top} />
            <path d="M43 169 L97 169" stroke="#fff" strokeOpacity=".5" strokeWidth="2" />
            <path d="M55 164 Q70 168 85 164" fill="none" stroke="#fff" strokeWidth="1.5" />
          </>
        )}

        {cardigan && (
          <>
            <path d="M49 125 Q70 114 91 125 L99 164 L41 164 Z" fill="#fff5e8" stroke="#d8c7b4" strokeWidth="1" />
            <path d="M46 124 L70 139 L63 170 L39 165 Z" fill={`url(#${clothId})`} stroke="#fff" strokeWidth="1.5" />
            <path d="M94 124 L70 139 L77 170 L101 165 Z" fill={`url(#${clothId})`} stroke="#fff" strokeWidth="1.5" />
            <path d="M70 139 L70 167" stroke="#fff" strokeWidth="2" />
            {[145, 153, 161].map((y) => <circle key={y} cx="74" cy={y} r="1.8" fill="#fff5df" />)}
            <path d="M39 165 L101 165" stroke={bottom} strokeWidth="2" />
            <path d="M61 124 L70 136 L79 124" fill="none" stroke="#c7a98a" strokeWidth="2" />
          </>
        )}

        {overall && (
          <>
            <path d="M48 124 Q70 114 92 124 L98 165 L42 165 Z" fill="#fff0df" stroke="#d7c5b1" strokeWidth="1" />
            <path d="M49 132 L56 124 L63 148 L55 153 Z" fill={bottom} stroke="#fff" strokeWidth="1" />
            <path d="M91 132 L84 124 L77 148 L85 153 Z" fill={bottom} stroke="#fff" strokeWidth="1" />
            <path d="M49 148 Q70 154 91 148 L97 179 L43 179 Z" fill={bottom} stroke="#fff" strokeWidth="1.5" />
            <path d="M57 151 L83 151 L84 166 L56 166 Z" fill="none" stroke="#fff" strokeWidth="1.5" />
            <circle cx="57" cy="145" r="2.5" fill="#f7dfac" />
            <circle cx="83" cy="145" r="2.5" fill="#f7dfac" />
            <path d="M44 179 L96 179" stroke="#fff" strokeWidth="2" />
          </>
        )}

        {pajamas && (
          <>
            <path d="M48 124 Q70 113 92 124 L98 164 L42 164 Z" fill={`url(#${clothId})`} stroke="#fff" strokeWidth="1.5" />
            <path d="M56 120 L70 138 L84 120 L77 117 L70 127 L63 117 Z" fill="#fff5e8" stroke={bottom} strokeWidth="1" />
            <path d="M70 138 L70 164" stroke="#fff" strokeWidth="2" />
            {[145, 152, 159].map((y) => <circle key={y} cx="73" cy={y} r="1.7" fill="#fff" />)}
            <path d="M48 166 L68 166 L67 205 L45 205 Z" fill={bottom} stroke="#fff" strokeWidth="1" />
            <path d="M72 166 L92 166 L95 205 L73 205 Z" fill={bottom} stroke="#fff" strokeWidth="1" />
            <path d="M48 177 L66 177 M74 177 L92 177" stroke="#fff" strokeOpacity=".7" strokeWidth="2" />
          </>
        )}

        {casual && (
          <>
            <path d="M48 124 Q70 113 92 124 L98 160 L42 160 Z" fill={`url(#${clothId})`} stroke="#fff" strokeWidth="1.5" />
            <path d="M59 122 L70 134 L81 122" fill="none" stroke="#fff5e8" strokeWidth="3" />
            <path d="M48 160 L92 160" stroke="#80634b" strokeWidth="2" />
            <path d="M48 162 L68 162 L66 205 L44 205 Z" fill={bottom} stroke="#fff" strokeWidth="1" />
            <path d="M72 162 L92 162 L96 205 L74 205 Z" fill={bottom} stroke="#fff" strokeWidth="1" />
            <path d="M48 169 L66 169 M74 169 L93 169" stroke="#fff" strokeOpacity=".6" strokeWidth="1.5" />
          </>
        )}

        {/* الذراعان */}
        <path d="M47 128 Q34 128 31 151 L24 171 Q21 180 30 182 Q37 183 40 171 L56 143 Z" fill={`url(#${skinId})`} />
        <path d="M93 128 Q106 128 109 151 L116 171 Q119 180 110 182 Q103 183 100 171 L84 143 Z" fill={`url(#${skinId})`} />

        {/* أكمام مميزة للقطع */}
        {hoodie && (
          <>
            <path d="M47 128 Q34 128 31 151 L24 171 Q32 181 42 174 L56 143 Z" fill={top} stroke="#fff" strokeWidth="1" />
            <path d="M93 128 Q106 128 109 151 L116 171 Q108 181 98 174 L84 143 Z" fill={top} stroke="#fff" strokeWidth="1" />
          </>
        )}

        {cardigan && (
          <>
            <path d="M47 128 Q34 128 31 151 L24 171 Q32 181 42 174 L56 143 Z" fill={top} stroke="#fff" strokeWidth="1" />
            <path d="M93 128 Q106 128 109 151 L116 171 Q108 181 98 174 L84 143 Z" fill={top} stroke="#fff" strokeWidth="1" />
          </>
        )}

        {/* الرقبة والوجه */}
        <path d="M57 103 L56 127 Q70 140 84 127 L83 103 Z" fill={`url(#${skinId})`} />
        <ellipse cx="70" cy="69" rx="34" ry="44" fill={`url(#${skinId})`} />
        <ellipse cx="36" cy="75" rx="6" ry="10" fill={skin} />
        <ellipse cx="104" cy="75" rx="6" ry="10" fill={skin} />

        <path
          d={avatar.hairStyle === "curly"
            ? "M37 65 Q19 45 35 23 Q43 1 57 17 Q71 -1 84 15 Q112 7 105 48 L101 68 Q87 39 70 47 Q52 59 37 65 Z"
            : avatar.hairStyle === "bangs"
            ? "M36 62 Q20 4 70 9 Q120 5 104 65 Q91 45 82 50 Q69 62 58 48 Q46 43 36 62 Z"
            : "M36 62 Q20 5 70 8 Q120 5 104 64 Q89 42 70 44 Q50 43 36 62 Z"}
          fill={`url(#${hairId})`}
        />

        <path d="M43 35 Q55 12 78 22" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="4" strokeLinecap="round" />
        <path d="M34 54 Q29 76 39 91" fill="none" stroke={hair} strokeOpacity=".6" strokeWidth="5" strokeLinecap="round" />
        <path d="M106 54 Q111 76 101 91" fill="none" stroke={hair} strokeOpacity=".6" strokeWidth="5" strokeLinecap="round" />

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
      </g>
    </svg>
  );
}

function PetCharacter({ pet }: { pet: Pet }) {
  const uid = useId().replace(/:/g, "");
  const furId = `fur-${uid}`;

  return (
    <svg viewBox="0 0 110 90" role="img" aria-label={pet.name}>
      <defs>
        <linearGradient id={furId} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity=".35" />
          <stop offset="100%" stopColor={pet.color} />
        </linearGradient>
      </defs>
      <g
        style={{
          transform: pet.pose === "sleep"
            ? "rotate(-12deg) translate(4px,8px)"
            : pet.pose === "walk"
            ? "translateY(-3px)"
            : "none",
          transformOrigin: "55px 65px",
          transition: "transform .3s ease",
        }}
      >
        <path d="M22 58 Q4 55 13 34 Q18 22 27 34" fill="none" stroke={pet.color} strokeWidth="9" strokeLinecap="round" />
        <ellipse cx="54" cy="62" rx="30" ry="19" fill={`url(#${furId})`} />
        <path d="M35 72 L33 82 L43 82 L45 72" fill={pet.color} />
        <path d="M65 72 L67 82 L77 82 L75 72" fill={pet.color} />
        <path d="M24 31 L27 7 L44 24 Z" fill={pet.color} />
        <path d="M59 24 L77 7 L78 34 Z" fill={pet.color} />
        <path d="M30 20 L31 13 L39 24 Z" fill="#d99b9b" />
        <path d="M65 24 L75 14 L72 29 Z" fill="#d99b9b" />
        <ellipse cx="52" cy="37" rx="28" ry="23" fill={`url(#${furId})`} />
        {pet.pose === "sleep" ? (
          <>
            <path d="M37 38 Q42 43 47 38" fill="none" stroke="#44352c" strokeWidth="2.5" />
            <path d="M57 38 Q62 43 67 38" fill="none" stroke="#44352c" strokeWidth="2.5" />
            <g fill="#80634b" fontSize="11" fontWeight="bold">
              <text x="79" y="18">z</text><text x="88" y="9">z</text>
            </g>
          </>
        ) : (
          <>
            <ellipse cx="42" cy="38" rx="3.5" ry="5" fill="#44352c" />
            <ellipse cx="62" cy="38" rx="3.5" ry="5" fill="#44352c" />
            <circle cx="43" cy="36" r="1.2" fill="white" />
            <circle cx="63" cy="36" r="1.2" fill="white" />
          </>
        )}
        <path d="M50 47 Q54 51 58 47" fill="none" stroke="#594332" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M51 44 Q54 41 57 44 L54 47 Z" fill="#d58f99" />
        <path d="M28 45 L9 41 M29 49 L10 52 M76 45 L94 41 M76 49 L95 52" stroke="#594332" strokeWidth="1" strokeLinecap="round" opacity=".7" />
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
