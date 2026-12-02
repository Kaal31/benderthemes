export const OLD_BETA_PAGE_CSS=`
.dht-oldbeta .beta-browser-options-shade{position:absolute;inset:0;z-index:30;background:#06111e88;display:grid;place-items:center;animation:beta-controls-reveal 160ms}
.dht-oldbeta .beta-browser-options{width:18%;padding:calc(var(--beta-w)*.008);background:linear-gradient(#12202d,#081c2a);border:3px solid #608aa6;box-shadow:0 0 8px #a2d5f080;display:flex;flex-direction:column;gap:3px}
.dht-oldbeta .beta-browser-options button{padding:6px 4px;text-align:left;font-size:calc(var(--beta-w)*.011);border:1px solid transparent;min-height:calc(var(--beta-h)*.038)}
.dht-oldbeta .beta-browser-options button:focus{background:linear-gradient(#d9e0e5,#aebcc6);border-color:#fff;color:#203447;box-shadow:0 0 5px #d4edff}
.dht-oldbeta .beta-browser-options-shade>p{position:absolute;top:73%;font-size:calc(var(--beta-w)*.012)}.dht-oldbeta .beta-browser-options-hints{position:absolute;bottom:4%;background:#07131f;padding:8px;display:flex;gap:20px}
.dht-oldbeta[data-mode=recent] .beta-categories{top:4%;width:46%;height:5%;transition:none;gap:calc(var(--beta-w)*.004)}
.dht-oldbeta[data-mode=recent] .beta-categories button{width:0;min-width:0;flex:1;margin:0;font-size:calc(var(--beta-w)*.013);padding:0}
.dht-oldbeta[data-mode=recent] .beta-categories::before{display:none}
.dht-oldbeta[data-mode=recent] .beta-categories button[aria-pressed=true]{transform:none;background:linear-gradient(#dae4e9,#a0b8c6);color:#324e60}
.dht-oldbeta .beta-side-page :is(.beta-store-tabs,.beta-community-tabs){gap:calc(var(--beta-w)*.004)}
.dht-oldbeta .beta-side-page :is(.beta-store-tabs,.beta-community-tabs) button{width:0;min-width:0;flex:1;margin:0}
.dht-oldbeta .beta-page-departure{pointer-events:none!important}
.dht-oldbeta .beta-home-scene{position:absolute;inset:0}
.dht-oldbeta .beta-home-scene[inert] *{animation-play-state:paused!important}
.dht-oldbeta[data-mode=games] .beta-categories{visibility:hidden}
.dht-oldbeta .beta-games-toolbar h1{font-size:calc(var(--beta-w)*.022)}
.dht-oldbeta .beta-side-page{position:absolute;inset:0;z-index:20;background:radial-gradient(ellipse at 95% 0%,#294556,#0a1b25 65%,#07151c);font-size:calc(var(--beta-w)*.013);color:#c7d9e2;overflow:hidden}
.dht-oldbeta .beta-side-page button{color:inherit;border:0;border-radius:0;background:none;padding:0}
.dht-oldbeta .beta-side-page button:focus{outline:none}
.dht-oldbeta .beta-side-page footer{bottom:3%;left:3%;right:3%;font-size:calc(var(--beta-w)*.01)}
.dht-oldbeta .beta-side-page footer>span{display:flex;gap:15px;align-items:center}
.dht-oldbeta .beta-side-page footer button:focus{color:#fff;text-shadow:0 0 8px #97c9e9}
.dht-oldbeta .beta-friends-left{position:absolute;left:2%;top:4%;width:47%;bottom:9%;border-right:2px solid #385465}
.dht-oldbeta .beta-chat-user{position:relative;display:flex;gap:10px;align-items:center;height:10%;border-bottom:2px solid #426577;padding:0 10px 8px 0}
.dht-oldbeta .beta-chat-user>img{width:40px;height:40px;object-fit:cover}.dht-oldbeta .beta-chat-user small{display:block;font-size:.8em}
.dht-oldbeta .beta-chat-user nav{display:flex;gap:5px;margin-left:auto;align-self:end}
.dht-oldbeta .beta-chat-user nav button{background:linear-gradient(#5a8298,#29495b);padding:7px;font-size:.8em}
.dht-oldbeta .beta-chat-user nav button[aria-pressed=false]{opacity:.5}
.dht-oldbeta .beta-friend-list{height:90%;overflow:auto;scrollbar-width:thin;padding-right:6px}
.dht-oldbeta .beta-friend-row{display:flex;align-items:center;gap:9px;width:100%;height:calc(var(--beta-h)*.095);text-align:left;padding:5px!important;color:#a9c27f!important;border:2px solid transparent!important}
.dht-oldbeta .beta-friend-row small{display:block;font-size:.72em;line-height:1.1}.dht-oldbeta .beta-friend-row:focus,.dht-oldbeta .beta-friend-row[aria-pressed=true]{background:#a3b0b3!important;border-color:#d2e6f0!important;color:#57762d!important}
.dht-oldbeta .beta-chat-avatar{position:relative;display:grid;place-items:center;flex:none;width:calc(var(--beta-w)*.044);aspect-ratio:1;background:#234655;border:2px solid #85a866;color:#adc4cf;font-size:1.4em;overflow:hidden}
.dht-oldbeta .beta-chat-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.dht-oldbeta .beta-chat-avatar img[hidden]{display:none}
.dht-oldbeta .beta-chat-right{position:absolute;left:50%;top:4%;right:3%;bottom:9%;display:flex;flex-direction:column}
.dht-oldbeta .beta-chat-right header{height:10%;display:flex;align-items:center;gap:10px;padding-bottom:7px}.dht-oldbeta .beta-chat-right header strong{font-weight:600}
.dht-oldbeta .beta-conversation{flex:1;background:#071924b8;padding:8px}.dht-oldbeta .beta-conversation>small{font-size:.7em;color:#34505d}
.dht-oldbeta .beta-chat-entry{display:flex;height:8%;gap:5px;margin-top:5px}.dht-oldbeta .beta-chat-entry button{background:linear-gradient(#294b60,#132e3e);border:2px solid #3b5b6e;padding:6px;font-size:.8em}.dht-oldbeta .beta-chat-entry button:focus{border-color:#d4e9f2}.dht-oldbeta .beta-chat-compose-button{flex:1;text-align:left;overflow:hidden}.dht-oldbeta .beta-steam-groups{padding:20px!important}
.dht-oldbeta .beta-browser-menu{position:absolute;inset:0 0 10%;transform-origin:50% 10%}
.dht-oldbeta .beta-browser-tabs{height:6%;display:flex;justify-content:center;gap:8px;align-items:end;background:#07172280}
.dht-oldbeta .beta-browser-tabs button{width:10%;height:85%;background:linear-gradient(#5a7c90,#28485a);color:#0b2533;font-size:.9em}
.dht-oldbeta .beta-browser-tabs button[aria-selected=true],.dht-oldbeta .beta-browser-tabs button:focus{background:linear-gradient(#91acbc,#456b83);color:#e1eef6}
.dht-oldbeta .beta-favorites-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:calc(var(--beta-h)*.35);gap:calc(var(--beta-h)*.03) calc(var(--beta-w)*.015);padding:2.5% 5%;background:linear-gradient(#365a70aa,transparent)}
.dht-oldbeta .beta-web-tile{position:relative;display:flex;flex-direction:column;border:3px solid #355a70!important;background:linear-gradient(135deg,#102c38,#04121b)!important;transition:transform 140ms,outline-color 140ms;min-width:0}
.dht-oldbeta .beta-web-tile svg{position:absolute;inset:0;width:100%;height:92%;color:#6b8a9370;opacity:.5}
.dht-oldbeta .beta-web-tile>span{position:relative;align-self:stretch;width:100%;min-width:0;text-align:center;flex:1;display:grid;place-items:center;font-weight:300;font-size:calc(var(--beta-w)*.028);color:#a3b5bc}
.dht-oldbeta .beta-web-tile>small{position:relative;align-self:stretch;width:100%;box-sizing:border-box;padding:0 6px;text-align:left;display:block;background:#263640;color:#a4b9c3;font-size:.65em;line-height:1.5}
.dht-oldbeta .beta-web-tile:focus{z-index:2;transform:scale(1.065);border-color:#d2e8f1!important;box-shadow:0 0 9px #d3eef5a0}.dht-oldbeta .beta-web-tile:focus>small{background:#d5e1e7;color:#344e5e}
.dht-oldbeta .beta-browser-empty{grid-column:1/-1;text-align:center;padding:10%}
.dht-oldbeta .beta-browser-page{position:absolute;inset:0 0 10%;animation:beta-browser-arrive 320ms cubic-bezier(.22,.61,.36,1)}
@keyframes beta-browser-arrive{from{transform:perspective(1200px) rotateX(-12deg) scale(1.12);opacity:0}to{transform:none;opacity:1}}
.dht-oldbeta .beta-browser-address{display:flex;gap:10px;height:7%;padding:5px 5%;background:#0c1d26}.dht-oldbeta .beta-browser-address input{flex:1;min-width:0;border:2px solid #3d5260;background:#1b303f;color:#d1e3ec;padding:4px}.dht-oldbeta .beta-browser-address button{padding:4px;background:#294a5e;font-size:.8em}
.dht-oldbeta .beta-browser-handoff{padding:12% 10%;background:linear-gradient(#31566d,#0a1b25);height:93%}.dht-oldbeta .beta-browser-handoff h1{font-weight:300}.dht-oldbeta .beta-browser-handoff button{padding:12px 20px;background:#294b60;margin-right:15px}.dht-oldbeta .beta-browser-handoff button:focus{background:#b8d2df;color:#234355}
.dht-oldbeta .beta-page-error{position:absolute;bottom:10%;left:5%;color:#f6c6b4}
.dht-oldbeta .beta-keyboard-overlay{position:absolute;inset:0;z-index:40;display:grid;grid-template-rows:auto auto auto auto;place-content:center;justify-items:center;gap:calc(var(--beta-h)*.015);background:radial-gradient(ellipse at 50% 30%,#214057ab,#081c2bf0 83%);animation:beta-controls-reveal 170ms}
.dht-oldbeta .beta-keyboard-text{width:min(44vw,560px);min-height:32px;padding:6px 12px;background:#0e2435;border:1px solid #6d93ad80;color:#e2eff7;font-size:clamp(14px,1.5vw,20px)}
.dht-oldbeta .beta-daisy{position:relative;width:min(62vw,calc(var(--beta-h)*.66));aspect-ratio:1;border:1px solid #678da54f;border-radius:50%;background:radial-gradient(circle,#1c3c54,#112b3e 74%);box-shadow:0 8px 34px #06152180,inset 0 0 0 5px #0e253666}
.dht-oldbeta .beta-daisy-group{position:absolute;width:21.5%;height:21.5%;transform:translate(-50%,-50%);isolation:isolate}
.dht-oldbeta .beta-daisy-petal{position:absolute;inset:-17% -3%;z-index:-1;pointer-events:none;--petal-shape:polygon(50% 0%,57% 5%,68% 13%,80% 23%,90% 34%,97% 45%,100% 56%,99% 68%,95% 79%,87% 88%,76% 94%,63% 98%,50% 100%,37% 98%,24% 94%,13% 88%,5% 79%,1% 68%,0 56%,3% 45%,10% 34%,20% 23%,32% 13%,43% 5%);clip-path:var(--petal-shape);background:#55768c}
.dht-oldbeta .beta-daisy-group:is([data-selected=true],:focus-within){z-index:2}
.dht-oldbeta .beta-daisy-petal::after{content:'';position:absolute;inset:1px;clip-path:inherit;background:linear-gradient(165deg,#2d506a,#203c54 72%,#1c354b)}
.dht-oldbeta .beta-daisy-group[data-selected=true] .beta-daisy-petal,.dht-oldbeta .beta-daisy-group:focus-within .beta-daisy-petal{background:#a3c9df}
.dht-oldbeta .beta-daisy-group[data-selected=true] .beta-daisy-petal::after,.dht-oldbeta .beta-daisy-group:focus-within .beta-daisy-petal::after{background:linear-gradient(165deg,#608da9,#375f7c 72%,#294a63)}
.dht-oldbeta .beta-daisy:has(.beta-daisy-group[data-selected=true]) .beta-daisy-stick{box-shadow:0 3px 3px #0008,inset 0 0 0 2px #b3c6d03c,0 0 16px #789cb45c}
.dht-oldbeta .beta-daisy-group button{position:absolute;width:36%;height:36%;padding:0;border:0;border-radius:50%;background:transparent;font-size:clamp(12px,1.6vw,22px);color:#d7e7f1;font-weight:500}
.dht-oldbeta .beta-daisy-group button:nth-of-type(1){left:0;top:32%}.dht-oldbeta .beta-daisy-group button:nth-of-type(2){left:32%;top:0}.dht-oldbeta .beta-daisy-group button:nth-of-type(3){right:0;top:32%}.dht-oldbeta .beta-daisy-group button:nth-of-type(4){left:32%;bottom:0}
.dht-oldbeta .beta-daisy-group button:hover,.dht-oldbeta .beta-daisy-group button:focus-visible{background:#6a9bb5;color:#fff;outline:1px solid #bfe4f4}
.dht-oldbeta .beta-daisy-stick{position:absolute;left:41%;top:41%;width:18%;height:18%;border-radius:50%!important;border:2px solid #101e29!important;background:radial-gradient(circle at 39% 29%,#83939d,#3b4f5d 65%,#253645)!important;box-shadow:0 3px 3px #0008,inset 0 0 0 2px #b3c6d03c;color:#eff6fb;font-size:clamp(12px,1.5vw,20px)}
.dht-oldbeta .beta-keyboard-hints{display:grid;grid-template-columns:repeat(3,auto);gap:6px 14px;align-items:center;text-align:center;color:#bdd0dd;font-size:clamp(10px,1.05vw,14px)}
.dht-oldbeta .beta-keyboard-hints b,.dht-oldbeta .beta-keyboard-done b{display:inline-block;border:1px solid #7894a3;border-radius:4px;padding:1px 5px}
.dht-oldbeta .beta-keyboard-done{display:flex;gap:25px;font-size:clamp(11px,1.2vw,16px)}
.dht-oldbeta .beta-keyboard-done button:first-child{color:#c1df8f}
@media(prefers-reduced-motion:reduce){.dht-oldbeta .beta-keyboard-overlay{animation:none}}
.dht-oldbeta .beta-recent-label{left:50%;top:42%;width:calc(var(--beta-w)*.21);text-align:center;transition:transform 190ms cubic-bezier(.22,.61,.36,1);font-size:calc(var(--beta-w)*.025)}
.dht-oldbeta .beta-collection-picker{position:relative;margin-right:17%;min-width:25%;font-size:calc(var(--beta-w)*.014)}
.dht-oldbeta .beta-collection-picker>button{width:100%;text-align:left;padding:6px 12px;background:linear-gradient(#6793aa,#3b647b);color:#daeaf1}.dht-oldbeta .beta-collection-picker>button:focus{outline:2px solid #d2e7f2}
.dht-oldbeta .beta-collection-options{max-height:calc(var(--beta-h)*.4);overflow:auto;position:absolute;top:100%;left:0;right:0;z-index:12;padding:4px;background:#24475b;border:1px solid #8cabbc;box-shadow:0 5px 14px #00132190}
.dht-oldbeta .beta-collection-options button{display:block;width:100%;text-align:left;padding:6px 10px;color:#cfe2eb}.dht-oldbeta .beta-collection-options button[aria-selected=true]{background:#c2d9e5;color:#234358}
`;
