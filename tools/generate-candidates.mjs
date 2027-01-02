#!/usr/bin/env node
/** Generates 24 standalone Profiles page candidate designs + gallery index. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'candidates');
fs.mkdirSync(outDir, { recursive: true });

const logo = fs.readFileSync(path.join(root, 'public/kestrel-logo.png')).toString('base64');
// Use a compact logo data URI for the generated pages.
const logoSmall = logo; // replace below if a 128px version exists
const smallPath = path.join(root, 'tmp-logo-128.png');
const logoData = fs.existsSync(smallPath) ? fs.readFileSync(smallPath).toString('base64') : logoSmall;

const profiles = [
  { name: 'Default', glyph: 'D', active: true, default: true, dpi: '800', hz: '1000 Hz', maps: '0', accent: '#6da34d' },
  { name: 'Competitive', glyph: 'C', active: false, default: false, dpi: '1600', hz: '1000 Hz', maps: '7', accent: '#8fd0cf' },
  { name: 'Workstation', glyph: 'W', active: false, default: false, dpi: '400', hz: '500 Hz', maps: '3', accent: '#d8a14a' },
];

const shellCss = `
:root{--green:#6da34d;--green-hover:#7cb35a;--green-dark:#578c32;--green-deep:#3f6c11;--green-pale:#99bf82;--page:#080908;--inset:#0d0f0e;--card:#151816;--card-raised:#1f221f;--track:#222622;--border:#252925;--border-strong:#3a3f39;--line:#1c1f1c;--text:#ebecea;--strong:#fff;--label:#d3d6d1;--muted:#919590;--faint:#6f746e;--ring:rgba(255,255,255,.07);--font:'Nunito','Segoe UI Variable Display','Segoe UI',system-ui,sans-serif}
*{box-sizing:border-box;corner-shape:squircle}
html,body{height:100%;margin:0}
body{background:var(--page);color:var(--text);font-family:var(--font);font-size:13px;font-weight:600;display:flex;flex-direction:column;overflow:hidden}
.topnav{height:62px;flex:0 0 62px;display:flex;align-items:center;justify-content:space-between;padding:0 24px;border-bottom:1px solid var(--line)}
.nav-left,.nav-right{display:flex;align-items:center;gap:12px}
.brand{display:flex;align-items:center;gap:11px;margin-right:34px}
.brand img{width:42px;height:42px;display:block}
.brand span{font-size:13px;font-weight:800;letter-spacing:.16em;color:var(--strong)}
.nav-tabs{display:flex;height:62px;gap:26px;align-items:stretch}
.nav-tab{display:flex;align-items:center;padding:0 3px;color:var(--muted);font-size:13px;font-weight:650;position:relative}
.nav-tab.active{color:var(--strong)}
.nav-tab.active::after{content:'';position:absolute;left:0;right:0;bottom:0;height:2.5px;background:var(--green);border-radius:2px 2px 0 0}
.profile-pill{display:flex;align-items:center;gap:9px;height:40px;padding:0 12px;border:1px solid var(--border);border-radius:10px;background:var(--card);font-size:12px;font-weight:700}
.pill-dot{width:7px;height:7px;border-radius:50%;background:var(--green)}
.auto-badge{font-size:9px;font-weight:800;letter-spacing:.08em;color:var(--green-pale);background:color-mix(in srgb,var(--green) 16%,transparent);border:1px solid color-mix(in srgb,var(--green) 40%,transparent);padding:2px 6px;border-radius:5px}
.icon-btn{width:34px;height:34px;display:grid;place-items:center;border:1px solid transparent;border-radius:8px;background:transparent;color:var(--muted);cursor:pointer}
.win-controls{display:flex;gap:2px;margin-left:14px;color:var(--muted)}
.win-controls span{width:34px;height:34px;display:grid;place-items:center;font-size:14px}
.page{flex:1;min-height:0;padding:26px 32px 32px;overflow:auto}
.page-title{font-size:26px;font-weight:800;letter-spacing:-.01em;color:var(--strong);margin:0}
.page-sub{margin:6px 0 22px;color:var(--muted);font-size:12.5px;font-weight:600}
.layout{display:grid;grid-template-columns:286px 1fr;gap:18px;align-items:start}
.panel{background:var(--card);border:1px solid var(--border);border-radius:16px;box-shadow:0 0 0 1px var(--ring),0 2px 0 rgba(0,0,0,.35),0 16px 34px rgba(0,0,0,.45)}
.apps-panel{padding:16px 14px}
.eyebrow{font-size:10px;font-weight:800;letter-spacing:.11em;color:var(--faint);margin-bottom:12px}
.search{display:flex;align-items:center;gap:8px;height:36px;padding:0 11px;border:1px solid var(--border);border-radius:9px;background:var(--inset);color:var(--faint);margin-bottom:12px}
.search input{flex:1;min-width:0;border:0;background:transparent;color:var(--text);font:inherit;font-size:12px;outline:none}
.app-row{display:flex;align-items:center;gap:10px;width:100%;height:46px;padding:0 10px;border:1px solid transparent;border-radius:9px;background:transparent;color:var(--label);cursor:pointer;text-align:left;font:inherit;font-size:12.5px;font-weight:700;margin-bottom:4px}
.app-row.selected{background:color-mix(in srgb,var(--green) 12%,var(--card));border-color:color-mix(in srgb,var(--green) 45%,var(--border));color:var(--strong)}
.app-icon{width:26px;height:26px;border-radius:7px;display:grid;place-items:center;background:var(--track);color:var(--muted);font-size:13px;flex:0 0 auto}
.app-row.selected .app-icon{background:var(--green);color:#0b0f0a}
.app-name{flex:1;min-width:0}
.badge{display:inline-flex;align-items:center;height:18px;padding:0 7px;border-radius:5px;font-size:9px;font-weight:800;letter-spacing:.06em}
.badge.fallback{color:var(--green-pale);background:color-mix(in srgb,var(--green) 16%,transparent)}
.badge.active{color:#0b0f0a;background:var(--green)}
.badge.default{color:var(--muted);background:var(--track);border:1px solid var(--border)}
.count{font-size:11px;font-weight:700;color:var(--faint)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:32px;padding:0 13px;border-radius:8px;border:1px solid var(--border);background:var(--card-raised);color:var(--strong);font:inherit;font-size:12px;font-weight:750;cursor:pointer}
.btn.full{width:100%;margin-top:12px}
.detail{overflow:hidden}
.detail-head{display:flex;align-items:center;justify-content:space-between;padding:22px 24px;border-bottom:1px solid var(--line)}
.detail-title-row{display:flex;align-items:center;gap:13px}
.detail-icon{width:40px;height:40px;border-radius:11px;display:grid;place-items:center;background:var(--track);border:1px solid var(--border);color:var(--green-pale);font-size:19px}
.detail-title{font-size:20px;font-weight:800;color:var(--strong);margin:0}
.detail-sub{margin:4px 0 0;color:var(--muted);font-size:11.5px;font-weight:600}
.section{padding:22px 24px;border-bottom:1px solid var(--line)}
.section:last-child{border-bottom:0}
.section-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:16px}
.section-title{font-size:15px;font-weight:800;color:var(--strong);margin:0 0 4px}
.section-desc{color:var(--muted);font-size:11.5px;font-weight:600;margin:0}
.profile-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
.profile-grid.list{grid-template-columns:1fr}
.act{width:30px;height:30px;border-radius:7px;display:grid;place-items:center;border:1px solid transparent;background:transparent;color:var(--muted);cursor:pointer}
.act:hover{background:var(--card-raised);border-color:var(--border);color:var(--strong)}
.section-label{font-size:9px;font-weight:800;letter-spacing:.08em;color:var(--faint)}
.stat-value{font-size:12px;font-weight:750;color:var(--label)}
.chips{display:flex;flex-wrap:wrap;gap:7px}
.chip{height:30px;padding:0 12px;border-radius:8px;display:inline-flex;align-items:center;border:1px solid var(--border);background:var(--card-raised);color:var(--label);font-size:11px;font-weight:750;cursor:pointer}
.chip.selected{color:#0b0f0a;background:var(--green);border-color:var(--green-dark)}
.fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.field label{display:block;font-size:10px;font-weight:800;letter-spacing:.08em;color:var(--faint);margin-bottom:7px}
.field input{width:100%;height:36px;padding:0 11px;border-radius:8px;border:1px solid var(--border);background:var(--inset);color:var(--text);font:inherit;font-size:12px}
`;

const badges = (p) => `<span class="badge active">ACTIVE</span><span class="badge default">DEFAULT</span>`;
const actions = () => `<div class="card-actions"><button class="act" title="Duplicate">⧉</button><button class="act" title="Make default">★</button><button class="act" title="Rename">✎</button><button class="act" title="Delete">🗑</button></div>`;

// 24 distinct profile-card concepts
const candidates = [
  {
    name: 'Split header + stat strip', tag: 'Balanced structure, clear hierarchy',
    css: `[data-c="01"] .profile-card{padding:16px 17px 14px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="01"] .profile-card.is-active{border-color:color-mix(in srgb,var(--green) 55%,var(--border));background:color-mix(in srgb,var(--green) 7%,var(--inset))}
[data-c="01"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}
[data-c="01"] .card-glyph{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;background:var(--track);border:1px solid var(--border);font-weight:800}
[data-c="01"] .is-active .card-glyph{background:var(--green);color:#0b0f0a}
[data-c="01"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="01"] .card-badges{display:flex;gap:5px}
[data-c="01"] .card-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
[data-c="01"] .card-stats .section-label{display:block;margin-bottom:3px}
[data-c="01"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:11px}
[data-c="01"] .card-actions .act:first-child{margin-right:auto}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><div class="card-glyph">${p.glyph}</div><div class="card-name">${p.name}</div><div class="card-badges">${p.active ? badges(p) : '<span class="badge default">CUSTOM</span>'}</div></div><div class="card-stats"><div><span class="section-label">DPI</span><span class="stat-value">${p.dpi}</span></div><div><span class="section-label">POLLING</span><span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPPINGS</span><span class="stat-value">${p.maps}</span></div></div>${actions()}</div>`,
  },
  {
    name: 'Compact horizontal row', tag: 'Dense list, one line per profile',
    list: true,
    css: `[data-c="02"] .profile-card{display:flex;align-items:center;gap:14px;padding:12px 16px;border-radius:11px;background:var(--inset);border:1px solid var(--border)}
[data-c="02"] .profile-card.is-active{border-color:var(--green);background:color-mix(in srgb,var(--green) 8%,var(--inset))}
[data-c="02"] .card-glyph{width:34px;height:34px;border-radius:9px;display:grid;place-items:center;background:var(--track);font-weight:800}
[data-c="02"] .is-active .card-glyph{background:var(--green);color:#0b0f0a}
[data-c="02"] .card-name{font-size:14px;font-weight:800;min-width:130px}
[data-c="02"] .card-stats{display:flex;gap:24px;flex:1}
[data-c="02"] .card-stats > div{display:flex;align-items:baseline;gap:6px}
[data-c="02"] .card-badges{display:flex;gap:5px}
[data-c="02"] .card-actions{display:flex;gap:4px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-glyph">${p.glyph}</div><div class="card-name">${p.name}</div><div class="card-stats"><div><span class="section-label">DPI</span><span class="stat-value">${p.dpi}</span></div><div><span class="section-label">RATE</span><span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span><span class="stat-value">${p.maps}</span></div></div><div class="card-badges">${p.active ? badges(p) : '<span class="badge default">CUSTOM</span>'}</div>${actions()}</div>`,
  },
  {
    name: 'Green left accent bar', tag: 'Active state reads from the edge',
    css: `[data-c="03"] .profile-card{position:relative;padding:16px 18px;border-radius:12px;background:var(--inset);border:1px solid var(--border);border-left:4px solid var(--border)}
[data-c="03"] .profile-card.is-active{border-left-color:var(--green);background:#121612}
[data-c="03"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}
[data-c="03"] .card-name{font-size:15px;font-weight:800;flex:1}
[data-c="03"] .card-stats{display:flex;gap:18px;padding-top:10px;border-top:1px solid var(--line)}
[data-c="03"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}
[data-c="03"] .card-actions .act:first-child{margin-right:auto}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><div class="card-name">${p.name}</div><div class="card-badges">${p.active ? badges(p) : '<span class="badge default">CUSTOM</span>'}</div></div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">HZ</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div>`,
  },
  {
    name: 'Glass / gradient glow', tag: 'Soft ambient tint behind active card',
    css: `[data-c="04"] .profile-card{position:relative;overflow:hidden;padding:18px;border-radius:16px;background:linear-gradient(145deg,#1a1e1a,#111411);border:1px solid var(--border)}
[data-c="04"] .profile-card.is-active{background:radial-gradient(circle at 12% 0%,color-mix(in srgb,var(--green) 26%,transparent),transparent 60%),#121612;border-color:color-mix(in srgb,var(--green) 55%,var(--border));box-shadow:0 0 28px rgba(109,163,77,.12)}
[data-c="04"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:16px}
[data-c="04"] .card-glyph{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:rgba(255,255,255,.06);border:1px solid var(--ring);font-weight:800}
[data-c="04"] .card-name{font-size:15px;font-weight:800;flex:1}
[data-c="04"] .card-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
[data-c="04"] .stat-value{font-size:15px;color:var(--strong)}
[data-c="04"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:14px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><div class="card-glyph">${p.glyph}</div><div class="card-name">${p.name}</div><div class="card-badges">${p.active ? badges(p) : '<span class="badge default">CUSTOM</span>'}</div></div><div class="card-stats"><div><span class="section-label">DPI</span><div class="stat-value">${p.dpi}</div></div><div><span class="section-label">POLLING</span><div class="stat-value">${p.hz}</div></div><div><span class="section-label">MAPS</span><div class="stat-value">${p.maps}</div></div></div>${actions()}</div>`,
  },
  {
    name: 'Minimal monochrome', tag: 'No boxes, just hairlines',
    css: `[data-c="05"] .profile-card{padding:14px 4px;border:0;border-bottom:1px solid var(--line);background:transparent;border-radius:0}
[data-c="05"] .profile-card.is-active{border-bottom-color:var(--green)}
[data-c="05"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:10px}
[data-c="05"] .card-name{font-size:15px;font-weight:800;flex:1}
[data-c="05"] .card-stats{display:flex;gap:20px}
[data-c="05"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><div class="card-name">${p.name}</div><div class="card-badges">${p.active ? badges(p) : '<span class="badge default">CUSTOM</span>'}</div></div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">HZ</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div>`,
  },
  {
    name: 'Terminal / monospace', tag: 'Technical, developer-flavoured',
    css: `[data-c="06"] .profile-card{font-family:ui-monospace,Consolas,monospace;padding:14px 16px;border-radius:8px;background:#0b0e0c;border:1px solid #263027}
[data-c="06"] .profile-card.is-active{border-color:var(--green);box-shadow:inset 3px 0 0 var(--green)}
[data-c="06"] .card-top{display:flex;align-items:center;gap:8px;margin-bottom:10px;font-size:13px}
[data-c="06"] .card-prompt{color:var(--green)}
[data-c="06"] .card-name{font-weight:700;color:var(--strong);flex:1}
[data-c="06"] .card-stats{display:flex;gap:16px;font-size:11px;color:var(--muted)}
[data-c="06"] .stat-value{color:var(--green-pale)}
[data-c="06"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-prompt">&gt;</span><span class="card-name">${p.name}</span><div class="card-badges">${p.active ? '<span class="badge active">ACTIVE</span>' : ''}</div></div><div class="card-stats"><span>dpi=<span class="stat-value">${p.dpi}</span></span><span>hz=<span class="stat-value">${p.hz.replace(' Hz','')}</span></span><span>maps=<span class="stat-value">${p.maps}</span></span></div>${actions()}</div>`,
  },
  {
    name: 'DPI radial gauge', tag: 'Visual speed indicator',
    css: `[data-c="07"] .profile-card{display:flex;align-items:center;gap:16px;padding:16px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="07"] .profile-card.is-active{border-color:var(--green)}
[data-c="07"] .gauge{width:58px;height:58px;border-radius:50%;flex:0 0 auto;display:grid;place-items:center;background:conic-gradient(var(--green) 0deg 220deg,var(--track) 220deg 360deg);position:relative}
[data-c="07"] .gauge::after{content:'';position:absolute;inset:6px;border-radius:50%;background:var(--inset)}
[data-c="07"] .gauge span{position:relative;z-index:1;font-size:10px;font-weight:800}
[data-c="07"] .card-body{flex:1;min-width:0}
[data-c="07"] .card-top{display:flex;align-items:center;gap:8px}
[data-c="07"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="07"] .card-stats{display:flex;gap:14px;margin-top:6px}
[data-c="07"] .card-actions{display:flex;gap:4px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="gauge"><span>${p.dpi}</span></div><div class="card-body"><div class="card-top"><span class="card-name">${p.name}</span><div class="card-badges">${p.active ? '<span class="badge active">ACTIVE</span>' : ''}</div></div><div class="card-stats"><div><span class="section-label">RATE</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div></div>${actions()}</div>`,
  },
  {
    name: 'Mapping capacity bars', tag: 'Segmented mini visualization',
    css: `[data-c="08"] .profile-card{padding:16px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="08"] .profile-card.is-active{border-color:var(--green);background:#121612}
[data-c="08"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}
[data-c="08"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="08"] .meter{display:flex;gap:3px;margin:10px 0}
[data-c="08"] .meter i{flex:1;height:6px;border-radius:2px;background:var(--track)}
[data-c="08"] .meter i.on{background:var(--green)}
[data-c="08"] .card-stats{display:flex;justify-content:space-between;font-size:11px}
[data-c="08"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => { const n = Number(p.maps); return `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-name">${p.name}</span><div class="card-badges">${p.active ? badges(p) : '<span class="badge default">CUSTOM</span>'}</div></div><div class="section-label">BUTTON MAPPINGS</div><div class="meter">${Array.from({length:11},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</div><div class="card-stats"><span>${p.dpi} DPI</span><span>${p.hz}</span><span>${p.maps}/11</span></div>${actions()}</div>`; },
  },
  {
    name: 'Watermark initial', tag: 'Big translucent glyph in the corner',
    css: `[data-c="09"] .profile-card{position:relative;overflow:hidden;padding:18px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="09"] .profile-card.is-active{border-color:var(--green)}
[data-c="09"] .watermark{position:absolute;right:8px;top:-18px;font-size:96px;font-weight:900;color:rgba(255,255,255,.035);pointer-events:none}
[data-c="09"] .card-top{display:flex;align-items:center;gap:10px;position:relative}
[data-c="09"] .card-name{font-size:16px;font-weight:800;flex:1}
[data-c="09"] .card-stats{display:flex;gap:16px;margin:22px 0 14px;position:relative}
[data-c="09"] .card-actions{display:flex;justify-content:flex-end;gap:4px;position:relative}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="watermark">${p.glyph}</div><div class="card-top"><span class="card-name">${p.name}</span><div class="card-badges">${p.active ? badges(p) : '<span class="badge default">CUSTOM</span>'}</div></div><div class="card-stats"><div><span class="section-label">DPI</span><div class="stat-value">${p.dpi}</div></div><div><span class="section-label">RATE</span><div class="stat-value">${p.hz}</div></div><div><span class="section-label">MAPS</span><div class="stat-value">${p.maps}</div></div></div>${actions()}</div>`,
  },
  {
    name: 'Nori raised ledge', tag: 'Matte card with 3px green drop ledge',
    css: `[data-c="10"] .profile-card{padding:16px 18px;border-radius:14px;background:var(--card);border:1px solid var(--border);box-shadow:0 0 0 1px var(--ring),0 3px 0 rgba(0,0,0,.4)}
[data-c="10"] .profile-card.is-active{border-color:var(--green-dark);box-shadow:0 0 0 1px var(--ring),0 3px 0 var(--green-deep)}
[data-c="10"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}
[data-c="10"] .card-glyph{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;background:var(--track);font-weight:800}
[data-c="10"] .is-active .card-glyph{background:var(--green);color:#0b0f0a}
[data-c="10"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="10"] .card-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:10px 0;border-top:1px solid var(--line)}
[data-c="10"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><div class="card-glyph">${p.glyph}</div><span class="card-name">${p.name}</span>${p.active ? '<span class="badge active">ACTIVE</span>' : ''}</div><div class="card-stats"><div><span class="section-label">DPI</span><div class="stat-value">${p.dpi}</div></div><div><span class="section-label">POLLING</span><div class="stat-value">${p.hz}</div></div><div><span class="section-label">MAPS</span><div class="stat-value">${p.maps}</div></div></div>${actions()}</div>`,
  },
  {
    name: 'Tab-style vertical card', tag: 'Left icon rail inside each card',
    css: `[data-c="11"] .profile-card{display:flex;padding:0;border-radius:12px;overflow:hidden;background:var(--inset);border:1px solid var(--border)}
[data-c="11"] .profile-card.is-active{border-color:var(--green)}
[data-c="11"] .card-rail{width:46px;display:grid;place-items:center;background:var(--track);font-size:18px;font-weight:900;color:var(--muted)}
[data-c="11"] .is-active .card-rail{background:var(--green);color:#0b0f0a}
[data-c="11"] .card-main{flex:1;padding:14px 16px}
[data-c="11"] .card-top{display:flex;align-items:center;gap:8px;margin-bottom:10px}
[data-c="11"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="11"] .card-stats{display:flex;gap:16px}
[data-c="11"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-rail">${p.glyph}</div><div class="card-main"><div class="card-top"><span class="card-name">${p.name}</span>${p.active ? '<span class="badge active">ACTIVE</span>' : ''}</div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">RATE</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div></div>`,
  },
  {
    name: 'Badge-forward', tag: 'Status pills take centre stage',
    css: `[data-c="12"] .profile-card{padding:18px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="12"] .profile-card.is-active{border-color:var(--green);background:#121612}
[data-c="12"] .card-name{font-size:18px;font-weight:800;margin-bottom:10px}
[data-c="12"] .card-badges{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px}
[data-c="12"] .pill{border:1px solid var(--border);background:var(--track);padding:3px 9px;border-radius:999px;font-size:10px;font-weight:800}
[data-c="12"] .pill.on{background:var(--green);color:#0b0f0a;border-color:var(--green-dark)}
[data-c="12"] .card-stats{display:flex;gap:18px;padding-top:10px;border-top:1px solid var(--line)}
[data-c="12"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-name">${p.name}</div><div class="card-badges">${p.active ? '<span class="pill on">ACTIVE</span>' : '<span class="pill">INACTIVE</span>'}<span class="pill">${p.default ? 'DEFAULT' : 'CUSTOM'}</span><span class="pill">${p.dpi} DPI</span><span class="pill">${p.hz}</span></div><div class="card-stats"><span class="section-label">${p.maps} BUTTON MAPPINGS</span></div>${actions()}</div>`,
  },
  {
    name: 'Dashboard readout', tag: 'Big number hierarchy',
    css: `[data-c="13"] .profile-card{padding:16px 18px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="13"] .profile-card.is-active{border-color:var(--green)}
[data-c="13"] .card-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
[data-c="13"] .card-name{font-size:13px;font-weight:800;color:var(--muted)}
[data-c="13"] .big-dpi{font-size:34px;font-weight:900;letter-spacing:-.04em;color:var(--strong);line-height:1.1}
[data-c="13"] .big-dpi small{font-size:11px;font-weight:800;color:var(--green);letter-spacing:.06em;margin-left:5px}
[data-c="13"] .card-stats{display:flex;gap:18px;margin:12px 0}
[data-c="13"] .card-actions{display:flex;justify-content:flex-end;gap:4px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-name">${p.name}</span>${p.active ? '<span class="badge active">ACTIVE</span>' : '<span class="badge default">CUSTOM</span>'}</div><div class="big-dpi">${p.dpi}<small>DPI</small></div><div class="card-stats"><div><span class="section-label">POLLING</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPPINGS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div>`,
  },
  {
    name: 'Top colour banner', tag: 'Coloured header strip per profile',
    css: `[data-c="14"] .profile-card{padding:0;border-radius:14px;overflow:hidden;background:var(--inset);border:1px solid var(--border)}
[data-c="14"] .profile-card.is-active{border-color:var(--green)}
[data-c="14"] .banner{height:6px;background:var(--track)}
[data-c="14"] .is-active .banner{background:linear-gradient(90deg,var(--green),var(--green-pale))}
[data-c="14"] .card-inner{padding:15px 17px 13px}
[data-c="14"] .card-top{display:flex;align-items:center;gap:8px;margin-bottom:12px}
[data-c="14"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="14"] .card-stats{display:flex;gap:16px;padding-top:10px;border-top:1px solid var(--line)}
[data-c="14"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="banner"></div><div class="card-inner"><div class="card-top"><span class="card-name">${p.name}</span>${p.active ? badges(p) : '<span class="badge default">CUSTOM</span>'}</div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">RATE</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div></div>`,
  },
  {
    name: 'Neon gaming outline', tag: 'High-contrast green outline on active',
    css: `[data-c="15"] .profile-card{padding:17px;border-radius:10px;background:#0b0e0c;border:1px solid #242b25}
[data-c="15"] .profile-card.is-active{border:1.5px solid var(--green);box-shadow:0 0 18px rgba(109,163,77,.22),inset 0 0 22px rgba(109,163,77,.05)}
[data-c="15"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}
[data-c="15"] .card-name{font-size:15px;font-weight:900;letter-spacing:.03em;flex:1;text-transform:uppercase}
[data-c="15"] .card-stats{display:flex;gap:20px;font-family:ui-monospace,monospace;font-size:11px}
[data-c="15"] .stat-value{color:var(--green-pale)}
[data-c="15"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:14px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-name">${p.name}</span>${p.active ? '<span class="badge active">ACTIVE</span>' : ''}</div><div class="card-stats"><span>DPI <span class="stat-value">${p.dpi}</span></span><span>HZ <span class="stat-value">${p.hz.replace(' Hz','')}</span></span><span>MAP <span class="stat-value">${p.maps}</span></span></div>${actions()}</div>`,
  },
  {
    name: 'Flat hairline dividers', tag: 'Borderless, pure typography',
    css: `[data-c="16"] .profile-card{padding:18px 14px;border:0;border-bottom:1px solid var(--line);background:transparent;border-radius:0}
[data-c="16"] .profile-card.is-active{border-bottom:2px solid var(--green)}
[data-c="16"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}
[data-c="16"] .card-name{font-size:15px;font-weight:800;flex:1}
[data-c="16"] .card-stats{display:flex;gap:24px}
[data-c="16"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-name">${p.name}</span>${p.active ? badges(p) : '<span class="badge default">CUSTOM</span>'}</div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">RATE</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div>`,
  },
  {
    name: 'Stacked metric rows', tag: 'Label left / value right',
    css: `[data-c="17"] .profile-card{padding:16px 18px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="17"] .profile-card.is-active{border-color:var(--green)}
[data-c="17"] .card-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
[data-c="17"] .card-name{font-size:15px;font-weight:800}
[data-c="17"] .row{display:flex;justify-content:space-between;padding:6px 0;border-top:1px solid var(--line);font-size:11px}
[data-c="17"] .row span:last-child{font-weight:800;color:var(--label)}
[data-c="17"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-name">${p.name}</span>${p.active ? '<span class="badge active">ACTIVE</span>' : ''}</div><div class="row"><span>DPI</span><span>${p.dpi}</span></div><div class="row"><span>Report rate</span><span>${p.hz}</span></div><div class="row"><span>Button mappings</span><span>${p.maps}</span></div>${actions()}</div>`,
  },
  {
    name: 'Active toggle switch', tag: 'Explicit on/off control on the card',
    css: `[data-c="18"] .profile-card{padding:16px 18px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="18"] .profile-card.is-active{border-color:var(--green)}
[data-c="18"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}
[data-c="18"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="18"] .switch{width:38px;height:21px;border-radius:999px;background:var(--track);border:1px solid var(--border);position:relative}
[data-c="18"] .is-active .switch{background:var(--green);border-color:var(--green-dark)}
[data-c="18"] .switch::after{content:'';position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:#fff;transition:transform .15s}
[data-c="18"] .is-active .switch::after{transform:translateX(17px)}
[data-c="18"] .card-stats{display:flex;gap:16px;padding-top:10px;border-top:1px solid var(--line)}
[data-c="18"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-name">${p.name}</span><div class="switch"></div></div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">RATE</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div>`,
  },
  {
    name: 'Profile + app binding chips', tag: 'Shows where the profile applies',
    css: `[data-c="19"] .profile-card{padding:16px 18px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="19"] .profile-card.is-active{border-color:var(--green)}
[data-c="19"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:10px}
[data-c="19"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="19"] .bindings{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}
[data-c="19"] .bind{border:1px solid var(--border);background:var(--card-raised);border-radius:6px;padding:3px 8px;font-size:10px;color:var(--muted)}
[data-c="19"] .card-stats{display:flex;gap:16px;padding-top:10px;border-top:1px solid var(--line)}
[data-c="19"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-name">${p.name}</span>${p.active ? '<span class="badge active">ACTIVE</span>' : ''}</div><div class="bindings"><span class="bind">Desktop</span>${p.maps !== '0' ? '<span class="bind">Valorant</span>' : '<span class="bind">All apps</span>'}</div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">RATE</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div>`,
  },
  {
    name: 'Labelled action bar', tag: 'Text buttons instead of icon-only',
    css: `[data-c="20"] .profile-card{padding:16px 18px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="20"] .profile-card.is-active{border-color:var(--green);background:#121612}
[data-c="20"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}
[data-c="20"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="20"] .card-stats{display:flex;gap:16px;padding-bottom:12px}
[data-c="20"] .card-actions{display:flex;gap:6px;padding-top:12px;border-top:1px solid var(--line)}
[data-c="20"] .txt-btn{flex:1;height:28px;border:1px solid var(--border);border-radius:7px;background:var(--card-raised);color:var(--label);font:inherit;font-size:10px;font-weight:750;cursor:pointer}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-name">${p.name}</span>${p.active ? badges(p) : '<span class="badge default">CUSTOM</span>'}</div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">RATE</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div><div class="card-actions"><button class="txt-btn">Duplicate</button><button class="txt-btn">Rename</button><button class="txt-btn">Delete</button></div></div>`,
  },
  {
    name: 'Collapsible details', tag: 'Chevron to expand extra settings',
    css: `[data-c="21"] .profile-card{padding:15px 17px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="21"] .profile-card.is-active{border-color:var(--green)}
[data-c="21"] .card-top{display:flex;align-items:center;gap:10px}
[data-c="21"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="21"] .chev{color:var(--faint);font-size:14px}
[data-c="21"] .card-stats{display:flex;gap:16px;margin:12px 0}
[data-c="21"] .card-actions{display:flex;justify-content:flex-end;gap:4px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-name">${p.name}</span>${p.active ? '<span class="badge active">ACTIVE</span>' : ''}<span class="chev">▾</span></div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">RATE</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div>`,
  },
  {
    name: 'Corner ribbon + stripe', tag: 'Active ribbon in the top-right corner',
    css: `[data-c="22"] .profile-card{position:relative;overflow:hidden;padding:17px;border-radius:12px;background:var(--inset);border:1px solid var(--border)}
[data-c="22"] .profile-card.is-active{border-color:var(--green)}
[data-c="22"] .ribbon{position:absolute;right:-26px;top:12px;transform:rotate(45deg);background:var(--green);color:#0b0f0a;font-size:8px;font-weight:900;letter-spacing:.1em;padding:3px 30px}
[data-c="22"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}
[data-c="22"] .card-name{font-size:15px;font-weight:800;flex:1}
[data-c="22"] .card-stats{display:flex;gap:18px;padding-top:10px;border-top:1px solid var(--line)}
[data-c="22"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}">${p.active ? '<div class="ribbon">ACTIVE</div>' : ''}<div class="card-top"><span class="card-name">${p.name}</span>${p.default ? '<span class="badge default">DEFAULT</span>' : ''}</div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">RATE</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div>`,
  },
  {
    name: 'Progress capacity bar', tag: 'Horizontal progress for mappings',
    css: `[data-c="23"] .profile-card{padding:16px 18px;border-radius:14px;background:var(--inset);border:1px solid var(--border)}
[data-c="23"] .profile-card.is-active{border-color:var(--green)}
[data-c="23"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}
[data-c="23"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="23"] .progress{height:6px;border-radius:999px;background:var(--track);overflow:hidden;margin:8px 0 4px}
[data-c="23"] .progress i{display:block;height:100%;background:var(--green);border-radius:999px}
[data-c="23"] .card-stats{display:flex;justify-content:space-between;font-size:11px}
[data-c="23"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><span class="card-name">${p.name}</span>${p.active ? '<span class="badge active">ACTIVE</span>' : '<span class="badge default">CUSTOM</span>'}</div><div class="section-label">MAPPINGS · ${p.maps}/11</div><div class="progress"><i style="width:${Math.round(Number(p.maps)/11*100)}%"></i></div><div class="card-stats"><span>${p.dpi} DPI</span><span>${p.hz}</span></div>${actions()}</div>`,
  },
  {
    name: 'Layered offset shadow', tag: 'Stacked card depth, playful',
    css: `[data-c="24"] .profile-card{padding:16px 18px;border-radius:14px;background:var(--card);border:1px solid var(--border);box-shadow:4px 4px 0 var(--track)}
[data-c="24"] .profile-card.is-active{background:#141914;border-color:var(--green);box-shadow:4px 4px 0 var(--green-deep)}
[data-c="24"] .card-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}
[data-c="24"] .card-glyph{width:30px;height:30px;border-radius:8px;display:grid;place-items:center;background:var(--green);color:#0b0f0a;font-weight:900}
[data-c="24"] .card-name{font-size:14px;font-weight:800;flex:1}
[data-c="24"] .card-stats{display:flex;gap:16px;padding-top:10px;border-top:1px solid var(--line)}
[data-c="24"] .card-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:10px}`,
    card: (p) => `<div class="profile-card ${p.active ? 'is-active' : ''}"><div class="card-top"><div class="card-glyph">${p.glyph}</div><span class="card-name">${p.name}</span>${p.active ? '<span class="badge active">ACTIVE</span>' : ''}</div><div class="card-stats"><div><span class="section-label">DPI</span> <span class="stat-value">${p.dpi}</span></div><div><span class="section-label">RATE</span> <span class="stat-value">${p.hz}</span></div><div><span class="section-label">MAPS</span> <span class="stat-value">${p.maps}</span></div></div>${actions()}</div>`,
  },
];

function pageShell(c, withCss = true) {
  const id = String(c.id).padStart(2, '0');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Kestrel — Profiles candidate ${id}: ${c.name}</title>
<style>${shellCss}${withCss ? c.css : ''}</style></head>
<body data-c="${id}">
<header class="topnav">
  <div class="nav-left">
    <div class="brand"><img src="data:image/png;base64,${logoData}" alt=""/><span>KESTREL</span></div>
    <nav class="nav-tabs"><div class="nav-tab">Devices</div><div class="nav-tab active">Profiles</div><div class="nav-tab">Scripts</div></nav>
  </div>
  <div class="nav-right"><div class="profile-pill"><span class="pill-dot"></span>Desktop: Default<span class="auto-badge">AUTO</span>▾</div><button class="icon-btn">⚙</button><div class="win-controls"><span>−</span><span>□</span><span>×</span></div></div>
</header>
<main class="page">
  <h1 class="page-title">Profiles</h1>
  <p class="page-sub">Candidate ${id} · <strong>${c.name}</strong> — ${c.tag}</p>
  <div class="layout">
    <aside class="panel apps-panel">
      <div class="eyebrow">APPLICATIONS</div>
      <div class="search">⌕ <input placeholder="Search applications"/></div>
      <button class="app-row selected"><span class="app-icon">▣</span><span class="app-name">Desktop</span><span class="badge fallback">FALLBACK</span></button>
      <button class="app-row"><span class="app-icon">◆</span><span class="app-name">Valorant</span><span class="count">2</span></button>
      <button class="app-row"><span class="app-icon">◈</span><span class="app-name">Visual Studio Code</span><span class="count">1</span></button>
      <button class="btn full">＋ Add application</button>
    </aside>
    <section class="panel detail">
      <div class="detail-head"><div class="detail-title-row"><div class="detail-icon">▣</div><div><h2 class="detail-title">Desktop</h2><p class="detail-sub">Fallback for apps without their own profile.</p></div></div><span class="count">3 profiles</span></div>
      <div class="section">
        <div class="section-head"><div><h3 class="section-title">Profiles</h3><p class="section-desc">One is active for this app. The default is the protected base profile.</p></div><button class="btn">＋ Add profile</button></div>
        <div class="profile-grid${c.list ? ' list' : ''}">
          ${profiles.map((p) => c.card(p)).join('\n          ')}
          <button class="btn" style="min-height:120px;border-style:dashed;background:transparent">＋ Create profile</button>
        </div>
      </div>
      <div class="section">
        <div class="section-head"><div><h3 class="section-title">Buttons left native for this app</h3><p class="section-desc">Selected buttons pass straight through so games can bind the real mouse button.</p></div></div>
        <div class="chips"><button class="chip">LMB</button><button class="chip">RMB</button><button class="chip selected">MMB</button><button class="chip">B4</button><button class="chip">B5</button><button class="chip" disabled>SNP</button><button class="chip" disabled>DPI+</button><button class="chip" disabled>DPI−</button><button class="chip" disabled>PRF</button></div>
      </div>
      <div class="section">
        <div class="section-head"><div><h3 class="section-title">Application settings</h3><p class="section-desc">Desktop is the fallback and cannot be deleted.</p></div></div>
        <div class="fields"><div class="field"><label>DISPLAY NAME</label><input value="Desktop"/></div></div>
      </div>
    </section>
  </div>
</main>
</body></html>`;
}

// Write 24 standalone candidate pages
candidates.forEach((c, i) => {
  c.id = i + 1;
  fs.writeFileSync(path.join(outDir, `candidate-${String(c.id).padStart(2, '0')}.html`), pageShell(c));
});

// Write gallery index as candidate.html (currently open in the preview panel)
const galleryCss = `
body{overflow:auto}
.gallery-header{padding:26px 32px 14px}
.gallery-header h1{font-size:26px;font-weight:800;color:var(--strong);margin:0}
.gallery-header p{color:var(--muted);margin:6px 0 0;font-size:12.5px}
.gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:18px;padding:0 32px 40px}
.tile{border:1px solid var(--border);border-radius:14px;background:var(--card);overflow:hidden;display:flex;flex-direction:column}
.tile-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 15px;border-bottom:1px solid var(--line)}
.tile-title{font-size:13px;font-weight:800;color:var(--strong)}
.tile-tag{font-size:10.5px;color:var(--muted);font-weight:600;margin-top:2px}
.tile-num{font-size:10px;font-weight:900;color:var(--green-pale);background:color-mix(in srgb,var(--green) 15%,transparent);padding:3px 8px;border-radius:6px}
.tile-preview{padding:16px;background:var(--page);flex:1}
.tile-foot{padding:10px 15px;border-top:1px solid var(--line)}
.tile-foot{display:flex;align-items:center;justify-content:space-between;gap:10px}
.tile-foot a{color:var(--muted);font-size:10.5px;font-weight:700;text-decoration:none}
.tile-foot a:hover{text-decoration:underline}
.open-btn{height:28px;padding:0 10px;border:1px solid color-mix(in srgb,var(--green) 45%,var(--border));border-radius:7px;background:color-mix(in srgb,var(--green) 14%,transparent);color:var(--green-pale);font:inherit;font-size:11px;font-weight:800;cursor:pointer}
.open-btn:hover{background:var(--green);color:#0b0f0a}
.tile[data-c="02"] .card-stats{display:none}
.overlay{position:fixed;inset:0;z-index:9999;background:#050605;display:none;flex-direction:column}
.overlay.open{display:flex}
.overlay-bar{height:48px;flex:0 0 48px;display:flex;align-items:center;gap:12px;padding:0 18px;border-bottom:1px solid var(--border);background:var(--card)}
.overlay-bar strong{font-size:13px;color:var(--strong);flex:1}
.overlay-bar button{height:30px;padding:0 12px;border:1px solid var(--border);border-radius:7px;background:var(--card-raised);color:var(--label);font:inherit;font-size:11px;font-weight:800;cursor:pointer}
.overlay-bar button:hover{border-color:var(--green);color:var(--green-pale)}
#preview-frame{flex:1;border:0;width:100%;background:var(--page)}
`;
const gallery = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Kestrel — 24 Profiles candidates</title>
<style>${shellCss}${galleryCss}\n${candidates.map((c) => c.css).join('\n')}</style></head>
<body>
<header class="topnav"><div class="nav-left"><div class="brand"><img src="data:image/png;base64,${logoData}" alt=""/><span>KESTREL</span></div><nav class="nav-tabs"><div class="nav-tab">Devices</div><div class="nav-tab active">Profiles</div><div class="nav-tab">Scripts</div></nav></div><div class="nav-right"><div class="profile-pill"><span class="pill-dot"></span>Desktop: Default<span class="auto-badge">AUTO</span>▾</div><button class="icon-btn">⚙</button><div class="win-controls"><span>−</span><span>□</span><span>×</span></div></div></header>
<div class="gallery-header"><h1>Profiles page — 24 card candidates</h1><p>Pick a direction, then I'll port it into React. Each tile links to a full-page preview.</p></div>
<div class="gallery">
${candidates.map((c) => {
  const id = String(c.id).padStart(2, '0');
  return `<div class="tile" data-c="${id}">
  <div class="tile-head"><div><div class="tile-title">${c.name}</div><div class="tile-tag">${c.tag}</div></div><span class="tile-num">#${id}</span></div>
  <div class="tile-preview">${c.card(profiles[0])}</div>
  <div class="tile-foot"><button class="open-btn" data-open="${id}">Open full page →</button><a href="candidates/candidate-${id}.html" target="_blank">standalone file</a></div>
</div>`;
}).join('\n')}
</div>
<div class="overlay" id="overlay"><div class="overlay-bar"><strong id="overlay-title"></strong><button id="download">Download HTML</button><button id="close">Close ×</button></div><iframe id="preview-frame" title="Candidate full page"></iframe></div>
<script>
const PAGES = ${JSON.stringify(Object.fromEntries(candidates.map((c) => [String(c.id).padStart(2, '0'), pageShell(c)]))).replace(/</g, '\\u003c')};
const NAMES = ${JSON.stringify(Object.fromEntries(candidates.map((c) => [String(c.id).padStart(2, '0'), `${String(c.id).padStart(2, '0')} · ${c.name}`])))};
const overlay = document.getElementById('overlay');
const frame = document.getElementById('preview-frame');
const title = document.getElementById('overlay-title');
let current = '';
document.querySelectorAll('.open-btn').forEach((btn) => btn.addEventListener('click', () => {
  current = btn.getAttribute('data-open');
  title.textContent = NAMES[current];
  frame.srcdoc = PAGES[current];
  overlay.classList.add('open');
}));
document.getElementById('close').addEventListener('click', () => overlay.classList.remove('open'));
document.getElementById('download').addEventListener('click', () => {
  const blob = new Blob([PAGES[current]], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'candidate-' + current + '.html';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') overlay.classList.remove('open'); });
</script>
</body></html>`;
fs.writeFileSync(path.join(root, 'candidate.html'), gallery);
console.log(`Generated ${candidates.length} candidates + gallery index`);
