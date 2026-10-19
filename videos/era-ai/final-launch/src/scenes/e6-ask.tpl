<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
/*SHARED*/
    #e6-ask { background: #0A0908; }
    #e6-card.card { left: calc(56 * var(--p)); top: calc(40 * var(--p)); width: calc(1320 * var(--p)); }
    #e6-tag.tagl { left: calc(1420 * var(--p)); right: calc(40 * var(--p)); top: calc(90 * var(--p)); }
    #e6-tag.tagl .disp { font-size: calc(62 * var(--p)); } #e6-tag.tagl .serif { font-size: calc(84 * var(--p)); }
    #e6-chat { position: absolute; left: calc(1420 * var(--p)); right: calc(40 * var(--p)); top: calc(380 * var(--p)); display: flex; flex-direction: column; gap: calc(14 * var(--p)); }
    #e6-chat .b { border-radius: calc(22 * var(--p)); padding: calc(16 * var(--p)) calc(22 * var(--p)); font-family: "Inter", sans-serif; font-size: calc(24 * var(--p)); line-height: 1.3; box-shadow: 0 calc(16 * var(--p)) calc(40 * var(--p)) rgba(0,0,0,0.45); }
    #e6-chat .u { align-self: flex-end; background: #F3F0E8; color: #12110F; font-weight: 600; border-bottom-right-radius: calc(6 * var(--p)); }
    #e6-chat .e { align-self: flex-start; background: rgba(18,17,15,0.92); color: #F3F0E8; border: 1px solid rgba(255,90,31,0.45); border-bottom-left-radius: calc(6 * var(--p)); }
    #e6-chat .e b { color: #FF7A45; font-weight: 600; }
    #e6-chat .who { display: flex; align-items: center; gap: calc(8 * var(--p)); font-family: "JetBrains Mono", monospace; font-size: calc(14 * var(--p)); letter-spacing: 0.14em; color: #FFB596; margin-bottom: calc(6 * var(--p)); }
    #e6-chat .who i { display: block; width: calc(10 * var(--p)); height: calc(10 * var(--p)); border-radius: 50%; background: #FF5A1F; box-shadow: 0 0 calc(8 * var(--p)) #FF5A1F; }
    #e6-r { display: none; }
    #e6-dots { display: flex; gap: calc(6 * var(--p)); padding: calc(4 * var(--p)) 0; }
    #e6-dots i { display: block; width: calc(10 * var(--p)); height: calc(10 * var(--p)); border-radius: 50%; background: #FFB596; }
    #e6-tag .mono { color: #FFB596; }
    @container (aspect-ratio < 1.2) { #e6-card.card { left: 0; width: 100cqw; top: calc(50cqh - 28.125cqw); } #e6-tag.tagl { left: 6cqw; right: 6cqw; top: calc(40 * var(--p)); }
      #e6-tag.tagl .disp { font-size: calc(62 * var(--p)); } #e6-tag.tagl .serif { font-size: calc(78 * var(--p)); }
      #e6-chat { left: auto; right: calc(40 * var(--p)); top: auto; bottom: calc(50cqh - 28.125cqw + 24 * var(--p)); width: calc(500 * var(--p)); } }
    @container (aspect-ratio > 0.8) and (aspect-ratio < 1.2) { #e6-chat { bottom: auto; top: calc(50cqh - 28.125cqw + 20 * var(--p)); width: calc(440 * var(--p)); } }
    @container (aspect-ratio < 0.8) { #e6-card.card { top: 22.5cqh; } #e6-tag.tagl { top: 9.5cqh; } #e6-tag.tagl .disp { font-size: calc(82 * var(--p)); } #e6-tag.tagl .serif { font-size: calc(104 * var(--p)); } #e6-chat { left: calc(60 * var(--p)); right: calc(60 * var(--p)); width: auto; bottom: auto; top: calc(22.5cqh + 56.25cqw + 30 * var(--p)); } #e6-chat .b { font-size: calc(26 * var(--p)); } }
  </style>

  <div id="e6-ask" data-composition-id="e6-ask" data-width="1920" data-height="1080">
    <img class="cardbg" id="e6-bg" src="assets/img/bg-e6-ask.jpg" alt="" />
    <div class="card" id="e6-card">
      <video id="e6-v" class="clip full" src="assets/footage/e6-ask.mp4" muted playsinline data-start="0" data-duration="3" data-media-start="0" data-track-index="0"></video>
    </div>
    
    <div class="tagl shadow" id="e6-tag"><span class="mono">CHAT EDITS · NO TIMELINE</span><span class="disp" id="e6-t1">Change anything. </span><span class="serif" id="e6-t2">Just ask.</span></div>
    <div id="e6-chat">
      <div class="b u" id="e6-u">make the captions cleaner</div>
      <div class="b e" id="e6-e"><div class="who"><i></i>ERA</div><div id="e6-dots"><i></i><i></i><i></i></div><div id="e6-r">Done. Swapped to <b>clean white</b> captions. Nothing else changed.</div></div>
    </div>
  </div>

  <script>
    (function () {
/*HELPERS*/
      function build() {
        measure();
        const tl = gsap.timeline({ paused: true });
        tl.fromTo("#e6-card", { scale: 1.05 }, { scale: 1, duration: 0.5, ease: "expo.out" }, 0);
        
        tl.fromTo("#e6-tag .mono", { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0.15);
        splitWords("#e6-t1"); rise(tl, "#e6-t1", 0.15, { stagger: 0.07 });
        tl.fromTo("#e6-t2", { opacity: 0, y: 24 * P }, { opacity: 1, y: 0, duration: 0.4, ease: "expo.out" }, 0.45);
        // the chat: user's message is sent (1.05), ERA thinks, the clip restyles itself (~1.3-1.7 in the real ERA output)
        tl.fromTo("#e6-u", { opacity: 0, y: 30 * P, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "back.out(2)" }, 1.08);
        tl.fromTo("#e6-e", { opacity: 0, y: 30 * P, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.3, ease: "back.out(2)" }, 1.4);
        qa("#e6-dots i").forEach((d, k) => { tl.fromTo(d, { y: 0 }, { y: -8 * P, duration: 0.1, yoyo: true, repeat: 1, ease: "sine.inOut" }, 1.45 + k * 0.06); });
        tl.set("#e6-dots", { display: "none" }, 1.72); tl.set("#e6-r", { display: "block" }, 1.72);
        tl.fromTo("#e6-r", { opacity: 0 }, { opacity: 1, duration: 0.2 }, 1.72);
        tl.to(["#e6-tag", "#e6-chat"], { opacity: 0, duration: 0.2 }, 2.75);
        window.__timelines["e6-ask"] = tl;
      }
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    })();
  </script>
</template>
</body>
</html>
