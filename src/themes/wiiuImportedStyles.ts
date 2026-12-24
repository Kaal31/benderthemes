/** Imported glass must remain translucent instead of inheriting opaque stock rims. */
export const WIIU_IMPORTED_CSS=`
.nt-wiiu[data-wiiu-pointer-active=true],.nt-wiiu[data-wiiu-pointer-active=true] *{cursor:none!important}
.nt-home.nt-wiiu[data-imported-glass=true][data-view=grid] .nt-tile:not(.nt-empty){border:7px solid #e7fff566;background:linear-gradient(145deg,#f7fff74a,#d7e6e52b);box-shadow:inset 0 1px 3px #fff9,0 3px 9px #24483e55}
.nt-home.nt-wiiu[data-imported-glass=true][data-view=grid] .nt-empty{border:1px solid #d5f4ed33;background:linear-gradient(145deg,#ffffff20,#99c4c41a);box-shadow:inset 0 1px 5px #eaffff33,0 3px 6px #163b4a44}
.nt-home.nt-wiiu[data-imported-glass=true][data-view=grid] .nt-empty:after{background:none;box-shadow:inset 0 1px 3px #ffffff30}
.nt-home.nt-wiiu[data-imported-selection=true][data-view=grid] .nt-tile[data-focus=true]{border-color:transparent;background:transparent;box-shadow:none;outline:none!important;overflow:visible}
.nt-home.nt-wiiu[data-imported-selection=true][data-view=grid] .nt-tile[data-focus=true]:before,.nt-home.nt-wiiu[data-imported-selection=true][data-view=grid] .nt-tile[data-focus=true]:after{display:none}
.nt-wiiu .nt-imported-selection{position:absolute;inset:-18%;width:136%;height:136%;max-width:none;object-fit:fill;pointer-events:none;z-index:0}
.nt-home.nt-wiiu[data-imported-selection=true] .nt-tile>.nt-wiiu-art-frame{z-index:1}
.nt-home.nt-wiiu[data-imported-page=true] .nt-pages button{background:var(--nt-imported-page)}
.nt-home.nt-wiiu[data-imported-page-active=true] .nt-pages button[aria-current]{background:var(--nt-imported-page-active)}
.nt-home.nt-wiiu[data-imported-title=true][data-theme-bg=true] .nt-selected-name{text-shadow:0 1px 2px var(--nt-imported-title-shadow,#000)}
.nt-home.nt-wiiu[data-plaza=true][data-imported-plaza-swap=true] .nt-screen-swap{background:none;border:0;box-shadow:none;isolation:isolate}
.nt-home.nt-wiiu[data-plaza=true][data-imported-plaza-swap=true] .nt-swap-body{display:block;position:absolute;left:0;top:0;width:176px;height:176px;max-width:none;pointer-events:none;z-index:-1}
/* Layout-only edits can hide/tint a stock frame without replacing its texture. */
.nt-home.nt-wiiu[data-view=grid][data-imported-rim=true] .nt-tile:not(.nt-empty){border-color:var(--nt-imported-rim);background:transparent;box-shadow:0 2px 7px var(--nt-imported-shadow,#0003)}
.nt-home.nt-wiiu[data-view=grid][data-imported-hidden-rim=true] .nt-tile:not(.nt-empty),.nt-home.nt-wiiu[data-view=grid][data-imported-hidden-rim=true] .nt-tile:not(.nt-empty):after{background:transparent;box-shadow:none}
.nt-home.nt-wiiu[data-view=grid][data-imported-empty=true] .nt-empty{border:1px solid var(--nt-imported-empty);background:linear-gradient(145deg,#ffffff08,var(--nt-imported-empty));box-shadow:inset 0 1px 3px #ffffff18}
.nt-home.nt-wiiu[data-view=grid][data-imported-empty=true] .nt-empty:after{background:none;box-shadow:none}
.nt-home.nt-wiiu[data-view=grid][data-imported-glass-alpha=true] .nt-tile .nt-wiiu-art-frame:after{opacity:var(--nt-imported-glass-alpha)}
.nt-home.nt-wiiu[data-view=grid][data-imported-gradient-alpha=true] .nt-tile:after{opacity:var(--nt-imported-gradient-alpha)}
`;
