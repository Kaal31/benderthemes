export const FIRMWARE_SKINS = `
.fw-symbol img{width:100%;height:100%;object-fit:contain}.dht-firmware .fw-symbol{flex-shrink:0}.dht-firmware .fw-actions button{transition:background .15s,box-shadow .15s}
.dht-firmware[data-firmware-theme=vita]{background:linear-gradient(#fbfdff,#cbdfee)!important;color:#16395d;border:3px solid #ffffff;box-shadow:0 0 0 5px #3db5e74d,0 18px 70px #001c5fa0;padding:28px}
.dht-firmware[data-firmware-theme=vita] .fw-top{color:#126da0}.dht-firmware[data-firmware-theme=vita] .fw-symbol{background:linear-gradient(#67d6ff,#1280c3);padding:8px;width:48px;height:48px;border:2px solid white;box-shadow:0 4px 10px #09539c55}.dht-firmware[data-firmware-theme=vita] .fw-version strong{color:#096a9b}.dht-firmware[data-firmware-theme=vita] button{border-radius:30px;background:#faffff;color:#205584;border:1px solid #83bad8}.dht-firmware[data-firmware-theme=vita] button[data-selected=true]{background:linear-gradient(#3ebbf5,#076eb9);color:white;outline-color:#54c9ff}
.dht-firmware[data-firmware-theme=ps2]{border:0;border-left:2px solid #76a3ff;background:linear-gradient(90deg,#071735f5,#010712f0)!important;box-shadow:0 0 36px #1852b666,inset 0 1px #92afff55}.dht-firmware[data-firmware-theme=ps2] .fw-symbol{border:0;background:radial-gradient(circle at 35% 30%,white,#539aff 30%,#042254 65%);box-shadow:0 0 16px #5a9eff;width:25px;height:25px;color:transparent}.dht-firmware[data-firmware-theme=ps2] button{border:0;text-shadow:0 0 9px #82aeff}.dht-firmware[data-firmware-theme=ps2] button[data-selected=true]{color:white;background:linear-gradient(90deg,#2859b5aa,transparent);outline:0;border-left:2px solid #b5d4ff}
.dht-firmware[data-firmware-theme=ps3]{border:0;border-top:1px solid #ffffff60;background:linear-gradient(110deg,#ffffff25,#171b25ef 55%,#000e)!important;padding:30px 34px;box-shadow:0 16px 60px #0008}.dht-firmware[data-firmware-theme=ps3] .fw-symbol,.dht-firmware[data-firmware-theme=psp] .fw-symbol{border:0;border-radius:0;width:42px;height:42px;filter:drop-shadow(0 0 9px #fff8)}.dht-firmware[data-firmware-theme=ps3] button{border:0;border-top:1px solid #ffffff44}.dht-firmware[data-firmware-theme=ps3] button[data-selected=true]{background:#ffffff22;color:white;outline:0;text-shadow:0 0 10px white}
.dht-firmware[data-firmware-theme=psp]{width:min(510px,86%);background:linear-gradient(155deg,#cfb772bd,#51452cec 55%,#15120ef5)!important;border:1px solid #fff8;border-radius:18px!important;box-shadow:inset 0 1px #fff8,0 15px 50px #0009}.dht-firmware[data-firmware-theme=psp] button{border-radius:18px}.dht-firmware[data-firmware-theme=psp] h2{font-weight:300;letter-spacing:1px}
.dht-firmware[data-firmware-theme=ps4]{border:0;border-left:5px solid #8ee6ff;background:linear-gradient(120deg,#1770cf,#07316c)!important}.dht-firmware[data-firmware-theme=ps4] .fw-symbol{border:2px solid white;border-radius:6px}.dht-firmware[data-firmware-theme=ps4] h2{font-size:28px;font-weight:300}.dht-firmware[data-firmware-theme=ps4] button[data-selected=true]{background:white;outline:2px solid white;color:#083b7b}
.dht-firmware[data-firmware-theme=ps5]{background:linear-gradient(135deg,#f5f5f7,#d9dce3)!important;color:#242630;border:0;box-shadow:0 24px 80px #000a}.dht-firmware[data-firmware-theme=ps5] .fw-top{color:#444e65}.dht-firmware[data-firmware-theme=ps5] .fw-symbol{border:0;background:#242834;color:white;border-radius:12px}.dht-firmware[data-firmware-theme=ps5] .fw-version{border-color:#0002}.dht-firmware[data-firmware-theme=ps5] .fw-version strong{color:#324d83}.dht-firmware[data-firmware-theme=ps5] button{border-radius:30px;border:1px solid #0003;color:#222}.dht-firmware[data-firmware-theme=ps5] button[data-selected=true]{background:#252936;color:white;outline-color:#535d72}
.dht-firmware[data-firmware-theme=xbox]{border:3px solid #63962b;box-shadow:inset 0 0 35px #73ff2529,0 0 0 5px #071e09,0 0 38px #75ff3855;background:radial-gradient(ellipse at 25% 0%,#4d7f1b,#102206 70%)!important}.dht-firmware[data-firmware-theme=xbox] .fw-symbol{width:58px;height:58px;border:0;box-shadow:0 0 25px #8aff3a55}.dht-firmware[data-firmware-theme=xbox] h2{letter-spacing:2px;font-size:24px;color:#c0ff76}.dht-firmware[data-firmware-theme=xbox] button{border-radius:15px 3px;border-color:#7eaa41}.dht-firmware[data-firmware-theme=xbox] button[data-selected=true]{background:linear-gradient(#d7ff92,#79ba22);box-shadow:inset 0 2px #fff8}
.dht-firmware[data-firmware-theme=x360]{background:linear-gradient(#f6f7f3,#d8ddd3)!important;color:#252c22;border:0;border-top:7px solid #76b900;box-shadow:0 0 0 1px #fff,0 16px 60px #0008}.dht-firmware[data-firmware-theme=x360] .fw-top,.dht-firmware[data-firmware-theme=x360] .fw-version strong{color:#457b08}.dht-firmware[data-firmware-theme=x360] h2{font-size:30px;font-weight:300}.dht-firmware[data-firmware-theme=x360] button{color:#333;border-color:#a0aa94}.dht-firmware[data-firmware-theme=x360] button[data-selected=true]{background:#508d10;color:white;outline-color:#6ea42d}
.dht-firmware[data-firmware-theme=aero],.dht-firmware[data-firmware-theme=aero2]{border:5px solid #ffffff55;border-top-width:5px;box-shadow:inset 0 0 0 1px #07377b,0 0 0 1px #bce8ff,0 18px 60px #001b6499;background:linear-gradient(#a4ddffbb 0,#2788c9e8 25%,#084485ed)!important}.dht-firmware[data-firmware-theme=aero] .fw-top,.dht-firmware[data-firmware-theme=aero2] .fw-top{background:linear-gradient(#ffffff66,#ffffff0a);margin:-22px -24px 0;padding:12px 20px;border-bottom:1px solid #a7dbff88;text-shadow:0 1px #124471}.dht-firmware[data-firmware-theme=aero] button,.dht-firmware[data-firmware-theme=aero2] button{border-radius:7px;box-shadow:inset 0 1px #fff8}.dht-firmware[data-firmware-theme=aero] button[data-selected=true]{background:linear-gradient(#e5ff9f,#9cc83e 50%,#68a01b);outline-color:#e3ffad}.dht-firmware[data-firmware-theme=aero2] button[data-selected=true]{background:linear-gradient(#e1fbff,#63c6ef);outline-color:white}
.dht-firmware[data-firmware-theme=dial]{border:1px solid var(--fw-accent);border-left:7px solid var(--fw-accent);background:repeating-linear-gradient(0deg,#ffffff03 0 1px,transparent 1px 5px),#101213!important;box-shadow:0 0 30px color-mix(in srgb,var(--fw-accent) 18%,transparent)}.dht-firmware[data-firmware-theme=dial] .fw-symbol{border-radius:5px;rotate:45deg}.dht-firmware[data-firmware-theme=dial] h2{font-family:monospace;text-transform:uppercase;letter-spacing:2px}.dht-firmware[data-firmware-theme=dial] .fw-version{border-top-style:dashed}.dht-firmware[data-firmware-theme=dial] button{clip-path:polygon(0 0,90% 0,100% 25%,100% 100%,10% 100%,0 75%)}
.dht-firmware[data-firmware-theme=castle]{background:linear-gradient(120deg,#f5fcfff2,#bedfebee)!important;border:3px ridge #cde9ff;color:#2a5269;border-radius:14px!important;box-shadow:inset 0 0 20px #fff,0 12px 55px #0b355688}.dht-firmware[data-firmware-theme=castle] .fw-top,.dht-firmware[data-firmware-theme=castle] .fw-version strong{color:#417994}.dht-firmware[data-firmware-theme=castle] button{color:#294c65;border:1px solid #7ba7bb;border-radius:8px;background:#ffffff88}.dht-firmware[data-firmware-theme=castle] button[data-selected=true]{background:linear-gradient(#fff5bd,#e7c34c);outline-color:#eacf72}
.dht-firmware[data-firmware-theme=republic]{border:1px solid #b79c58;border-left:6px double #e0c58e;padding-top:34px;background:repeating-linear-gradient(90deg,#bba55705 0 1px,transparent 1px 40px),#101e2cf5!important}.dht-firmware[data-firmware-theme=republic] .fw-symbol{border:1px solid #d7bd80;outline:1px solid #aa914b;outline-offset:4px}.dht-firmware[data-firmware-theme=republic] h2{font-variant:small-caps;letter-spacing:1px;font-size:28px}.dht-firmware[data-firmware-theme=republic] button{border-color:#af945b}
.dht-firmware[data-firmware-theme=minecraft]{font-family:BlockWorlds,monospace!important;background:repeating-conic-gradient(#35373a 0% 25%,#303235 0% 50%) 0/20px 20px!important;border:4px solid #101113;box-shadow:inset 3px 3px #85878a,inset -4px -4px #161719,0 0 0 2px #8b8d8f,8px 8px #0008;text-shadow:2px 2px #111;padding:26px}.dht-firmware[data-firmware-theme=minecraft] .fw-top{letter-spacing:0;font-size:15px}.dht-firmware[data-firmware-theme=minecraft] .fw-symbol{border-radius:0;border:3px solid #111;background:#65666b;box-shadow:inset 2px 2px #aaa,inset -2px -2px #333}.dht-firmware[data-firmware-theme=minecraft] h2{font-size:26px}.dht-firmware[data-firmware-theme=minecraft] button{border:3px solid #111;background:#55575c;box-shadow:inset 2px 2px #aaa,inset -3px -3px #282a2e;font-size:14px}.dht-firmware[data-firmware-theme=minecraft] button[data-selected=true]{background:#397522;color:white;outline-color:#b8ef98;box-shadow:inset 2px 2px #82b869,inset -3px -3px #204816}
.dht-firmware[data-firmware-theme=pain]{border:1px solid #b993d8;border-top:4px double #cca9ee;background:radial-gradient(ellipse at 0% 0%,#603c7055,transparent 65%),#100b18f5!important;border-radius:24px 3px!important;box-shadow:0 0 35px #a95cdd33}.dht-firmware[data-firmware-theme=pain] .fw-symbol{background:repeating-radial-gradient(circle,#ceb3e4 0 2px,#523464 3px 6px);color:#24132b;border:2px solid #d4b6e8;width:43px;height:43px}.dht-firmware[data-firmware-theme=pain] h2{font-family:Georgia,serif;font-style:italic;font-size:29px}.dht-firmware[data-firmware-theme=pain] button{border-radius:16px 2px}
.dht-firmware[data-firmware-theme=nazarick]{border:5px double #bda063;background:radial-gradient(ellipse at 50% 0%,#572d6555,transparent 70%),#0e0815f5!important;box-shadow:0 0 0 2px #160c21,0 0 0 3px #665033,0 20px 70px #000a;padding:28px}.dht-firmware[data-firmware-theme=nazarick] .fw-symbol{width:50px;height:50px;border:0;filter:drop-shadow(0 0 9px #c19e7355)}.dht-firmware[data-firmware-theme=nazarick] h2{font-variant:small-caps;font-size:29px;color:#e7d7b4}.dht-firmware[data-firmware-theme=nazarick] .fw-top{font-size:10px;letter-spacing:2px}.dht-firmware[data-firmware-theme=nazarick] button{border:1px solid #af8d50;background:#261332}.dht-firmware[data-firmware-theme=nazarick] button[data-selected=true]{background:linear-gradient(#84613a,#d9be7e);color:#1c1125;outline-color:#8c713d}

.dht-firmware{max-height:88%;overflow:auto;animation:fwArrive .2s ease-out}.dht-firmware[data-animated=false]{animation:none}.dht-firmware button:focus-visible{outline:2px solid var(--fw-accent);outline-offset:3px}
@keyframes fwArrive{from{opacity:0;translate:0 8px}to{opacity:1;translate:0 0}}@media(prefers-reduced-motion:reduce){.dht-firmware{animation:none}}
.dht-firmware[data-firmware-theme=wii],.dht-firmware[data-firmware-theme=wiiu]{background:linear-gradient(#fff,#e9edf0)!important;color:#41474b;border:2px solid #b8c4cb;border-radius:28px;box-shadow:inset 0 2px white,0 15px 50px #0005}.dht-firmware[data-firmware-theme=wii] h2,.dht-firmware[data-firmware-theme=wiiu] h2{font-weight:400}.dht-firmware[data-firmware-theme=wii] button,.dht-firmware[data-firmware-theme=wiiu] button{color:#3b4c56;background:linear-gradient(#fff,#dce8ed);border:2px solid #b9c7ce;border-radius:22px;box-shadow:inset 0 2px white}.dht-firmware[data-firmware-theme=wii] button[data-selected=true],.dht-firmware[data-firmware-theme=wiiu] button[data-selected=true]{outline-color:#30c8ed;border-color:#00a6db;background:linear-gradient(#fff,#d7f7ff);box-shadow:0 0 9px #00b9eb77}.dht-firmware[data-firmware-theme=wii] .fw-version,.dht-firmware[data-firmware-theme=wiiu] .fw-version{border-color:#b8c4cb}.dht-firmware[data-firmware-theme=wiiu]{border-radius:16px;border-top:7px solid #00a4cf}
.dht-firmware[data-firmware-theme=x360][data-dashboard=blades]{border:5px solid #afb1ac;border-top:5px solid #e8e9e5;border-radius:42px 12px 12px 42px;background:linear-gradient(100deg,#c8cfc2,#eef0e9 14%,#d5dccb 90%,#9aa28c)!important;box-shadow:inset 3px 0 7px #fff,0 18px 60px #0008}.dht-firmware[data-firmware-theme=x360][data-dashboard=blades] button{border-radius:20px;border:1px solid #88927c}.dht-firmware[data-firmware-theme=x360][data-dashboard=blades] button[data-selected=true]{background:linear-gradient(#d7ed9b,#8db342);color:#24360b;box-shadow:inset 0 2px #fff9;outline-color:#6d8c3a}
.dht-firmware[data-firmware-theme=x360][data-dashboard=nxe]{border-radius:18px 4px;background:linear-gradient(120deg,#fafcf7,#bdc8b4)!important}.dht-firmware[data-firmware-theme=x360][data-dashboard=kinect]{border-radius:3px;border-top-width:12px;background:#f4f5f0!important}.dht-firmware[data-firmware-theme=x360][data-dashboard=metro]{border-radius:0;background:#e8e8e8!important;border-top:0;border-left:9px solid #498b16}.dht-firmware[data-firmware-theme=x360][data-dashboard=metro] button{border-radius:0}
/* Switch: the light System Settings card, cyan focus ring */
.dht-firmware[data-firmware-theme=switch]{background:#ebebeb!important;color:#2d2d30;border:0;border-radius:4px;box-shadow:0 20px 70px #0007;font-family:"Nunito","Trebuchet MS","Segoe UI",Arial,sans-serif!important}
.dht-firmware[data-firmware-theme=switch] .fw-top{color:#6e6e74;letter-spacing:.4px;font-size:12px}
.dht-firmware[data-firmware-theme=switch] .fw-symbol{border:0;background:#00c3e3;color:#fff}
.dht-firmware[data-firmware-theme=switch] h2{font-weight:600}
.dht-firmware[data-firmware-theme=switch] .fw-version{border-color:#d2d2d4}
.dht-firmware[data-firmware-theme=switch] .fw-version strong{color:#00a3bf}
.dht-firmware[data-firmware-theme=switch] button{background:#fff;color:#2d2d30;border:0;border-radius:4px;box-shadow:0 1px 2px #0002}
.dht-firmware[data-firmware-theme=switch] button[data-selected=true]{background:#fff;color:#2d2d30;outline:none;box-shadow:0 0 0 3px #00c3e3,0 0 0 5px #fff,0 0 14px 4px #00c3e377}
/* Nintendo 3DS: the HOME Menu's warm white dialog, mint cursor */
.dht-firmware[data-firmware-theme=n3ds]{background:linear-gradient(#fbfaf8,#ebe9e4)!important;color:#4a524f;border:2px solid #b9b6af;border-radius:10px;box-shadow:inset 0 1px #fff,0 18px 60px #0006;font-family:"Trebuchet MS","Segoe UI",Arial,sans-serif!important}
.dht-firmware[data-firmware-theme=n3ds] .fw-top{color:#12795f}
.dht-firmware[data-firmware-theme=n3ds] .fw-symbol{border:0;background:#3fe3b5;color:#0b3a2d;border-radius:8px}
.dht-firmware[data-firmware-theme=n3ds] .fw-version{border-color:#cfccc5}
.dht-firmware[data-firmware-theme=n3ds] .fw-version strong{color:#1f8f72}
.dht-firmware[data-firmware-theme=n3ds] button{background:linear-gradient(#fff,#e6e3dd);color:#4a524f;border:2px solid #b9b6af;border-radius:8px}
.dht-firmware[data-firmware-theme=n3ds] button[data-selected=true]{background:linear-gradient(#fff,#dff8ef);color:#0b3a2d;outline:none;border-color:#1f8f72;box-shadow:0 0 0 3px #3fe3b5}
/* PS1: the BIOS screens' dark panel, bevelled grey buttons, typewriter capitals */
.dht-firmware[data-firmware-theme=ps1]{background:linear-gradient(#1b1e27,#0c0e14)!important;color:#d9dbe8;border:2px solid #4b5170;border-radius:0;box-shadow:0 0 0 2px #0c0e14,0 18px 60px #000c;font-family:"Courier New",ui-monospace,monospace!important;text-transform:uppercase}
.dht-firmware[data-firmware-theme=ps1] .fw-top{color:#8fd0ff;letter-spacing:2px}
.dht-firmware[data-firmware-theme=ps1] .fw-symbol{border:2px outset #8c91ac;border-radius:0;background:#2d3650;color:#fff}
.dht-firmware[data-firmware-theme=ps1] h2{font-weight:700;letter-spacing:1px}
.dht-firmware[data-firmware-theme=ps1] .fw-version{border-color:#4b5170}
.dht-firmware[data-firmware-theme=ps1] .fw-version strong{color:#8fd0ff}
.dht-firmware[data-firmware-theme=ps1] button{background:linear-gradient(#5a6080,#2d3650);color:#e4e6f2;border:2px outset #8c91ac;border-radius:0;text-transform:uppercase}
.dht-firmware[data-firmware-theme=ps1] button[data-selected=true]{background:linear-gradient(#8c91ac,#56627e);color:#fff;outline:2px solid #fff;outline-offset:2px}
/* iiSU style: a white rounded card, pill buttons, the sky accent */
.dht-firmware[data-firmware-theme=iisu]{background:#fff!important;color:#2b2f3a;border:1.5px solid #e3e6ee;border-radius:26px;box-shadow:0 10px 40px #0f2a4833;font-family:"Segoe UI","Motiva Sans",system-ui,sans-serif!important}
.dht-firmware[data-firmware-theme=iisu] .fw-top{color:#4aa6ee}
.dht-firmware[data-firmware-theme=iisu] .fw-symbol{border:0;background:#8fd2ff;color:#0f2a48}
.dht-firmware[data-firmware-theme=iisu] h2{font-weight:700}
.dht-firmware[data-firmware-theme=iisu] .fw-version{border-color:#e3e6ee}
.dht-firmware[data-firmware-theme=iisu] .fw-version strong{color:#4aa6ee}
.dht-firmware[data-firmware-theme=iisu] button{background:#f2f4f8;color:#2b2f3a;border:1.5px solid #e1e5ee;border-radius:22px;font-weight:600}
.dht-firmware[data-firmware-theme=iisu] button[data-selected=true]{background:#8fd2ff;color:#0f2a48;border-color:#4aa6ee;outline:none;box-shadow:0 0 0 3px #8fd2ff88}

/* Bundled dashboard update dialogs. */
.dht-firmware-layer:is([data-firmware-skin="old-big-picture"],[data-firmware-skin="old-beta-big-picture"]){background:#03112466}
.dht-firmware:is([data-firmware-theme="old-big-picture"],[data-firmware-theme="old-beta-big-picture"]){
  inset:50% auto auto 50%;transform:translate(-50%,-50%);width:min(460px,90%);max-height:90%;overflow:auto;
}
.dht-firmware[data-firmware-theme="onyx"]{background:#171719!important;color:#f0f0f0;border:1px solid #777;border-radius:4px;box-shadow:inset 0 1px #ffffff66,0 18px 60px #0009}
.dht-firmware[data-firmware-theme="onyx"] button{border-radius:4px;background:linear-gradient(#ffffff25,#00000030);color:inherit}.dht-firmware[data-firmware-theme="onyx"] button[data-selected=true]{background:var(--fw-accent);color:#14202c;box-shadow:0 0 12px #ffffff30}
.dht-firmware[data-firmware-theme="silver"]{background:linear-gradient(#f3f5f7,#aeb8c4)!important;color:#182331;border:2px outset #e4eaf1;border-radius:10px;box-shadow:inset 0 1px #ffffff66,0 18px 60px #0009}
.dht-firmware[data-firmware-theme="silver"] button{border-radius:4px;background:linear-gradient(#ffffff25,#00000030);color:inherit}.dht-firmware[data-firmware-theme="silver"] button[data-selected=true]{background:var(--fw-accent);color:#14202c;box-shadow:0 0 12px #ffffff30}
.dht-firmware[data-firmware-theme="blue-glass"]{background:linear-gradient(135deg,#c7edffed,#176394ed)!important;color:#fff;border:2px solid #c5ecff;border-radius:18px;box-shadow:inset 0 1px #ffffff66,0 18px 60px #0009}
.dht-firmware[data-firmware-theme="blue-glass"] button{border-radius:4px;background:linear-gradient(#ffffff25,#00000030);color:inherit}.dht-firmware[data-firmware-theme="blue-glass"] button[data-selected=true]{background:var(--fw-accent);color:#14202c;box-shadow:0 0 12px #ffffff30}
.dht-firmware[data-firmware-theme="gameamp"]{background:linear-gradient(#565c58,#222821)!important;color:#d7efbb;border:3px ridge #939e8c;border-radius:3px;box-shadow:inset 0 1px #ffffff66,0 18px 60px #0009}
.dht-firmware[data-firmware-theme="gameamp"] button{border-radius:4px;background:linear-gradient(#ffffff25,#00000030);color:inherit}.dht-firmware[data-firmware-theme="gameamp"] button[data-selected=true]{background:var(--fw-accent);color:#14202c;box-shadow:0 0 12px #ffffff30}
.dht-firmware[data-firmware-theme="gamecube"]{background:linear-gradient(145deg,#51416d,#211535)!important;color:#eee5ff;border:3px outset #9981be;border-radius:18px 4px 18px 4px;box-shadow:inset 0 1px #ffffff66,0 18px 60px #0009}
.dht-firmware[data-firmware-theme="gamecube"] button{border-radius:4px;background:linear-gradient(#ffffff25,#00000030);color:inherit}.dht-firmware[data-firmware-theme="gamecube"] button[data-selected=true]{background:var(--fw-accent);color:#14202c;box-shadow:0 0 12px #ffffff30}
.dht-firmware[data-firmware-theme="ios6"]{background:linear-gradient(#7186a4,#293d5e)!important;color:#fff;border:2px solid #d6e2f2;border-radius:14px;box-shadow:inset 0 1px #ffffff66,0 18px 60px #0009}
.dht-firmware[data-firmware-theme="ios6"] button{border-radius:9px;background:linear-gradient(#ffffff25,#00000030);color:inherit}.dht-firmware[data-firmware-theme="ios6"] button[data-selected=true]{background:var(--fw-accent);color:#14202c;box-shadow:0 0 12px #ffffff30}
.dht-firmware[data-firmware-theme="old-big-picture"]{background:linear-gradient(125deg,#214965,#101e30)!important;color:#e2f3ff;border:1px solid #6496b4;border-radius:2px;box-shadow:inset 0 1px #ffffff66,0 18px 60px #0009}
.dht-firmware[data-firmware-theme="old-big-picture"] .fw-symbol{border-radius:2px;background:linear-gradient(#225675,#16354d)}
.dht-firmware[data-firmware-theme="old-big-picture"] button{border-radius:4px;background:linear-gradient(#ffffff25,#00000030);color:inherit}.dht-firmware[data-firmware-theme="old-big-picture"] button[data-selected=true]{background:var(--fw-accent);color:#14202c;box-shadow:0 0 12px #ffffff30}
.dht-firmware[data-firmware-theme="santa-express"]{background:linear-gradient(135deg,#641e24,#24120e)!important;color:#fff0cd;border:3px ridge #d6b777;border-radius:16px;box-shadow:inset 0 1px #ffffff66,0 18px 60px #0009}
.dht-firmware[data-firmware-theme="santa-express"] button{border-radius:4px;background:linear-gradient(#ffffff25,#00000030);color:inherit}.dht-firmware[data-firmware-theme="santa-express"] button[data-selected=true]{background:var(--fw-accent);color:#14202c;box-shadow:0 0 12px #ffffff30}
/* WiiFlow pairs graphite panels with the silver bevels of its game cases. */
.dht-firmware-layer[data-firmware-skin="wiiflow-default"]{background:#05070888}
.dht-firmware[data-firmware-theme="wiiflow-default"]{
  inset:50% auto auto 50%;transform:translate(-50%,-50%);width:min(470px,90%);max-height:90%;overflow:auto;
  padding:0 22px 22px;color:#f3f6f8;background:linear-gradient(#373c41,#202326);
  border:1px solid #8c959d;border-radius:7px;box-shadow:inset 0 0 0 1px #101214,0 16px 44px #000b;
  font-family:"Arial Narrow",Arial,sans-serif!important;backdrop-filter:none;
}
.dht-firmware[data-firmware-theme="wiiflow-default"] .fw-top{
  margin:0 -22px;padding:10px 15px;background:linear-gradient(#6c737a,#464c51);
  border-bottom:1px solid #181b1e;color:#fff;font-weight:700;letter-spacing:.075em;font-size:13px;
  box-shadow:inset 0 1px #ffffff59;text-shadow:0 1px 2px #0009;
}
.dht-firmware[data-firmware-theme="wiiflow-default"] .fw-symbol{
  width:24px;height:24px;border:1px solid #c5cdd4;border-radius:4px;background:#292e33;font-size:17px;
}
.dht-firmware[data-firmware-theme="wiiflow-default"] h2{font-weight:600}
.dht-firmware[data-firmware-theme="wiiflow-default"] .fw-version{
  padding:11px 12px;background:#15181b;border:1px solid #555e66;border-radius:4px;
}
.dht-firmware[data-firmware-theme="wiiflow-default"] button{
  border-radius:5px;background:linear-gradient(#555c63,#30353a);color:#fff;border-color:#7e8891;
  box-shadow:inset 0 1px #ffffff33;font-weight:600;
}
.dht-firmware[data-firmware-theme="wiiflow-default"] button[data-selected=true],
.dht-firmware[data-firmware-theme="wiiflow-default"] button:focus-visible{
  background:linear-gradient(#e8eef2,#acbbc7);color:#192229;border-color:#e1e9ee;
  outline:2px solid #b9ddeb;outline-offset:2px;box-shadow:0 0 12px #b9ddeb50;
}

/* The early Big Picture look uses flat navy panels and cyan focus edges. */
.dht-firmware[data-firmware-theme="old-beta-big-picture"]{
  background:linear-gradient(160deg,#1d4a64,#102d46 65%,#091d32);color:#e0f2fa;
  border:1px solid #5493ad;border-radius:2px;box-shadow:0 14px 38px #001222c9;
  font-family:"Segoe UI",Arial,sans-serif!important;
}
.dht-firmware[data-firmware-theme="old-beta-big-picture"] .fw-symbol{border-radius:2px;background:#173d57}
.dht-firmware[data-firmware-theme="old-beta-big-picture"] button{
  background:#173c57;border-color:#5493ad;color:#e0f2fa;border-radius:2px;
}
.dht-firmware[data-firmware-theme="old-beta-big-picture"] button[data-selected=true],
.dht-firmware[data-firmware-theme="old-beta-big-picture"] button:focus-visible{
  background:#9cddea;color:#123148;outline-color:#b9f0fa;
}

/* Reading Room uses the same paper, ink and olive accents as its home. */
.dht-firmware[data-firmware-theme="reading"]{
  background:linear-gradient(145deg,#fbefda,#ebd2a9);color:#443725;
  border:1px solid #a68458;border-radius:7px;box-shadow:0 14px 35px #23181080;
  font-family:Georgia,serif!important;
}
.dht-firmware[data-firmware-theme="reading"] .fw-symbol{border-radius:4px;background:#f9ecd4}
.dht-firmware[data-firmware-theme="reading"] .fw-version{border-color:#a684586b}
.dht-firmware[data-firmware-theme="reading"] button{
  border-radius:5px;background:#f9ecd4;border-color:#a68458;color:#443725;
}
.dht-firmware[data-firmware-theme="reading"] button[data-selected=true],
.dht-firmware[data-firmware-theme="reading"] button:focus-visible{
  background:#526443;color:#fff4e1;outline-color:#526443;
}
`;
