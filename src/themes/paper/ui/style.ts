// Paper Home's look, after papercraft's paper-UI rules: ink not black, cream not white, matte paper with fibre,
// a thin dark cut edge with a pale highlight on the lit (upper-left) side, soft shadows tinted by the world, torn
// edges for anything printed, serif small caps. The layout is Steam's home at 1280×800 (the Deck's screen).
import { FRAME, SHEET_H } from "./backdrop";
import { CARD_H, CARD_W, PIVOT_Y } from "./mobile";

export const CSS = `
[data-ph-root]{--ink:#4e3222;--ink2:rgba(78,50,34,.72);--pagec:#efe0c2;--core:#fbf6ea;--accent:#a4512f;--tealc:#4d8a86;
 --serif:Georgia,"Noto Serif","DejaVu Serif","Liberation Serif","Times New Roman",serif;
 --cut:inset 1px 1px 0 rgba(251,246,234,.75),0 0 0 1px rgba(74,44,34,.8),1px 1px 0 1px rgba(74,44,34,.8);
 --board:1px 1px 0 #c39a68,2px 2px 0 #a37a4c,3px 3px 0 #8a633d,3px 4px 0 1px rgba(60,34,18,.45);
 --flutes:repeating-linear-gradient(90deg,#6e4b2c 0 1px,#b78b5c 1px 3px,#9a6f45 3px 4px);
 --contact:2px 3px 2px rgba(60,34,18,.45);--cast:10px 14px 22px rgba(60,34,18,.26);
 font-family:var(--serif);color:var(--ink);-webkit-font-smoothing:antialiased;user-select:none}
[data-ph-root] *{box-sizing:border-box}
.ph-stage{position:absolute;left:0;top:0;transform-origin:0 0;overflow:hidden;
 background:var(--kraft),#b9905f;background-size:384px}
/* the table under everything: a faint warm vignette, light from the upper left */
.ph-stage::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:30;
 background:radial-gradient(120% 95% at 22% 8%,rgba(255,236,200,.10),rgba(255,236,200,0) 45%,rgba(52,28,10,.28) 100%)}
.ph-page{position:absolute;left:0;top:0;width:1280px;height:800px;transition:transform .55s cubic-bezier(.65,0,.35,1);will-change:transform}

/* ── the hero sheets: the focused game's hero art printed into cream paper, hung on two threads */
.ph-sheets{position:absolute;left:0;top:0;width:1280px;height:800px;pointer-events:none}
.ph-top{transition:transform .55s cubic-bezier(.65,0,.35,1)}
.ph-sheet{position:absolute;width:var(--sw);height:${SHEET_H}px;transform-origin:30% 20%;will-change:transform,opacity}
.ph-sclip{position:absolute;left:-40px;top:-40px;right:-40px;bottom:-40px;overflow:hidden}
/* the peel frame: origin on the fold, x along the peel; the two halves are clipped by the fold */
.ph-sframe{position:absolute;left:40px;top:40px;width:0;height:0;transform-origin:0 0;will-change:transform}
.ph-shalf{position:absolute;top:-${FRAME.HALF_H}px;width:${FRAME.HALF_W}px;height:${FRAME.HALF_H * 2}px;overflow:hidden}
.ph-shalf.flat{left:0}
.ph-shalf.flap{left:-${FRAME.HALF_W}px;transform-origin:100% 50%;will-change:transform}
.ph-sc{position:absolute;left:0;top:0;width:var(--sw);height:${SHEET_H}px;transform-origin:0 0;will-change:transform}
.ph-sfront,.ph-sback{position:absolute;inset:0}
.ph-sback{background:var(--page),#efe0c2;background-size:384px;box-shadow:inset 0 0 40px rgba(120,80,40,.25)}
.ph-sback .dim{position:absolute;inset:0;background:#4a2e16;opacity:0;will-change:opacity}
/* the roll's shadow on the next sheet: a narrow band just past the fold */
.ph-sshade{position:absolute;left:-48px;top:-${FRAME.HALF_H}px;width:48px;height:${FRAME.HALF_H * 2}px;transform-origin:100% 0;opacity:0;pointer-events:none;
 background:linear-gradient(90deg,rgba(40,22,8,0),rgba(40,22,8,.16) 55%,rgba(40,22,8,.42));will-change:transform,opacity}
/* the turned-over part's soft shadow on the paper under it */
.ph-shalf.fsh{opacity:0;will-change:transform,opacity}
.ph-ssilw{position:absolute;inset:0;filter:blur(7px)}
.ph-ssil{position:absolute;inset:0;background:rgba(36,18,6,.42)}
/* the rolled crease on the back: lit on the roll, shading off, a soft dark where the paper turns away */
.ph-sback .curl{position:absolute;left:0;top:0;width:90px;height:${FRAME.HALF_H * 2}px;transform-origin:0 0;will-change:transform;
 background:linear-gradient(90deg,rgba(60,34,14,.5) 0,rgba(255,250,236,.75) 5px,rgba(255,250,236,.35) 16px,rgba(120,80,40,.0) 34px,rgba(90,56,24,.16) 60px,rgba(90,56,24,0) 90px)}
/* only the bottom sheet of the pile casts the shadow on the table: the ones lying on it (and peeling off) add none */
.ph-sheet:first-child .ph-hero{filter:drop-shadow(2px 3px 1.5px rgba(60,34,18,.45)) drop-shadow(12px 18px 16px rgba(60,34,18,.26))}
.ph-hero .sheet,.ph-sfront .sheet{position:absolute;inset:0;background:var(--page),var(--pagec);background-size:384px;overflow:hidden}
.ph-hero .print,.ph-sfront .print{position:absolute;inset:0;background-size:cover;background-position:center 30%;mix-blend-mode:multiply;
 filter:sepia(.35) saturate(.75) contrast(.88) brightness(1.08);opacity:.5}
/* the drawn-in change: fresh paper fades in over the old sheet, the picture is pencilled in a stroke at a time,
   the colour washes in over the drawing (which stays on faintly as ink lines), the title is written out last */
.ph-dsheet .ph-sc{will-change:auto}
.ph-hero .sheet.draw{background:none}
.sheet.draw .pbase{position:absolute;inset:0;background:var(--page),var(--pagec);background-size:384px;animation:ph-in .42s ease-out both}
.sheet.draw .veil{animation:ph-in .42s ease-out both}
.ph-hero .sheet.draw .print.sk{filter:none;opacity:.6;-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;
 animation:ph-in .3s ease-out both,ph-skout .9s ease-in-out forwards}
.ph-hero .sheet.draw .print.sk[data-raw]{filter:grayscale(1) contrast(1.8) brightness(1.2) sepia(.25)}
.ph-hero .sheet.draw .print.col{animation:ph-in .8s ease-in-out .95s both}
.sheet.draw .ph-title{animation:ph-write .6s cubic-bezier(.4,0,.3,1) 1.25s both}
.sheet.draw .ph-sub{animation:ph-in .45s ease-out 1.65s both}
@keyframes ph-in{from{opacity:0}}
@keyframes ph-skout{to{opacity:.16}}
@keyframes ph-write{from{opacity:.2;clip-path:inset(0 100% 0 0)}to{opacity:1;clip-path:inset(0 0 0 0)}}
@media (prefers-reduced-motion: reduce){.sheet.draw *{animation-duration:.01s!important;animation-delay:0s!important}}
.ph-hero .veil,.ph-sfront .veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(239,224,194,.15),rgba(239,224,194,.0) 40%,rgba(239,224,194,.55) 78%,rgba(239,224,194,.8));}

/* ── labels: torn slips of cream paper with inked small caps */
.ph-label{position:absolute;padding:5px 16px 6px 14px;background:var(--page),var(--pagec);background-size:384px;
 font-weight:600;font-size:21px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink);
 filter:drop-shadow(1.5px 2px 1px rgba(60,34,18,.4))}

/* ── the hanging row */
.ph-row{position:absolute;left:0;top:0;width:1280px;height:800px;pointer-events:none}
.ph-hang{position:absolute;left:0;top:${PIVOT_Y}px;width:${CARD_W}px;height:1px;transform-origin:50% 0;will-change:transform;pointer-events:none}
.ph-hang.sel{z-index:2}
.ph-thread{position:absolute;left:calc(50% - 1px);top:0;width:2px;height:400px;transform-origin:50% 0;
 background:linear-gradient(90deg,#c0745a 0,#8a3f2a 45%,#5a2618 100%);box-shadow:7px 2px 2px rgba(40,22,8,.22)}
/* a cardboard cut-out: knife-cut board (its fluted thickness shows on the side turned away), a print glued on it */
.ph-card{position:absolute;left:0;top:0;width:100%;height:${CARD_H}px;transform-origin:50% 0;will-change:transform;pointer-events:auto;
 filter:drop-shadow(1px 2px 1px rgba(45,25,10,.45)) drop-shadow(18px 28px 16px rgba(45,25,10,.3))}
.ph-card .edge{position:absolute;inset:0;transform:translate(3px,4px);will-change:transform;
 background:linear-gradient(180deg,rgba(255,226,180,.25),rgba(40,22,8,.35)),var(--flutes),#8f6640}
.ph-card .board{position:absolute;inset:0;overflow:hidden;background:var(--kraft),#b48c5e;background-size:256px;
 box-shadow:inset 1.5px 1.5px 0 rgba(255,232,196,.6),inset -1px -1px 0 rgba(60,34,18,.55)}
/* the print: glued down a few px in from the cut, its paper edge catching the light */
.ph-card .face{position:absolute;inset:5px;overflow:hidden;background:#c9a77a;
 filter:drop-shadow(0 0 .6px rgba(60,34,18,.8))}
.ph-card .face img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;filter:saturate(.9) contrast(.96) sepia(.1)}
/* ink on paper: the kraft's fibre shows through, the edges are scuffed and the corners rubbed pale */
.ph-card .face .grain{position:absolute;inset:0;background:radial-gradient(circle at 0 0,rgba(240,220,190,.55),transparent 14px),
 radial-gradient(circle at 100% 100%,rgba(240,220,190,.45),transparent 12px),var(--kraft);background-size:auto,auto,256px;mix-blend-mode:multiply;opacity:.38;
 box-shadow:inset 0 0 0 1.5px rgba(232,206,166,.7),inset 0 0 12px rgba(70,40,16,.4)}
/* matte sheen: a soft band of light that slides across as the card twists */
.ph-card .sheen{position:absolute;left:-80%;top:0;width:260%;height:100%;pointer-events:none;will-change:transform;
 background:linear-gradient(105deg,transparent 30%,rgba(255,246,226,.2) 45%,rgba(255,246,226,.07) 54%,transparent 66%)}
.ph-card .face .wide{display:none}
.ph-hang.wide .ph-card .face .tall{display:none}
.ph-hang.wide .ph-card .face .wide{display:block}
.ph-card .shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(40,22,8,.6),rgba(40,22,8,.3));opacity:0;pointer-events:none}
/* the eyelet: a brass grommet pressed into the board (the board dimpled round it), the thread knotted in its hole */
.ph-eyelet{position:absolute;left:calc(50% - 9px);top:-1px;width:18px;height:18px;border-radius:50%;z-index:2;
 background:radial-gradient(circle at 50% 50%,#1e1008 0 3.3px,transparent 3.8px),
  radial-gradient(circle at 34% 30%,rgba(255,246,214,.95) 0 1.1px,rgba(255,240,200,0) 3px),
  conic-gradient(from 200deg,#f6dc94,#c08e36 18%,#6f4a18 34%,#b98a3c 50%,#fbe6a8 62%,#a7772a 78%,#e9c97c 92%,#f6dc94);
 box-shadow:0 0 0 1px rgba(56,32,12,.7),0 0 0 3.5px rgba(70,44,20,.16),1px 2px 1.5px rgba(30,16,6,.5),inset 0 0 0 .8px rgba(255,236,190,.5)}
/* the rolled lip inside the ring: it throws the hole into shadow */
.ph-eyelet::before{content:"";position:absolute;left:4.2px;top:4.2px;width:9.6px;height:9.6px;border-radius:50%;
 box-shadow:inset 1.2px 1.4px 1.2px rgba(20,10,4,.75),0 0 0 .7px rgba(255,232,180,.55)}
/* the thread comes down into the hole and is knotted there */
.ph-eyelet::after{content:"";position:absolute;left:5.6px;top:-3px;width:6.8px;height:14.4px;
 background:radial-gradient(3.4px 3px at 50% 11.4px,#d78a6c 0 .9px,#9a4a30 2px,#5a2618 3.2px,transparent 3.5px),
  linear-gradient(90deg,transparent 2.4px,#c0745a 2.4px,#8a3f2a 3.4px,#5a2618 4.4px,transparent 4.4px) 0 0/100% 10px no-repeat;
 filter:drop-shadow(.6px 1px .6px rgba(20,10,4,.55))}
.ph-noart{position:absolute;inset:0;display:grid;place-items:center;padding:14px;text-align:center;font-size:20px;font-weight:600;line-height:1.2;color:var(--ink);
 background:var(--page),var(--pagec);background-size:256px}
.ph-row.focus .ph-hang.sel .ph-card::after{content:"";position:absolute;inset:-8px;pointer-events:none;border-radius:3px;--d:rgba(78,50,34,.9);
 background:linear-gradient(90deg,var(--d) 55%,transparent 0) 0 0/14px 2px repeat-x,linear-gradient(90deg,var(--d) 55%,transparent 0) 0 100%/14px 2px repeat-x,
 linear-gradient(0deg,var(--d) 55%,transparent 0) 0 0/2px 14px repeat-y,linear-gradient(0deg,var(--d) 55%,transparent 0) 100% 0/2px 14px repeat-y;
 animation:ph-ants 1.1s linear infinite,ph-ring 2.4s ease-in-out infinite}
@keyframes ph-ants{to{background-position:14px 0,-14px 100%,0 -14px,100% 14px}}
@keyframes ph-ring{0%,100%{inset:-8px;opacity:.95}50%{inset:-11px;opacity:.7}}
.ph-libtile{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;
 background:var(--teal),var(--tealc);background-size:256px;color:var(--core);font-size:19px;font-weight:600;letter-spacing:.14em;text-transform:uppercase}

/* ── title of the focused game, inked on the sheet */
.ph-title{position:absolute;left:calc(var(--pad,22px) + 16px);top:370px;max-width:1150px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
 font-size:32px;line-height:40px;font-weight:700;color:var(--ink);letter-spacing:.01em}
.ph-sub{position:absolute;left:calc(var(--pad,22px) + 18px);top:410px;font-size:16px;letter-spacing:.16em;text-transform:uppercase;font-weight:600;color:var(--ink2);display:flex;gap:14px;align-items:center}
.ph-sub i{font-style:italic;text-transform:none;letter-spacing:.02em;font-size:18px;color:rgba(78,50,34,.86)}
.ph-stamp{display:inline-block;padding:1px 8px;border:1.5px solid rgba(78,50,34,.7);border-radius:3px;transform:rotate(-2deg);font-size:13px}

/* ── tabs: index tabs cut from paper */
.ph-tabs{position:absolute;left:0;width:1280px;display:flex;justify-content:center;gap:14px}
.ph-tab{position:relative;padding:8px 24px 9px;font-size:18px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--ink);
 background:var(--page),var(--pagec);background-size:384px;border-radius:6px 9px 3px 3px;box-shadow:var(--cut),var(--board),var(--contact);
 transition:transform .12s ease}
.ph-tab.on{background:var(--teal),var(--tealc);background-size:384px;color:var(--core);box-shadow:var(--cut),1px 1px 0 #3d6e6a,2px 2px 0 #2f5552,3px 3px 0 #8a633d,3px 4px 0 1px rgba(60,34,18,.45),var(--contact),var(--cast)}
.ph-tab.f{transform:translateY(-3px) rotate(-1deg);outline:2px dashed rgba(78,50,34,.85);outline-offset:4px}
.ph-bump{display:inline-grid;place-items:center;min-width:38px;height:26px;padding:0 6px;border-radius:4px;background:rgba(78,50,34,.85);color:var(--core);font-size:13px;font-weight:700;letter-spacing:.06em;align-self:center}

/* ── sections under the tabs */
.ph-sec{position:absolute;left:0;width:1280px}
.ph-sec .ph-label{position:relative;display:inline-block;margin-left:36px;font-size:17px;transform:rotate(-.6deg)}
.ph-strip{position:relative;margin-top:14px;height:auto;transition:transform .35s cubic-bezier(.65,0,.35,1)}
.ph-strip .in{display:flex;gap:20px;padding-left:36px;transition:transform .35s cubic-bezier(.65,0,.35,1)}
.ph-pc{position:relative;flex:none;border-radius:3px 4px 3px 5px;background:var(--page),var(--pagec);background-size:384px;
 box-shadow:var(--cut),var(--board),var(--contact),var(--cast);transition:transform .12s ease,box-shadow .12s ease}
.ph-pc.f{transform:translateY(-4px) rotate(-.6deg);box-shadow:var(--cut),var(--board),3px 6px 4px rgba(60,34,18,.35),14px 22px 26px rgba(60,34,18,.3);
 outline:2px dashed rgba(78,50,34,.85);outline-offset:5px}
.ph-pc .pr{position:absolute;overflow:hidden;background:#d9c49c;box-shadow:inset 0 0 0 1px rgba(74,44,34,.35)}
.ph-pc .pr img{width:100%;height:100%;object-fit:cover;display:block;filter:saturate(.9) contrast(.96) sepia(.08)}
.ph-pc .pr .grain{position:absolute;inset:0;background:var(--kraft);background-size:256px;mix-blend-mode:multiply;opacity:.3;box-shadow:inset 0 0 8px rgba(70,40,16,.3)}
.ph-ev{width:300px;height:300px}
.ph-ev .pr{left:8px;top:8px;width:284px;height:150px}
.ph-ev .k{position:absolute;left:14px;top:168px;font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--accent)}
.ph-ev .h{position:absolute;left:14px;right:14px;top:188px;font-size:21px;line-height:1.2;font-weight:600;max-height:52px;overflow:hidden}
.ph-ev .n{position:absolute;left:14px;bottom:12px;font-style:italic;font-size:16px;color:var(--ink2)}
.ph-cv{width:150px;height:221px;background:var(--kraft),#a98257;background-size:256px}
.ph-cv .pr{left:6px;top:6px;right:6px;bottom:6px}
.ph-cv .badge{position:absolute;right:-6px;bottom:-6px;width:30px;height:30px;border-radius:50%;background:var(--teal),var(--tealc);background-size:128px;
 box-shadow:var(--cut),1px 2px 1px rgba(60,34,18,.4);display:grid;place-items:center}
.ph-fr{width:290px;height:96px;display:flex;align-items:center;gap:14px;padding:0 16px}
.ph-pfp{width:60px;height:60px;flex:none;border-radius:4px;overflow:hidden;display:grid;place-items:center;font-size:28px;font-weight:700;color:var(--core);
 background:var(--rust),var(--accent);background-size:128px;box-shadow:var(--cut)}
.ph-pfp img{width:100%;height:100%;object-fit:cover}
.ph-fr b{display:block;font-size:20px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px}
.ph-fr i{display:block;font-size:15px;color:var(--tealc);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px;filter:brightness(.7)}
.ph-note{width:560px;height:96px;display:flex;align-items:center;padding:0 22px;font-style:italic;font-size:19px;color:var(--ink2)}

/* ── the top strip: torn teal construction paper; the threads run up behind it */
.ph-top{position:absolute;left:-6px;top:-4px;width:calc(100% + 12px);height:80px;z-index:20;filter:drop-shadow(2px 3px 1.5px rgba(40,22,8,.45)) drop-shadow(6px 10px 10px rgba(40,22,8,.22))}
.ph-top.ph-topfl{z-index:3;filter:drop-shadow(2px 3px 1.5px rgba(40,22,8,.4)) drop-shadow(5px 8px 8px rgba(40,22,8,.2))}
.ph-top .fl,.ph-foot .fl{position:absolute;left:0;right:0;background:var(--flutes),#9a6f45}
.ph-top .fl{top:0;height:92px}.ph-foot .fl{bottom:0;height:90px}
.ph-top .s{position:absolute;inset:0;background:var(--teal),var(--tealc);background-size:384px}
.ph-top .s::after{content:"";position:absolute;left:0;right:0;bottom:0;height:16px;background:linear-gradient(180deg,rgba(251,246,234,0),rgba(251,246,234,.0) 40%,rgba(251,246,234,.55))}
.ph-tb{position:absolute;right:22px;top:4px;height:62px;display:flex;align-items:center;gap:4px;color:var(--core)}
.ph-ti{display:inline-flex;align-items:center;gap:9px;height:46px;padding:0 13px;border-radius:6px;font-size:23px;font-weight:600;letter-spacing:.04em}
.ph-ti svg{display:block}
.ph-ti.f{outline:2px dashed rgba(251,246,234,.9);outline-offset:-2px}
.ph-who{position:absolute;left:30px;top:13px;display:flex;align-items:center;gap:12px;color:var(--core);font-size:20px;font-weight:600;letter-spacing:.12em;text-transform:uppercase}
.ph-who .ph-pfp{width:40px;height:40px;font-size:20px}
.ph-rail{position:absolute;left:0;right:0;top:60px;height:3px;background:repeating-linear-gradient(90deg,rgba(40,22,8,.0) 0 7px,rgba(40,22,8,.18) 7px 9px)}

/* ── the bottom strip: cream paper torn along the top, inked button hints */
.ph-foot{position:absolute;left:-6px;bottom:-7px;width:calc(100% + 12px);height:76px;z-index:20;filter:drop-shadow(0 -2px 1.5px rgba(40,22,8,.35)) drop-shadow(0 -6px 10px rgba(40,22,8,.18))}
.ph-foot .s{position:absolute;inset:0;background:var(--page),var(--pagec);background-size:384px}
.ph-fl{position:absolute;left:42px;right:42px;top:16px;height:50px;display:flex;align-items:center;gap:30px;font-size:17px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--ink)}
.ph-fl .sp{flex:1}
.ph-fl span,.ph-fl button{display:inline-flex;align-items:center;gap:10px}
.ph-fl button{padding:6px 0;border:0;background:none;color:inherit;cursor:pointer;font:inherit;letter-spacing:inherit;text-transform:inherit}
.ph-fl button:hover,.ph-fl button:focus-visible{text-decoration:underline;text-underline-offset:4px}
.ph-g{display:inline-grid;place-items:center;min-width:30px;height:30px;border-radius:15px;padding:0 7px;font-size:15px;font-weight:700;letter-spacing:.04em;color:var(--core);box-shadow:var(--cut),1px 2px 1px rgba(60,34,18,.35)}
.ph-g.a{background:#6f8a4a}.ph-g.b{background:var(--accent)}.ph-g.st{border-radius:5px;background:var(--ink);font-size:12px;letter-spacing:.12em}
@media (prefers-reduced-motion: reduce){.ph-page,.ph-strip .in,.ph-tab,.ph-pc{transition:none}}
`;
