import supportPage from "./support.html?raw";
import supportKoPage from "./support-ko.html?raw";
import privacyPage from "./privacy.html?raw";
import termsPage from "./terms.html?raw";
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from "@capacitor/core";
import TimeCalculator from "./src/time-calculator.jsx";
import React, { useState, useEffect, useReducer, useRef } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { App as NativeApp } from "@capacitor/app";
import { Keyboard } from "@capacitor/keyboard";
import { closeTopLayer } from "./src/back-button.js";
import {
  ArrowDown, ArrowsDownUp, BookOpenText, Calculator, CaretDown, CaretLeft, CaretRight,
  CalendarCheck, Clock, Drop,
  EnvelopeSimple, FileText, LockSimple, Question,
  X,
  Check, GearSix, Info, MagnifyingGlass, Globe, Warning, ArrowLeft, Trash,
} from "@phosphor-icons/react";
import {
  localStore,
  readOnboardingStateSync,
  serviceConfig,
} from "./src/app-services.js";
import {
  calcReducer, initCalc, equalsTokens, formatTokens,
  timeCalcReducer, timeCalcInitial, formatDuration,
  standaloneConversionSheetFor,
  calcDuePair,
  parseDayCount,
  NEF_MOI_DEFAULT_DAYS,
  computeTokens,
  fmt29MAR,
  fmtLengthStr,
  fmtNum,
  fmtResultStr,
  fuelDensityFields,
  FUEL_TYPES,
  FUEL_DENSITY_FACTOR,
  fuelInRange,
  getOffsetMs,
  getPartsInZone,
  resolveLocalZone,
  pad,
  MEL_CATEGORY_DAYS,
} from "./lib/core.js";
import { TZ_LIST, matchesTzSearch, findTz, liveTz, fmtTimeZone, deviceZoneOrUtc } from "./src/timezones.js";
import { REVIEW_KEY, recordUse, shouldAsk } from "./src/review-prompt.js";
import { readKept, useKept } from "./src/kept-state.js";

import {
  parseOnboardingState,
  recordOnboardingDismissal,
  shouldTriggerFirstLaunchOnboarding,
  validCalcHistory,
  calculatorSettings,
  DEFAULT_CALCULATOR_SETTINGS,
} from "./src/saved-state.js";

const TZ_STORAGE_KEY = "maintTimerSelectedTz";
const TZ_MODE_STORAGE_KEY = "maintTimerTzMode";
const CALC_HISTORY_STORAGE_KEY = "maintToolCalcHistory";
const HISTORY_TTL_MS = 12*3600*1000; // entries older than this are deleted, not just hidden
const freshHistory = list => list.filter(h => Date.now()-h.ts < HISTORY_TTL_MS);
// Concept H (2026-12-03): warm light page, white rounded cards, one orange accent.
const PAGE_BG = "var(--page-bg)";
const ACCENT = "var(--accent-ink)";
const SEMANTIC_RED = "var(--danger)";
const APP_BLUE_BG = "var(--neutral-fill)";
// Every near-black/near-gray text shade in the app collapses to these three warm neutral tokens,
// so the entire interface shares one consistent ink hierarchy.
const TEXT_BLACK = "var(--text-black)";
const TEXT_MUTED = "var(--text-muted)";
const TEXT_SUBTLE = "var(--text-subtle)";
// Colours live in index.html :root (light) and its prefers-color-scheme: dark block.
const SURFACE = "var(--surface)";
const ON_FILL = "var(--on-fill)";
const ON_ACCENT = "var(--on-accent)";

function readStorage(key, fallback = null) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

// A string setting kept in localStorage: `parse` maps the saved value (or null) to a valid one.
function useStoredState(key, parse) {
  const [value, setValue] = useState(() => parse(readStorage(key)));
  return [value, next => { setValue(next); writeStorage(key, next); }];
}

function calendarToday(zone) {
  const { year, month, day } = getPartsInZone(new Date(), zone);
  return `${year}-${pad(month)}-${pad(day)}T00:00`;
}

function dayCountLabel(value, calendar = false) {
  return `${Number(value).toLocaleString("en-US")}${calendar ? " calendar" : ""} ${Number(value) === 1 ? "day" : "days"}`;
}

function getSavedTz() {
  const saved = readStorage(TZ_STORAGE_KEY);
  try { return findTz(saved).zone; } catch { return TZ_LIST[0].zone; }
}
function getSavedTzSelection() {
  return readStorage(TZ_MODE_STORAGE_KEY) === "manual" ? getSavedTz() : "auto";
}
function blurActiveInput() {
  const el = document.activeElement;
  if (el && typeof el.blur === "function" && ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) {
    el.blur();
  }
}

function dismissKeyboard() {
  blurActiveInput();
  Keyboard.hide().catch(() => {});
}

const UTC_OFFSET_CACHE = new Map();
function fmtUtcOffset(date, timeZone) {
  const minuteKey = Math.floor(date.getTime() / 60000);
  const cached = UTC_OFFSET_CACHE.get(timeZone);
  if (cached?.minuteKey === minuteKey) return cached.value;
  const mins = Math.round(getOffsetMs(date, timeZone) / 60000);
  const sign = mins >= 0 ? "+" : "-";
  const abs = Math.abs(mins);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const value = `UTC${sign}${h}${m ? `:${pad(m)}` : ""}`;
  UTC_OFFSET_CACHE.set(timeZone, {minuteKey, value});
  return value;
}
// The app font has no tabular figures: put each digit in its own fixed-width cell so numbers line up.
const fixedCells = (text, style, key = "") => [...text].map((ch, i) => <span key={`${key}${i}`} style={style}>{ch}</span>);
const CLOCK_DIGIT = { display:"inline-flex", justifyContent:"center", width:7 };
function TimeText({ value, active, color }) {
  const [hh="--", mm="--", ss="--"] = String(value || "--:--:--").split(":");
  const c = active ? color : TEXT_SUBTLE;
  const digits = (pair, key) => fixedCells(pair, CLOCK_DIGIT, key);
  const colon = { display:"inline-flex", justifyContent:"center", width:5 };
  return (
    <span style={{ display:"inline-flex", alignItems:"center", width:52, marginLeft:4, color:c, fontSize:14, fontWeight:600, lineHeight:"18px", fontVariantNumeric:"tabular-nums" }}>
      {digits(hh,"h")}<span style={colon}>:</span>{digits(mm,"m")}<span style={colon}>:</span>{digits(ss,"s")}
    </span>
  );
}

function resolveBasisZone(basis, tzOffset) {
  return basis === "UTC" ? "UTC" : tzOffset.zone;
}

function formatStartDate(customDate, zone) {
  return customDate ? fmt29MAR(new Date(customDate.slice(0, 10) + "T00:00:00Z")) : fmt29MAR(new Date(), zone);
}

function SegmentedPill({ label, value, options, onChange, className = "calc-mode-pill", dataTour }) {
  return (
    <div className={className} role="group" aria-label={label} data-tour={dataTour}>
      {options.map(option => (
        <button key={option.value} type="button" aria-pressed={value === option.value}
          aria-haspopup={option.hasPopup} aria-expanded={option.expanded}
          onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  );
}

function deadlineText(pair, zone, localZone) {
  return zone === "UTC" ? fmt29MAR(pair.utc) : fmt29MAR(pair.local, localZone);
}

function SectionConnector({ Icon = ArrowDown }) {
  return <div aria-hidden="true" className="section-connector" style={{ display:"flex", justifyContent:"center", color:TEXT_BLACK }}>
    <Icon size={26} weight="bold" />
  </div>;
}

// Each digit and the month get fixed-width cells so dates line up row to row.
const DATE_DIGIT = { display:"inline-block", width:"0.59em", textAlign:"center" };
// League Spartan letter widths (em, weight 500) for the month abbreviations.
const MONTH_GLYPH = { A:.63,B:.54,C:.64,D:.58,E:.53,F:.46,G:.72,J:.4,L:.47,M:.76,N:.69,O:.73,P:.53,R:.57,S:.54,T:.5,U:.63,V:.64,Y:.57 };
const MONTH_CELL = 1.9; // em; the widest month (NOV) after the tightest tracking
// Months keep their natural kerning and nudge their tracking (±.08em) toward one width, so letters stay evenly
// spaced and the hyphens hug the month; what is left over is split equally outside the hyphens, keeping the
// day and year columns aligned on every row.
function monthTrack(mon) {
  const natural = [...mon].reduce((w, c) => w + (MONTH_GLYPH[c] || .6), 0);
  return `${Math.max(-.08, Math.min(.08, (1.8 - natural) / 2)).toFixed(3)}em`;
}
function Deadline({text, muted=false}) {
  const m = /^(\d\d)-([A-Z]{3})-(\d{4})$/.exec(text);
  const digits = s => fixedCells(s, DATE_DIGIT);
  return (
    <span className="deadline" style={muted ? { color:TEXT_SUBTLE } : undefined} aria-label={m ? text : undefined}>
      {m ? <span aria-hidden="true" className="date-cells"><span>{digits(m[1])}</span><span style={{ minWidth:`${MONTH_CELL + .76}em`, whiteSpace:"nowrap", fontKerning:"normal" }}>-<span style={{ letterSpacing:monthTrack(m[2]), marginRight:`calc(-1 * ${monthTrack(m[2])})` }}>{m[2]}</span>-</span><span>{digits(m[3])}</span></span> : text}
    </span>
  );
}

function clockBadgeStyle(active, { activeBg, activeBorder, activeColor }) {
  return {
    width:55, minWidth:55, height:22, flexShrink:0, boxSizing:"border-box",
    display:"flex", alignItems:"center", justifyContent:"center",
    background:active ? activeBg : "transparent",
    border:`1px solid ${active ? activeBorder : "var(--border-gray)"}`,
    borderRadius:999, padding:"0 7px", fontSize:13, fontWeight:500,
    color:active ? activeColor : TEXT_SUBTLE, cursor:"pointer", lineHeight:1, whiteSpace:"nowrap",
  };
}

function Header({ tzActive, setTzActive, selectedTz, tzSelection, setTzSelection, onTitleClick, onMenuClick, menuOpen }) {
  const [,tick]=useState(0);
  const [showTzPicker, setShowTzPicker] = useState(false);
  const tzTriggerRef = useRef(null);
  // Tick as each second begins: a plain 1000 ms interval keeps its starting offset and shows the time up to a second late.
  useEffect(()=>{
    let timer;
    const run=()=>{ tick(n=>n+1); timer=setTimeout(run, 1000-Date.now()%1000); };
    run();
    return ()=>clearTimeout(timer);
  },[]);
  const now=new Date();
  const fmtU=(d)=>`${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  const tz = liveTz(findTz(selectedTz), now);
  const toggleClock = key => setTzActive(prev => { const next = { ...prev, [key]: !prev[key] }; return (!next.UTC && !next.KST) ? prev : next; });

  return (
    <div style={{ width:"100%", maxWidth:"var(--shell-max)", margin:"0 auto", background:PAGE_BG, padding:"6px 14px 2px", display:"flex", justifyContent:"space-between", alignItems:"center", position:"sticky", top:0, zIndex:100 }}>
      <div style={{ display:"flex", alignItems:"center", gap:4, minWidth:0 }}>
        <button data-tour="menu-btn" onClick={onMenuClick} id="open-navigation-menu" aria-haspopup="dialog" aria-controls={menuOpen ? "navigation-menu" : undefined} aria-label="Open menu" aria-expanded={menuOpen}
          style={{ width:44, height:44, marginLeft:-5, display:"flex", alignItems:"center", justifyContent:"center", background:"transparent", border:"none", color:TEXT_BLACK, cursor:"pointer", padding:0, flexShrink:0, WebkitTapHighlightColor:"transparent" }}>
          <svg width="22" height="18.7" viewBox="0 0 20 17" fill="currentColor" aria-hidden="true">
            <rect x="0" y="0" width="20" height="3" rx="1.5" />
            <rect x="0" y="7" width="20" height="3" rx="1.5" />
            <rect x="0" y="14" width="20" height="3" rx="1.5" />
          </svg>
        </button>
        <button onClick={onTitleClick}
          aria-label="Aircraft Timer"
          style={{ background:"transparent", border:"none", padding:0, minHeight:44, display:"flex", alignItems:"center", cursor:"pointer" }}>
          <span className="brand-wordmark" aria-hidden="true" style={{ height:34 }} />
        </button>
      </div>

      <div data-tour="header-clocks" style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:4, position:"relative", flexShrink:0 }}>
        {/* UTC row */}
        <div style={{ display:"flex", alignItems:"center" }}>
          <div style={{ width:55, display:"flex", justifyContent:"flex-end" }}>
            <button className="clock-control" aria-label="Show UTC clock" aria-pressed={tzActive.UTC} aria-disabled={tzActive.UTC && !tzActive.KST} onClick={()=>toggleClock("UTC")}
              style={clockBadgeStyle(tzActive.UTC, { activeBg:"var(--accent-action)", activeBorder:"var(--accent-action)", activeColor:ON_ACCENT })}>
              <span style={{marginRight:2,fontSize:13,lineHeight:1}}>🇬🇧</span><span style={{lineHeight:1}}>UTC</span>
            </button>
          </div>
          <TimeText value={tzActive.UTC?fmtU(now):"--:--:--"} active={tzActive.UTC} color={TEXT_BLACK} />
        </div>

        {/* Local TZ row */}
        <div style={{ display:"flex", alignItems:"center" }}>
          <div style={{ display:"flex", alignItems:"center", gap:4 }}>
            <button className="clock-control clock-picker" ref={tzTriggerRef} aria-label="Choose local time zone" aria-expanded={showTzPicker} title={tzSelection === "auto" ? `Automatic · ${tz.zone}` : tz.zone} aria-haspopup="dialog" onClick={()=>setShowTzPicker(true)}
              style={{ width:22, height:22, flexShrink:0, boxSizing:"border-box", background:"transparent", border:"none", padding:0, cursor:"pointer", color:TEXT_BLACK, display:"flex", alignItems:"center", justifyContent:"center" }}>
              <CaretDown size={14} weight="bold" />
            </button>
            <button className="clock-control" aria-label={`Show local clock (${tz.label})`} aria-pressed={tzActive.KST} aria-disabled={tzActive.KST && !tzActive.UTC} onClick={()=>toggleClock("KST")}
              style={clockBadgeStyle(tzActive.KST, { activeBg:"var(--ink-fill)", activeBorder:"var(--ink-fill)", activeColor:ON_FILL })}>
              {/* A zone outside the list has no short name (GMT+5:30): the badge only has room for "+5:30". */}
              {!/^GMT[+-]/.test(tz.label) && <span style={{ marginRight:2, fontSize:13, lineHeight:1, display:"flex", alignItems:"center", justifyContent:"center" }}>{tz.flag}</span>}<span style={{ lineHeight:1 }}>{tz.label.replace(/^GMT(?=[+-])/, "")}</span>
            </button>
          </div>
          <TimeText value={tzActive.KST?fmtTimeZone(now, tz.zone):"--:--:--"} active={tzActive.KST} color={TEXT_BLACK} />
        </div>

        {showTzPicker && <TzSheet tzSelection={tzSelection} onClose={()=>setShowTzPicker(false)}
          onChoose={zone=>{ setTzSelection(zone); setShowTzPicker(false); }} />}
      </div>
    </div>
  );
}

function TzSheet({ tzSelection, onChoose, onClose }) {
  const [tzSearch, setTzSearch] = useState("");
  const now = new Date();
  const q = tzSearch.trim().toLowerCase();
  const visibleTzList = q ? TZ_LIST.filter(t => matchesTzSearch(t, q)) : TZ_LIST;
  const check = on => on && <Check size={16} weight="bold" aria-hidden="true" />;
  const keyboardHeight = useKeyboardHeight(); // keep the last rows reachable above the keyboard
  return (
    <BottomSheet title="TIME ZONE" className="tz-sheet" onClose={onClose}>
      <label className="tz-search">
        <MagnifyingGlass size={18} weight="bold" aria-hidden="true" />
        <input type="search" aria-label="Search city, country or airport" value={tzSearch}
          onChange={e=>setTzSearch(e.target.value)} placeholder="City, country or airport" />
      </label>
      <div className="tz-list" role="radiogroup" aria-label="Local time zone" style={keyboardHeight ? { paddingBottom:keyboardHeight } : undefined}>
        {!q && <button type="button" role="radio" aria-checked={tzSelection==="auto"} onClick={()=>onChoose("auto")}>
          <span className="tz-flag"><Globe size={20} aria-hidden="true" /></span>
          <span className="tz-code">AUTO{check(tzSelection==="auto")}</span>
          <span className="tz-name" />
          <span className="tz-offset">Device time zone</span>
        </button>}
        {visibleTzList.length === 0 && <p className="tz-empty" role="status">No matching time zones</p>}
        {visibleTzList.map(t=>(
          <button type="button" key={t.zone} role="radio" aria-checked={tzSelection===t.zone} onClick={()=>onChoose(t.zone)}>
            <span className="tz-flag" aria-hidden="true">{t.flag}</span>
            <span className="tz-code">{liveTz(t, now).label}{check(tzSelection===t.zone)}</span>
            <span className="tz-name">{t.name}</span>
            <span className="tz-offset">{fmtUtcOffset(now, t.zone)}</span>
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}

// Category A has no fixed interval: the mechanic sets it per defect.
const MEL_CATS = { A:null, ...MEL_CATEGORY_DAYS };



// ─── Custom Date Picker ───────────────────────────────────────────────────────
const CALENDAR_WHEEL_ROW = 36; // must match .calendar-wheel [role="option"] height in index.html

function CalendarWheel({label, options, index, onSelect}) {
  const scrollRef = useRef(null);
  React.useLayoutEffect(()=>{
    scrollRef.current.scrollTop = index * CALENDAR_WHEEL_ROW;
  }, []);
  const select = next => {
    const target = Math.max(0, Math.min(options.length - 1, next));
    scrollRef.current.scrollTop = target * CALENDAR_WHEEL_ROW;
    onSelect(target);
  };
  return <div className="calendar-wheel-column">
    <div ref={scrollRef} className="calendar-wheel" role="listbox" tabIndex={0} aria-label={label}
      aria-activedescendant={`calendar-${label}-${index}`}
      onScroll={event=>{
        const next = Math.max(0, Math.min(options.length - 1, Math.round(event.currentTarget.scrollTop / CALENDAR_WHEEL_ROW)));
        if (next !== index) onSelect(next);
      }}
      onKeyDown={event=>{
        const next = {ArrowUp:index-1, ArrowDown:index+1, Home:0, End:options.length-1}[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(next);
      }}>
      {options.map((option,i)=><div key={option} id={`calendar-${label}-${i}`} role="option"
        aria-selected={i===index} onClick={()=>select(i)}>{option}</div>)}
    </div>
  </div>;
}

function CustomDatePicker({ value, todayValue, onChange, onCancel, onApply }) {
  const parse = (v) => {
    if (!v) { const n=new Date(); return {y:n.getFullYear(),mo:n.getMonth(),d:n.getDate()}; }
    const [datePart] = v.split("T");
    const [y,mo,d] = datePart.split("-").map(Number);
    return {y, mo:mo-1, d};
  };
  const fmt = ({y,mo,d}) => `${y}-${pad(mo+1)}-${pad(d)}T00:00`;
  const selected = parse(value);
  const [view, setView] = useState({ y:selected.y, mo:selected.mo });
  const [showMonthYear, setShowMonthYear] = useState(false);
  const monthTrigger = useRef(null);
  const returnToCalendar = () => {
    setShowMonthYear(false);
    requestAnimationFrame(()=>monthTrigger.current?.focus({preventScroll:true}));
  };
  const allYears = Array.from({length: 2100 - 2000 + 1}, (_,i) => 2000 + i);
  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const weekDays = ["SUN","MON","TUE","WED","THU","FRI","SAT"];
  const today = parse(todayValue);
  const monthStart = new Date(Date.UTC(view.y, view.mo, 1));
  const startColumn = monthStart.getUTCDay();
  const daysInMonth = new Date(Date.UTC(view.y, view.mo + 1, 0)).getUTCDate();
  const isSameDate = (a,b) => a.y===b.y && a.mo===b.mo && a.d===b.d;
  const minReached = view.y===2000 && view.mo===0;
  const maxReached = view.y===2100 && view.mo===11;

  useEffect(() => {
    const next = parse(value);
    setView({ y:next.y, mo:next.mo });
  }, [value]);

  const swipeRef = useRef(null);
  const moveMonth = (amount) => {
    setShowMonthYear(false);
    const next = new Date(view.y, view.mo + amount, 1);
    const y = Math.min(2100, Math.max(2000, next.getFullYear()));
    const mo = y===2000 && next.getFullYear()<2000 ? 0 : y===2100 && next.getFullYear()>2100 ? 11 : next.getMonth();
    setView({ y, mo });
  };

  const chooseDate = (next) => {
    setShowMonthYear(false);
    setView({ y:next.y, mo:next.mo });
    onChange(fmt(next));
  };

  return <section aria-label="Calendar date picker">
    <div className="calendar-toolbar">
      <button type="button" ref={monthTrigger} className="calendar-month"
        aria-label={`Choose month and year, ${months[view.mo]} ${view.y}`}
        aria-expanded={showMonthYear}
        aria-controls={showMonthYear ? "calendar-month-year" : undefined}
        onClick={()=>setShowMonthYear(open=>!open)}>
        {months[view.mo]} {view.y}
        {showMonthYear ? <CaretDown size={16} weight="bold" /> : <CaretRight size={16} weight="bold" />}
      </button>
      {!showMonthYear && <div className="calendar-arrows">
        <button type="button" aria-label="Previous month" disabled={minReached} onClick={()=>moveMonth(-1)}><CaretLeft size={22} weight="bold" /></button>
        <button type="button" aria-label="Next month" disabled={maxReached} onClick={()=>moveMonth(1)}><CaretRight size={22} weight="bold" /></button>
      </div>}
    </div>
    {showMonthYear ? <div id="calendar-month-year" className="calendar-jump">
      <CalendarWheel label="Year" options={allYears} index={view.y - 2000} onSelect={index=>setView(prev=>({...prev,y:allYears[index]}))} />
      <CalendarWheel label="Month" options={months} index={view.mo} onSelect={mo=>setView(prev=>({...prev,mo}))} />
    </div> : <div className="calendar-grid"
      onTouchStart={event=>{ const t=event.touches[0]; swipeRef.current={ x:t.clientX, y:t.clientY }; }}
      onTouchEnd={event=>{
        const start=swipeRef.current; swipeRef.current=null; if (!start) return;
        const t=event.changedTouches[0], dx=t.clientX-start.x, dy=t.clientY-start.y;
        if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.5) moveMonth(dx<0?1:-1);
      }}>
      {weekDays.map(day=><span className="calendar-weekday" key={day} data-weekend={day==="SUN"?"sunday":day==="SAT"?"saturday":undefined}>{day}</span>)}
      {Array.from({length:daysInMonth}, (_,i)=>{
        const day = {y:view.y, mo:view.mo, d:i+1};
        const column = (startColumn + i) % 7;
        const weekday = column === 0 ? "sunday" : column === 6 ? "saturday" : undefined;
        return <button key={day.d} className="calendar-day" data-weekend={weekday} type="button"
          style={{gridColumn:column+1}}
          aria-label={`Select ${months[day.mo]} ${day.d}, ${day.y}`}
          aria-pressed={isSameDate(day, selected)} aria-current={isSameDate(day, today) ? "date" : undefined}
          onClick={()=>chooseDate(day)}><span>{day.d}</span></button>;
      })}
    </div>}
    <SheetActions className="calendar-actions" onCancel={onCancel}>
      <button type="button" className="primary" disabled={!showMonthYear && (view.y!==selected.y || view.mo!==selected.mo)} onClick={showMonthYear ? returnToCalendar : onApply}>
        {showMonthYear ? "SHOW MONTH" : "SET DATE"}
      </button>
    </SheetActions>
  </section>;
}

// Closing a sheet hands focus back to its opener; on touch that lit a focus ring on the
// pill (e.g. OTHER after "Use today"), so the ring only comes back for keyboard users.
let keyboardNav = false;
if (typeof document !== "undefined") {
  document.addEventListener("keydown", () => { keyboardNav = true; }, true);
  document.addEventListener("pointerdown", () => { keyboardNav = false; }, true);
}
function useSwipeDismiss({ axis, onDismiss, canStart, stopPropagation = false, resetKey }) {
  const dragRef = useRef(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const isDown = axis === "down";
  const sign = axis === "left" ? -1 : 1;

  useEffect(() => {
    dragRef.current = null;
    setOffset(0);
    setDragging(false);
  }, [resetKey]);

  const handlers = {
    onTouchStart: event => {
      if (stopPropagation) event.stopPropagation();
      if (event.touches.length !== 1) return handlers.onTouchCancel(event);
      if (canStart && !canStart(event)) return;
      dragRef.current = { x: event.touches[0].clientX, y: event.touches[0].clientY, t: Date.now(), locked: false };
    },
    onTouchMove: event => {
      if (stopPropagation) event.stopPropagation();
      const start = dragRef.current;
      if (event.touches.length !== 1) return handlers.onTouchCancel(event);
      if (!start) return;
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      const primary = (isDown ? dy : dx) * sign;
      const cross = Math.abs(isDown ? dx : dy);
      if (!start.locked) {
        if (cross > 12 && cross > Math.abs(primary)) { dragRef.current = null; return; }
        if (primary < 0) { dragRef.current = null; return; }
        if (primary > (isDown ? 8 : 6)) { start.locked = true; setDragging(true); }
      }
      if (start.locked) setOffset(Math.max(0, primary) * sign);
    },
    onTouchEnd: event => {
      if (stopPropagation) event.stopPropagation();
      const start = dragRef.current;
      dragRef.current = null;
      if (!start?.locked) return;
      const touch = event.changedTouches?.[0];
      const primary = ((isDown ? (touch?.clientY ?? start.y) - start.y : (touch?.clientX ?? start.x) - start.x)) * sign;
      const dt = Math.max(1, Date.now() - start.t);
      setDragging(false);
      if (primary > 70 || (primary > 30 && dt < 220)) {
        setOffset(0);
        onDismiss();
      } else {
        setOffset(0);
      }
    },
    onTouchCancel: event => {
      if (stopPropagation) event.stopPropagation();
      dragRef.current = null;
      setDragging(false);
      setOffset(0);
    },
  };
  return { offset, dragging, handlers };
}

function trapTabFocus(event, container, selector) {
  if (event.key !== "Tab" || !container) return;
  const items = [...container.querySelectorAll(selector)].filter(el => !el.closest("[inert]") && el.getClientRects().length);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!container.contains(active) || (event.shiftKey ? active === first : active === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}

function BottomSheet({ title, headerAction, className, onClose, onKeyDown, children }) {
  const ref = useRef(null);
  const { offset: dragY, dragging, handlers: swipeHandlers } = useSwipeDismiss({
    axis: "down",
    onDismiss: onClose,
    stopPropagation: true,
    canStart: event => !event.target?.closest?.(".calendar-wheel") && !(event.target?.closest?.(".tz-list")?.scrollTop > 0) && !(ref.current && ref.current.scrollTop > 0),
  });
  useNativeDim(true, 0.4, 25);
  const native = HAS_DIALOG;
  React.useLayoutEffect(() => {
    const dialog = ref.current;
    if (native) {
      dialog.showModal();
      dialog.focus({ preventScroll: true });
      return () => { dialog.close(); if (!keyboardNav) document.activeElement?.blur?.(); };
    }
    const opener = document.activeElement;
    dialog.focus({ preventScroll: true });
    const root = document.getElementById("root");
    root.setAttribute("aria-hidden","true");
    return () => {
      root.removeAttribute("aria-hidden");
      if (keyboardNav) opener?.focus({preventScroll:true});
    };
  }, [native]);
  const Sheet = native ? "dialog" : "section";
  return createPortal(<>
    {!native && <div className="sheet-backdrop" aria-hidden="true" onClick={onClose} />}
    <Sheet ref={ref} tabIndex={-1} className={className ? `bottom-sheet ${className}` : "bottom-sheet"} aria-label={title} role={native ? undefined : "dialog"} aria-modal="true"
      style={dragY > 0 ? { transform: `translateY(${dragY}px)`, transition: dragging ? "none" : "transform 200ms cubic-bezier(.22,1,.36,1)" } : dragging ? undefined : { transition: "transform 200ms cubic-bezier(.22,1,.36,1)" }}
      onKeyDown={event=>{
        if (!native && event.key==="Escape") { event.preventDefault(); onClose(); return; }
        if (!native) trapTabFocus(event, ref.current, "button:not(:disabled), select, [tabindex='0']");
        onKeyDown?.(event);
      }}
      {...swipeHandlers}
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientY < bounds.top || event.clientX < bounds.left || event.clientX > bounds.right) onClose();
      }}>
      <div className="sheet-grabber-wrap" aria-hidden="true"><div className="sheet-grabber" /></div>
      <header className="sheet-heading">
        <h2>{title}</h2>
        {headerAction}
      </header>
      {children}
    </Sheet>
  </>, document.body);
}

// CANCEL on the left, the sheet's main action on the right.
function SheetActions({ onCancel, className = "", children }) {
  return (
    <div className={`sheet-actions ${className}`.trim()}>
      <button type="button" onClick={onCancel}>CANCEL</button>
      {children}
    </div>
  );
}

// "" = TODAY, otherwise the OTHER date. Kept through a page reload: slipping back to TODAY unnoticed would move every due date.
function useStartDateState(tab) {
  const [customDate, setCustomDate] = useState(() => readKept(keptKey(`start-${tab}`), v => /^\d{4}-\d\d-\d\dT00:00$/.test(v), ""));
  useKept(keptKey(`start-${tab}`), customDate);
  return { customDate, setCustomDate };
}

function DateInput({customDate,setCustomDate,basis,tzOffset,topGap=6}) {
  const [showPicker, setShowPicker] = useState(false);
  const [tempDate, setTempDate] = useState("");
  const zone = resolveBasisZone(basis, tzOffset);
  const openCustomPicker = () => {
    setTempDate(customDate || calendarToday(zone));
    setShowPicker(true);
  };
  const shown = formatStartDate(customDate, zone);
  return (
    <div style={{ marginTop:topGap }}>
      <div className="section-card">
      <div className="section-bar">
        <span>START DATE</span>
        {/* Read-only: Standard time is changed only in Menu → Setting (owner decision 2026-12-11). */}
        <span className="bar-value">{basis === "UTC" ? "UTC" : tzOffset.label}</span>
      </div>
      <div className="start-row">
        <SegmentedPill
          label="Start date mode"
          className="calc-mode-pill date-mode-pill"
          value={customDate ? "OTHER" : "TODAY"}
          onChange={mode => {
            if (mode === "TODAY") { blurActiveInput(); setCustomDate(""); setShowPicker(false); }
            else openCustomPicker();
          }}
          options={[
            { value:"TODAY", label:"TODAY" },
            { value:"OTHER", label:"OTHER", hasPopup:"dialog", expanded:showPicker },
          ]}
        />
        <button type="button" className="start-date-button" aria-label={`Change start date, ${shown}`} aria-haspopup="dialog" onClick={openCustomPicker}>
          <Deadline text={shown} />{customDate && <CaretDown size={14} weight="bold" aria-hidden="true" />}
        </button>
      </div>
      </div>

      {showPicker && (
        <BottomSheet title="START DATE" className="calendar-sheet"
          headerAction={<button type="button" className="sheet-header-action" onClick={()=>{setCustomDate("");setShowPicker(false);}}>TODAY</button>}
          onClose={()=>setShowPicker(false)}>
            <CustomDatePicker value={tempDate} todayValue={calendarToday(zone)}
              onChange={setTempDate}
              onCancel={()=>setShowPicker(false)}
              onApply={()=>{ setCustomDate(tempDate); setShowPicker(false); }} />
        </BottomSheet>
      )}
    </div>
  );
}

// Category A days: a bottom sheet with the app's own keypad, so the phone keyboard never
// covers the list, and the deadline is previewed before the value is applied.
function MelDaysSheet({ initial, onSet, onClose, title="CATEGORY A DAYS", resetTo }) {
  const [days,setDays]=useState(initial||"");
  const edited=useRef(false);
  const press=(k)=>{
    const first=!edited.current; edited.current=true;
    setDays(d=>k==="clear"?"":k==="back"?d.slice(0,-1):first?k:d.length>=4?d:(d==="0"?k:d+k));
  };
  const key={ height:48, border:"none", borderRadius:16, background:PAGE_BG, color:TEXT_BLACK, fontSize:"var(--sheet-value)", fontWeight:400, cursor:"pointer", fontFamily:"inherit", touchAction:"manipulation" };
  return (
    <BottomSheet title={title} onClose={onClose} onKeyDown={event=>{
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[0-9]$/.test(event.key) || event.key==="Backspace") {
        event.preventDefault();
        press(event.key==="Backspace" ? "back" : event.key);
      } else if (event.key==="Enter" && (days || initial || resetTo)) {
        event.preventDefault();
        onSet(days);
      }
    }}>
        <output aria-live="polite" style={{ display:"block", textAlign:"center", margin:"6px 0 16px", fontSize:58, fontWeight:400, lineHeight:1.1, fontVariantNumeric:"tabular-nums", color:days?TEXT_BLACK:TEXT_SUBTLE }}>
          {days||"0"}<span style={{ fontSize:"var(--sheet-label)", color:TEXT_MUTED, marginLeft:6 }}>{Number(days)===1 ? "day" : "days"}</span>
        </output>
        <div role="group" aria-label="Days keypad" style={{ display:"grid", gridTemplateColumns:"repeat(3, minmax(0,1fr))", gap:8, marginBottom:12 }}>
          {["1","2","3","4","5","6","7","8","9"].map(k=><button key={k} type="button" style={key} onClick={()=>press(k)}>{k}</button>)}
          <button type="button" style={{...key, fontSize:"var(--sheet-text)", fontWeight:600, color:SEMANTIC_RED}} onClick={()=>press("clear")}>CLEAR</button>
          <button type="button" style={key} onClick={()=>press("0")}>0</button>
          <button type="button" aria-label="Backspace" style={key} onClick={()=>press("back")}>⌫</button>
        </div>
        <SheetActions onCancel={onClose}>
          <button type="button" className="primary" disabled={!days && !initial && !resetTo} onClick={()=>onSet(days)}>{days ? "SET DAYS" : resetTo ? `RESET TO ${resetTo}` : initial ? "CLEAR DAYS" : "SET DAYS"}</button>
        </SheetActions>
    </BottomSheet>
  );
}

function DueDateSection({ basis, tzOffset, startDate, dataTour, children, footer }) {
  return (
    <div>
      <DateInput {...startDate} basis={basis} tzOffset={tzOffset} />
      <SectionConnector />
      <div data-tour={dataTour} className="section-card">
        <div className="section-bar due"><span>DUE DATE</span></div>
        {children}
      </div>
      {footer}
    </div>
  );
}

function DaysPickerTrigger({ label, ariaLabel, onClick }) {
  return (
    <button type="button" className="category-row-action" aria-haspopup="dialog" aria-label={ariaLabel} onClick={onClick}
      style={{ justifySelf:"start", minHeight:44, border:"none", background:"transparent", padding:0, display:"inline-flex", alignItems:"center", gap:2, fontSize:14, fontWeight:600, color:ACCENT, cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap", textAlign:"left" }}>
      <span>{label}</span>
      <CaretRight size={12} weight="bold" aria-hidden="true" />
    </button>
  );
}

// All four MEL categories from one start date. Dates sit in fixed-width columns
// (tabular digits) so the dates line up from row to row.
function MelTab({basis, tzOffset}) {
  const [picked,setPicked]=useState(null);
  // Kept across app restarts (owner decision 2026-12-11): the same A interval is often reused.
  const [customDays,setCustomDays]=useStoredState("aircraftTimeMelADays", v => parseDayCount(v) == null ? "" : String(parseDayCount(v)));
  const startDate = useStartDateState("mel");
  const [showDaysSheet,setShowDaysSheet]=useState(false);
  const dueText=(c,days=customDays)=>{
    if(c==="A"&&!days) return null;
    const pair=calcDuePair(c,days,startDate.customDate!=="",startDate.customDate,tzOffset.zone,basis);
    return deadlineText(pair, basis, tzOffset.zone);
  };
  return (
    <DueDateSection
      basis={basis}
      tzOffset={tzOffset}
      startDate={startDate}
      dataTour="mel-cats"
      footer={showDaysSheet && (
        <MelDaysSheet initial={customDays}
          onSet={(days)=>{ setCustomDays(days); setShowDaysSheet(false); }}
          onClose={()=>setShowDaysSheet(false)} />
      )}
    >
      <div>
        {Object.entries(MEL_CATS).map(([c,days])=>{
          const on=picked===c;
          const due=dueText(c);
          const isA=c==="A";
          return (
            <div key={c} className="due-card mel-category" style={{ boxShadow:on?`inset 0 0 0 2px ${ACCENT}`:"none", cursor:"pointer" }}>
              <button type="button" className={isA ? "category-letter" : "category-row-action"} aria-pressed={on} aria-label={`Highlight category ${c}`} onClick={()=>setPicked(on?null:c)}
                style={{ width:40, height:40, border:"none", borderRadius:12, background:on?ACCENT:"transparent", color:on?ON_ACCENT:ACCENT, fontSize:25, fontWeight:700, cursor:"pointer", fontFamily:"inherit", padding:0 }}>{c}</button>
              {isA
                ? <DaysPickerTrigger label={customDays?dayCountLabel(customDays):"Set days"}
                    ariaLabel={customDays?`Change category A interval, ${dayCountLabel(customDays)}`:"Set category A days"}
                    onClick={()=>setShowDaysSheet(true)} />
                : <span className="interval-days">{dayCountLabel(days)}</span>}
              <Deadline text={due || "-"} muted={!due} />
            </div>
          );
        })}
      </div>
    </DueDateSection>
  );
}

// Name and day count are owner-editable (2026-12-09): days in this tab, name from the side menu chevron. Default 240.
function MoiNefTab({basis, tzOffset, config, onConfigChange}) {
  const startDate = useStartDateState("moi");
  const [showDaysSheet,setShowDaysSheet]=useState(false);
  const days = config.nefMoiDays; // null = not set
  const due = days == null ? null : deadlineText(calcDuePair("A", days, startDate.customDate!=="", startDate.customDate, tzOffset.zone, basis), basis, tzOffset.zone);

  return (
    <DueDateSection basis={basis} tzOffset={tzOffset} startDate={startDate} dataTour="moi-card"
      footer={showDaysSheet && (
        <MelDaysSheet title="INTERVAL DAYS" initial={days == null ? "" : String(days)} resetTo={NEF_MOI_DEFAULT_DAYS}
          onSet={(next)=>{ onConfigChange({ ...config, nefMoiDays: next === "" ? NEF_MOI_DEFAULT_DAYS : Number(next) }); setShowDaysSheet(false); }}
          onClose={()=>setShowDaysSheet(false)} />
      )}>
      <div className="due-card interval-due">
        <span className="interval-letter" aria-label="Category A">A</span>
        <DaysPickerTrigger label={days == null ? "Set days" : dayCountLabel(days)}
          ariaLabel={days == null ? `Set ${config.nefMoiName} days` : `Change ${config.nefMoiName} interval, ${dayCountLabel(days)}`}
          onClick={()=>setShowDaysSheet(true)} />
        <Deadline text={due || "-"} muted={!due} />
      </div>
    </DueDateSection>
  );
}

// Renames the NEF·MOI tool; an empty name goes back to "NEF·MOI".
// Keyboard resize is "none": sheets with a text field lift their content above the keyboard themselves.
function useKeyboardHeight() {
  const [height,setHeight]=useState(0);
  useEffect(()=>{
    if (Capacitor.getPlatform()!=="ios") return; // Android already shrinks the page above the keyboard
    const subs=[
      Keyboard.addListener("keyboardWillShow", info=>setHeight(info.keyboardHeight||0)),
      Keyboard.addListener("keyboardWillHide", ()=>setHeight(0)),
    ];
    return ()=>subs.forEach(p=>p.then(h=>h.remove()).catch(()=>{}));
  },[]);
  return height;
}

function MoiNameSheet({ initial, onSet, onClose }) {
  const [name,setName]=useState(initial);
  const keyboardHeight=useKeyboardHeight();
  const save=()=>onSet(name.trim() || DEFAULT_CALCULATOR_SETTINGS.nefMoiName);
  return (
    <BottomSheet title="RENAME" className="rename-sheet" onClose={onClose}>
      <input aria-label="Tool name" value={name} maxLength={18} autoFocus enterKeyHint="done"
        onChange={e=>setName(e.target.value)} onKeyDown={e=>{ if (e.key==="Enter") { e.preventDefault(); save(); } }}
        style={{ width:"100%", boxSizing:"border-box", minHeight:52, border:"1px solid var(--border-gray)", borderRadius:14, padding:"0 14px", fontSize:"var(--sheet-value)", fontWeight:400, fontFamily:"inherit", background:PAGE_BG, color:TEXT_BLACK }} />
      <SheetActions onCancel={onClose}>
        <button type="button" className="primary" onClick={save}>SAVE</button>
      </SheetActions>
      {/* The keyboard height already covers the home-indicator inset that the sheet's bottom padding adds. */}
      <div aria-hidden="true" style={{ height:`max(0px, ${keyboardHeight}px - env(safe-area-inset-bottom))`, transition:"height 250ms ease" }} />
    </BottomSheet>
  );
}

// ─── A/C Timer Calculator ──────────────────────────────────────────────────────

const CALC_FONT_WEIGHT = 700;
const HM_UNIT = { color:ACCENT, fontSize:"0.6em", fontWeight:CALC_FONT_WEIGHT, marginLeft:1 };
function fmtHM({h,m,neg}, { gap = 8, negColor = SEMANTIC_RED } = {}) {
  return (
    <span>
      {neg && <span style={{color:negColor}}>-</span>}
      <span style={{fontWeight:CALC_FONT_WEIGHT}}>{h.toLocaleString("en-US")}</span>
      <span style={HM_UNIT}>hour</span>
      <span style={{marginLeft:gap,fontWeight:CALC_FONT_WEIGHT}}>{pad(m)}</span>
      <span style={HM_UNIT}>min</span>
    </span>
  );
}

function renderCalcValue(val, hmOpts) {
  if (val.type === "scalar") return fmtNum(val.v);
  if (val.type === "length") return renderExpressionText(fmtLengthStr(val), { fontSize: "0.6em" });
  return fmtHM(val, hmOpts);
}

function conversionSheetHistoryItem(sheet) {
  if (!sheet) return null;
  return {
    expr:sheet.source,
    result:sheet.rows.map(row => `${row.value}${row.unit}`).join(" · "),
    kind:"convert",
  };
}
const UNIT_TEXT = "m\\.sec|hour|min|inch|ft|cm|sec|%|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+";
const UNIT_SPLIT = new RegExp(`(${UNIT_TEXT})`);
const UNIT_PART = new RegExp(`^(?:${UNIT_TEXT})$`);
function renderExpressionText(text, unitStyle={}, textStyle={}) {
  return text.split(UNIT_SPLIT).map((part,i)=>
    UNIT_PART.test(part)
      ? <span key={i} style={{ color:ACCENT, fontWeight:CALC_FONT_WEIGHT, ...unitStyle }}>{part}</span>
      : <span key={i} style={{ fontWeight:CALC_FONT_WEIGHT, ...textStyle }}>{part}</span>
  );
}
// Date's own local fields, not a saved Intl formatter: that one keeps the old zone after the phone changes time zone.
function historyDateLabel(ts) {
  const d = new Date(ts);
  const clock = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return d.toDateString() === new Date().toDateString() ? clock : `${fmt29MAR(d, deviceZoneOrUtc()).slice(0, 6)} ${clock}`;
}
function getSavedCalcHistory() {
  try {
    return freshHistory(validCalcHistory(JSON.parse(readStorage(CALC_HISTORY_STORAGE_KEY, "[]"))));
  } catch {
    return [];
  }
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  // Some web views refuse the clipboard API; the older command still works there.
  const area = document.createElement("textarea");
  area.value = text; area.readOnly = true; area.style.cssText = "position:fixed;top:0;opacity:0";
  document.body.append(area); area.select();
  try { return document.execCommand("copy"); } catch { return false; } finally { area.remove(); }
}

const CALC_DISPLAY_STYLE = { background:"transparent", borderRadius:0, border:"none", padding:"16px 18px", boxShadow:"none", flex:"1 1 auto", minHeight:"var(--calc-display-min-height, 150px)", display:"flex", flexDirection:"column", justifyContent:"space-between" };

const CALC_KEY = {
  number:   {bg:SURFACE, col:TEXT_BLACK, bd:SURFACE, fs:26, fw:400},
  unit:     {bg:APP_BLUE_BG, col:TEXT_BLACK, bd:APP_BLUE_BG, fs:22, fw:500},
  clear:    {bg:SURFACE, col:ACCENT, bd:ACCENT, fs:22, fw:500},
  back:     {bg:SURFACE, col:ACCENT, bd:SURFACE, fs:28, fw:400},
  operator: {bg:SURFACE, col:"var(--key-operator)", bd:SURFACE, fs:35, fw:400},
  equals:   {bg:ACCENT, col:ON_ACCENT, bd:ACCENT, fs:37, fw:400},
};

const CALC_KEY_RADIUS = 20;

const setPressedFilter = e => {
  e.currentTarget.style.filter = "brightness(0.96)";
  e.currentTarget.style.transform = "translateY(1px) scale(0.985)";
};
const clearPressedFilter = e => {
  e.currentTarget.style.filter = "";
  e.currentTarget.style.transform = "";
};

function CalcButton({label, ariaLabel, action, dispatch, col=TEXT_BLACK, bg=SURFACE, bd="rgba(0,0,0,0.10)", fs=22, fw=CALC_FONT_WEIGHT, onClick, gridColumn, gridRow}) {
  return (
    <button
      className="calc-key"
      type="button"
      aria-label={ariaLabel}
      onClick={onClick || (()=>dispatch(action))}
      style={{ gridColumn, gridRow, display:"flex", alignItems:"center", justifyContent:"center", background:bg, border:`1.5px solid ${bd}`, borderRadius:CALC_KEY_RADIUS, width:"100%", height:"100%", minHeight:0, fontSize:fs, fontWeight:fw, color:col, cursor:"pointer", boxShadow:"none", transition:"filter 120ms ease, transform 120ms ease", overflow:"visible", touchAction:"manipulation", WebkitTapHighlightColor:"transparent", userSelect:"none", fontFamily:"inherit" }}
      onPointerDown={setPressedFilter}
      onPointerCancel={clearPressedFilter}
      onPointerUp={clearPressedFilter}
      onPointerLeave={clearPressedFilter}
    >{label}</button>
  );
}

function AcTimeTab({mode,onModeChange,active=true}) {
  const [timeState,timeDispatch]=useReducer(timeCalcReducer,undefined,()=>readKept(keptKey("time"), v=>typeof v.input==="string" && Array.isArray(v.terms), timeCalcInitial()));
  useKept(keptKey("time"), timeState);

  const [calc, dispatch] = useReducer(calcReducer, null, ()=>readKept(keptKey("normal"), v=>typeof v.buffer==="string" && Array.isArray(v.tokens), initCalc()));
  useKept(keptKey("normal"), calc);

  const [history, setHistory] = useState(getSavedCalcHistory);
  const lastSavedHistory = useRef(history);
  const [showHistory, setShowHistory] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [conversionSheet, setConversionSheet] = useState(null);
  const [copiedIdx, setCopiedIdx] = useState(null);
  const copiedTimer = useRef(null);

  useEffect(() => {
    if (lastSavedHistory.current === history) return;
    writeStorage(CALC_HISTORY_STORAGE_KEY, JSON.stringify(history));
    lastSavedHistory.current = history;
  }, [history]);

  const pushHistory = (item) => {
    if (!item || !item.expr || !item.result) return;
    if (item.kind === "calc") maybeAskForReview();
    setHistory(prev => {
      const last = prev[0];
      if (last && last.expr === item.expr && last.result === item.result && last.kind === item.kind) return prev;
      return [{...item, ts:Date.now()}, ...freshHistory(prev)].slice(0,50);
    });
  };

  // ── Equals ────────────────────────────────────────────────────────
  const handleEquals = () => {
    const standaloneConversion = standaloneConversionSheetFor(calc);
    if (standaloneConversion) {
      setConversionSheet(standaloneConversion);
      pushHistory(conversionSheetHistoryItem(standaloneConversion));
      return;
    }

    dispatch({type:"EQUALS"});
    const finalToks = equalsTokens(calc);
    if (!finalToks.length) return;
    const result = computeTokens(finalToks);
    if (!result) return;
    if (finalToks.length === 1 && !finalToks[0].percent) return; // "8 =" is not a calculation
    const exprStr = formatTokens(finalToks);
    const resultStr = fmtResultStr(result);
    pushHistory({expr:exprStr, result:resultStr, kind:"calc"});
  };

  // ── TIME mode display ──────────────────────────────────────────────
  const exprStr = formatTokens(calc.tokens);
  let liveStr = "";
  if (!calc.isResult && calc.unitType===null) {
    if (calc.hPart !== null) {
      const hDisplay = calc.hPart > 0 || calc.buffer === "" ? `${calc.hPart.toLocaleString("en-US")}hour ` : "";
      const mDisplay = calc.buffer !== "" ? `${calc.buffer}${calc.minExplicit ? "min" : ""}` : "";
      liveStr = (hDisplay + mDisplay).trim();
    } else if (calc.buffer !== "") {
      liveStr = calc.buffer;
    }
  }
  const runningPreview = (() => {
    if (calc.isResult || calc.unitType !== null) return null;
    if (!calc.tokens.length) return null;
    const lastTok = calc.tokens[calc.tokens.length-1];
    if (!lastTok || lastTok.type !== "op") return null;
    const tc = calc.tokens.slice(0,-1);
    // If there is only one value, exprStr already shows it.
    if (tc.length <= 1) return null;
    // After a pending × or ÷ the last + / − term is not finished yet (2 + 3 × → 14 later, not 5).
    if ((lastTok.v === "×" || lastTok.v === "÷") && tc.some(t => t.type === "op" && (t.v === "+" || t.v === "-"))) return null;
    return computeTokens(tc);
  })();
  const convertDisplay = calc.unitType !== null && calc.unitValue !== null ? `${fmtNum(calc.unitValue)} ${calc.unitType}` : null;


  const modeControl = (
    <SegmentedPill
      label="Calculator mode"
      dataTour="calc-units"
      value={mode}
      onChange={onModeChange}
      options={[{ value:"time", label:"Time" }, { value:"multi", label:"Normal" }]}
    />
  );
  const historyTrigger = useRef(null);
  const historyBack = useRef(null);
  const historyButton=<button ref={historyTrigger} type="button" aria-expanded={showHistory} aria-label="Open history" onClick={()=>setShowHistory(v=>!v)} style={{ background:"none", border:"none", cursor:"pointer", padding:0, lineHeight:1, color:TEXT_BLACK, display:"flex", alignItems:"flex-start", justifyContent:"flex-start", flexShrink:0, minWidth:44, minHeight:44 }}>
            {/* Phosphor's circle spans 208/256 of the box: 24.6px box = 20px circle, margins offset its 2.3px inset. */}
            <Clock size={24.6} style={{ marginLeft:3.7, marginTop:0.7 }} aria-hidden="true" />
          </button>;
  const displayToolbar=<div className="calc-display-toolbar">{historyButton}{modeControl}</div>;
  const handleTimeAction=action=>{
    if(action.type==='equals' && timeState.result===null){
      const next=timeCalcReducer(timeState,action);
      const resultText=next.result!==null?formatDuration(next.result):null;
      if(resultText!==null && next.expr && next.expr!==resultText){
        pushHistory({expr:next.expr,result:resultText,kind:'calc'});
      }
    }
    timeDispatch(action);
  };
  React.useLayoutEffect(()=>{
    if (showHistory) historyBack.current?.focus({preventScroll:true});
  },[showHistory]);
  const closeHistory = () => {
    setShowHistory(false);
    setCopiedIdx(null);
    requestAnimationFrame(()=>historyTrigger.current?.focus({preventScroll:true}));
  };
  const copyHistoryResult = (value, idx) => {
    if (!value) return;
    copyText(value).then(ok => {
      if (!ok) return; // never say "Copied" when nothing was
      setCopiedIdx(idx);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopiedIdx(null), 1300);
    });
  };
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  // A long chain scrolls: keep its newest part in view (the toolbar and the answer do not scroll).
  const layoutRef = useRef(null);
  React.useLayoutEffect(() => {
    const chain = layoutRef.current?.querySelector(".calc-expression");
    if (chain) chain.scrollTop = chain.scrollHeight;
  }, [calc, timeState, mode, showHistory]);

  const calcKeyRef = useRef(null);
  calcKeyRef.current = { mode, handleEquals, handleTimeAction };
  useEffect(() => {
    if (!active || showHistory || showDeleteConfirm || conversionSheet) return;
    const onKeyDown = (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (target && (target.matches?.("input, textarea, select") || target.closest?.("dialog"))) return;
      const k = event.key;
      // Enter on a button reached with Tab presses that button instead of "=".
      if (k === "Enter" && target?.matches?.("button:not(.calc-key):focus-visible")) return;
      const cur = calcKeyRef.current;
      if (cur.mode === "time") {
        if (/^[0-9]$/.test(k)) { event.preventDefault(); cur.handleTimeAction({ type:"digit", d:k }); }
        else if (k === "+" || k === "-") { event.preventDefault(); cur.handleTimeAction({ type:"op", op:k }); }
        else if (k === "Enter" || k === "=") { event.preventDefault(); cur.handleTimeAction({ type:"equals" }); }
        else if (k === "Backspace") { event.preventDefault(); cur.handleTimeAction({ type:"back" }); }
        else if (k === "Escape") { event.preventDefault(); cur.handleTimeAction({ type:"clear" }); }
      } else {
        if (/^[0-9.]$/.test(k)) { event.preventDefault(); dispatch({ type:"DIGIT", d:k }); }
        else if (k === "+" || k === "-") { event.preventDefault(); dispatch({ type:"OP", op:k }); }
        else if (k === "*") { event.preventDefault(); dispatch({ type:"OP", op:"×" }); }
        else if (k === "/") { event.preventDefault(); dispatch({ type:"OP", op:"÷" }); }
        else if (k === "%") { event.preventDefault(); dispatch({ type:"PERCENT" }); }
        else if (k === "Enter" || k === "=") { event.preventDefault(); cur.handleEquals(); }
        else if (k === "Backspace") { event.preventDefault(); dispatch({ type:"BACKSPACE" }); }
        else if (k === "Escape") { event.preventDefault(); dispatch({ type:"CLEAR" }); }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, showHistory, showDeleteConfirm, conversionSheet]);

  const recentHistory = freshHistory(history);


  return (
    <div ref={layoutRef} className="calc-layout" style={{ display:"flex", flexDirection:"column", gap:"var(--calc-layout-gap, 10px)", height:"100%", minHeight:0, position:"relative", touchAction:"manipulation", fontFamily:"inherit", fontWeight:CALC_FONT_WEIGHT }}>

      {/* History overlay */}
      {showHistory && (
        <div onKeyDown={event=>{if (event.key==="Escape" && !showDeleteConfirm) closeHistory();}} style={{ position:"absolute", top:0, left:0, right:0, bottom:0, background:PAGE_BG, zIndex:10, display:"flex", flexDirection:"column", overflow:"hidden", padding:"6px 0 14px" }}>
          <div className="section-card history-card">
            <div className="section-bar history-bar">
              <button type="button" className="history-bar-btn" ref={historyBack} aria-label="Back to calculator"
                onClick={()=>{ setShowDeleteConfirm(false); closeHistory(); }}>
                <ArrowLeft size={18} weight="bold" aria-hidden="true" /><span>HISTORY</span>
              </button>
              <small>LAST 12 HOURS</small>
              <button type="button" className="history-bar-btn history-clear" aria-label="Clear history"
                disabled={!recentHistory.length} onClick={()=>{ if (recentHistory.length) setShowDeleteConfirm(true); }}>
                <Trash size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
            {recentHistory.length===0
              ? <p className="history-empty">No calculations yet.</p>
              : <div className="history-list">
                  {recentHistory.map((h,i)=>(
                    <button key={`${h.ts}-${i}`} type="button" className="history-row" onClick={()=>copyHistoryResult(h.result, i)} aria-label={`Copy result ${h.result}`}>
                      <span className="history-time">{copiedIdx===i ? <b role="status">Copied</b> : historyDateLabel(h.ts)}</span>
                      <span className="history-calc">
                        <span className="history-expr">{renderExpressionText(h.expr, {fontWeight:400}, {fontWeight:400})}</span>
                        <span className="history-result"><span className="history-eq">=</span>{renderExpressionText(h.result, {fontWeight:400}, {fontWeight:400})}</span>
                      </span>
                    </button>
                  ))}
                </div>}
          </div>
          {showDeleteConfirm && (
            <BottomSheet title="CLEAR HISTORY" onClose={()=>setShowDeleteConfirm(false)}>
              <p className="sheet-description">All saved calculations will be deleted from this device.</p>
              <SheetActions onCancel={()=>setShowDeleteConfirm(false)}>
                <button type="button" className="destructive" onClick={()=>{setHistory([]);setShowDeleteConfirm(false);historyBack.current?.focus();}}>CLEAR ALL</button>
              </SheetActions>
            </BottomSheet>
          )}
        </div>
      )}

      {/* Automatic conversion sheet for a single unit value */}
      {conversionSheet && (
        <BottomSheet title="CONVERSION"
          headerAction={<button type="button" className="sheet-header-action" onClick={()=>setConversionSheet(null)}>DONE</button>}
          onClose={()=>setConversionSheet(null)}>
            <div style={{ textAlign:"center", fontSize:"var(--sheet-value)", fontWeight:CALC_FONT_WEIGHT, color:TEXT_BLACK, minHeight:32, lineHeight:"32px", marginBottom:8, overflowWrap:"anywhere" }}>
              {renderExpressionText(conversionSheet.source, {fontSize:"0.8em"})}
            </div>
            <div style={{ display:"grid", gap:6 }}>
              {conversionSheet.rows.map(row=>(
                <div key={row.unit} style={{ minHeight:44, display:"grid", gridTemplateColumns:"24px minmax(0,1fr)", alignItems:"center", borderRadius:12, padding:"8px 14px", background:PAGE_BG }}>
                  <span style={{ color:TEXT_MUTED, fontSize:"var(--sheet-text)" }}>=</span>
                  <div style={{ minWidth:0, textAlign:"right", color:TEXT_BLACK, fontSize:"var(--sheet-value)", fontWeight:CALC_FONT_WEIGHT, fontVariantNumeric:"tabular-nums", overflowWrap:"anywhere", wordBreak:"break-word" }}>
                    {renderExpressionText(row.value, {fontSize:"0.8em"})}
                    <span style={{ color:ACCENT, fontSize:"0.8em", fontWeight:CALC_FONT_WEIGHT, marginLeft:4 }}>{row.unit}</span>
                  </div>
                </div>
              ))}
            </div>
        </BottomSheet>
      )}

      {!showHistory && (mode==='time' ? <TimeCalculator s={timeState} dispatch={handleTimeAction} Button={CalcButton} keyStyles={CALC_KEY} displayStyle={CALC_DISPLAY_STYLE} toolbar={displayToolbar}/> : <>
      {/* Display */}
      <div data-tour="calc-display" className="calc-display" style={CALC_DISPLAY_STYLE}>
        <div>
          {displayToolbar}

      {/* Expression below the shared History/mode toolbar */}
        <div className="calc-expression" style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", minWidth:0 }}>
          <div style={{ flex:1, minWidth:0, textAlign:"right", marginLeft:4 }}>
            {exprStr && (!calc.isResult || calc.tokens.length > 1) && (
              <div style={{ fontSize:17, color:TEXT_MUTED, whiteSpace:"normal", overflowWrap:"anywhere", wordBreak:"break-word", lineHeight:1.4, fontWeight:CALC_FONT_WEIGHT, maxWidth:"100%" }}>
                {renderExpressionText(exprStr)}
              </div>
            )}
          </div>
        </div>

        </div>
        {/* Bottom row: current input, preview, or result */}
        <div className="calc-readout" aria-live="polite" aria-atomic="true" style={{ textAlign:"right" }}>
          {convertDisplay && (
            <div style={{ fontSize:28, color:TEXT_BLACK, fontWeight:CALC_FONT_WEIGHT }}>{renderExpressionText(convertDisplay, {fontSize:"0.6em"})}</div>
          )}
          {/* After equals: result */}
          {calc.isResult && calc.result && (
            <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end" }}>
              <div className="calc-result" style={{ fontSize:"clamp(28px, 9vw, 42px)", fontWeight:CALC_FONT_WEIGHT, letterSpacing:"-0.03em", fontVariantNumeric:"tabular-nums", color:(calc.result.neg || calc.result.v < 0)?SEMANTIC_RED:TEXT_BLACK, lineHeight:1.1, overflowWrap:"anywhere", maxWidth:"100%" }}>
                {renderCalcValue(calc.result)}
              </div>
            </div>
          )}
          {calc.isResult && !calc.result && (
            <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end" }}>
              <div role="alert" style={{ fontSize:22, fontWeight:CALC_FONT_WEIGHT, color:SEMANTIC_RED, lineHeight:1.1 }}>
                Invalid calculation
              </div>
            </div>
          )}
          {/* After an operator: small gray preview */}
          {!calc.isResult && runningPreview && (
            <div style={{ fontSize:17, fontWeight:CALC_FONT_WEIGHT, color:TEXT_MUTED, lineHeight:1.4 }}>
              {renderCalcValue(runningPreview, { gap:4, negColor:"inherit" })}
            </div>
          )}
          {/* Current entry: large current value (shown whether or not a running preview is above it) */}
          {!calc.isResult && liveStr && (
            <div style={{ fontSize:28, color:TEXT_BLACK, fontWeight:CALC_FONT_WEIGHT, lineHeight:1.1 }}>
              {renderExpressionText(liveStr, {fontSize:"0.6em"})}
            </div>
          )}
          {!calc.isResult && !convertDisplay && !liveStr && !exprStr && <span className="calc-placeholder">0</span>}
        </div>
      </div>

      {/* Keypad */}
      <div className="calc-keypad regular-keypad" role="group" aria-label="Normal calculator keypad">
        <CalcButton label="AC" ariaLabel="Clear calculation" action={{type:"CLEAR"}} dispatch={dispatch} {...CALC_KEY.clear} />
        <CalcButton label="cm" action={{type:"LENGTH",unit:"cm"}} dispatch={dispatch} {...CALC_KEY.unit} />
        <CalcButton label="%" action={{type:"PERCENT"}} dispatch={dispatch} {...CALC_KEY.unit} />
        <CalcButton label="⌫" ariaLabel="Backspace" action={{type:"BACKSPACE"}} dispatch={dispatch} {...CALC_KEY.back} />
        <CalcButton label="inch" action={{type:"LENGTH",unit:"inch"}} dispatch={dispatch} {...CALC_KEY.unit} />
        <CalcButton label="ft" action={{type:"LENGTH",unit:"ft"}} dispatch={dispatch} {...CALC_KEY.unit} />
        <CalcButton label="hour" action={{type:"HOUR"}} dispatch={dispatch} {...CALC_KEY.unit} />
        <CalcButton label="min" action={{type:"MIN"}} dispatch={dispatch} {...CALC_KEY.unit} />
        {[
          [["7","8","9"], "÷", "÷"],
          [["4","5","6"], "×", "×"],
          [["1","2","3"], "−", "-"],
        ].map(([digits,label,op])=><React.Fragment key={op}>
          {digits.map(d=><CalcButton key={d} label={d} action={{type:"DIGIT",d}} dispatch={dispatch} {...CALC_KEY.number} />)}
          <CalcButton label={label} action={{type:"OP",op}} dispatch={dispatch} {...CALC_KEY.operator} />
        </React.Fragment>)}
        <CalcButton label="." action={{type:"DIGIT",d:"."}} dispatch={dispatch} {...CALC_KEY.number} />
        <CalcButton label="0" action={{type:"DIGIT",d:"0"}} dispatch={dispatch} {...CALC_KEY.number} />
        <CalcButton label="=" onClick={handleEquals} {...CALC_KEY.equals} />
        <CalcButton label="+" action={{type:"OP",op:"+"}} dispatch={dispatch} {...CALC_KEY.operator} />
      </div>

      </>)}

    </div>
  );
}

// ─── Fuel Density Converter ───────────────────────────────────────────────────
const MASS_UNITS = { gcm3:{ label:"g/cm³", placeholder:"0.800" }, kgm3:{ label:"kg/m³", placeholder:"800.0" } };
const MASS_UNIT_OPTIONS = Object.entries(MASS_UNITS).map(([value, info]) => ({ value, label: info.label }));
const FUEL_MASS_UNIT_STORAGE_KEY = "maintToolFuelMassUnit";

// Density unit and fuel type are read-only here; they are changed in Menu → Setting (owner decision 2026-12-11).
function FuelDensityTab({ massUnit, fuelType }) {
  const [entry, setEntry] = useState(()=>readKept(keptKey("fuel"), v=>typeof v.value==="string" && ["gcm3","kgm3","lbsgal"].includes(v.unit), {value:"", unit:massUnit}));
  useKept(keptKey("fuel"), entry);
  const {massValue, lbsgal, error, density} = fuelDensityFields(entry.value, entry.unit, massUnit);
  const range = FUEL_TYPES[fuelType];
  const keyboardHeight = useKeyboardHeight();
  // On a wide iPhone or iPad the keyboard is tall enough to cover the lower card: scroll the edited card above it.
  const reveal = () => {
    const card = document.activeElement?.closest?.(".fuel-tab .section-card");
    const covered = keyboardHeight && card ? card.getBoundingClientRect().bottom + 8 - (window.innerHeight - keyboardHeight) : 0;
    if (covered > 0) card.closest(".tab-panel").scrollTop += covered;
  };
  useEffect(reveal, [keyboardHeight]);
  // Spec limits shown in each card's own unit.
  const rangeText = unit => unit === "kgm3" ? `${Math.round(range.min*1000)} ~ ${Math.round(range.max*1000)}`
    : unit === "lbsgal" ? `${(Math.ceil(range.min*FUEL_DENSITY_FACTOR*100)/100).toFixed(2)} ~ ${(Math.floor(range.max*FUEL_DENSITY_FACTOR*100)/100).toFixed(2)}`
    : `${range.min.toFixed(3)} ~ ${range.max.toFixed(3)}`;
  const outside = density !== undefined && !error && !fuelInRange(density, fuelType);
  const densityCard = (metric, value) => {
    const unit = metric ? massUnit : "lbsgal";
    const id = metric ? "fuel-metric" : "fuel-us";
    const label = metric ? MASS_UNITS[unit].label : "lb/US gal";
    const editing = metric === (entry.unit !== "lbsgal");
    return (
      <div className="section-card">
        {/* The unit pill is the card's label; the number sits on the right. */}
        <div className={metric ? "section-bar fuel-bar" : "section-bar due fuel-bar"}>
          <span className="bar-value">{label}</span>
          <span className={outside ? "fuel-bar-range is-out" : "fuel-bar-range"}>{outside && <Warning size={14} weight="fill" aria-hidden="true" />}{density == null || error ? "RANGE" : outside ? "OUTSIDE" : "IN RANGE"} : {rangeText(unit)}</span>
        </div>
        <div className="fuel-field-row">
          <input className="fuel-input" id={id} inputMode="decimal" enterKeyHint="done" onFocus={reveal}
            aria-label={`Density in ${label}`} aria-invalid={!!error && editing}
            aria-describedby={error ? "fuel-error" : undefined}
            onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}
            placeholder={entry.value ? "—" : metric ? MASS_UNITS[unit].placeholder : "6.68"}
            value={value} onChange={e=>setEntry({unit,value:e.target.value})} />
        </div>
      </div>
    );
  };
  return (
    <div className="fuel-tab" data-tour="fuel-card" style={{ marginTop:6, paddingBottom:keyboardHeight }}>
      <p className="fuel-type-label">{range.label.toUpperCase()} · 15 °C</p>
      {densityCard(true, massValue)}
      <SectionConnector Icon={ArrowsDownUp} />
      {densityCard(false, lbsgal)}
      {error && <p id="fuel-error" className="field-error" role="status">{error}</p>}
    </div>
  );
}

const FUEL_TYPE_OPTIONS = Object.entries(FUEL_TYPES).map(([value, t]) => ({ value, label: t.label.replace(" / ", "/") }));

const TABS=[
  {id:"actime", label:"Calc"},
  {id:"mel",    label:"MEL"},
  {id:"moi",    label:"NEF·MOI"},
  {id:"fuel",   label:"Fuel"},
];
const TAB_IDS = TABS.map(t=>t.id);
const SIDE_TABS = TABS.filter(t=>t.id!=="actime");
// Wide windows (unfolded foldables, iPad): Calc stays on one side, the other tabs share the other side.
const SPLIT_QUERY = "(min-width: 680px) and (min-aspect-ratio: 4/5)"; // narrower columns clip dates; tall unfolded screens (iPhone Duo portrait) stay one page
function useMedia(query) {
  const [on, setOn] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query), sync = () => setOn(m.matches);
    sync(); m.addEventListener("change", sync);
    return () => m.removeEventListener("change", sync);
  }, [query]);
  return on;
}
const SWIPE_THRESHOLD = 45;
const MENU_EDGE_WIDTH = 32;
const APP_VERSION = "1.0.4";
// Per version: a browser tab left open over a web update must not load the old version's state.
const keptKey = name => `aircraftTimer:${APP_VERSION}:${name}`;


const GUIDE_STEPS = [
  {
    id: "header-clocks",
    tab: "actime",
    target: "header-clocks",
    radius: 12,
    pad: 6,
    title: "UTC & Local Time",
    desc: "Tap a badge to show or hide its clock. Tap the arrow to pick your local time zone.",
  },
  {
    id: "calc-units",
    tab: "actime",
    target: "calc-units",
    radius: 14,
    pad: 6,
    title: "Time or Normal",
    desc: "TIME adds hours and minutes. NORMAL does regular math and units; × and ÷ come first. Tap the clock for history.",
  },
  {
    id: "calc-display",
    tab: "actime",
    mode: "time", // the example is TIME input; first launch opens in NORMAL
    target: "calc-display",
    radius: 14,
    pad: 6,
    title: "Hours & Minutes",
    desc: "Type 130 for 1:30. Minutes over 59 carry over: 175 becomes 2:15.",
  },
  {
    id: "mel-cats",
    tab: "mel",
    target: "mel-cats",
    radius: 20,
    pad: 6,
    title: "MEL Due Dates",
    desc: "One start date shows all four categories. UTC or local is set in Menu → Setting. Tap A to set its days.",
  },
  {
    id: "moi-card",
    tab: "moi",
    target: "moi-card",
    radius: 20,
    pad: 6,
    title: "NEF·MOI Due Date",
    desc: "Count calendar days from the start date. Tap the days to change them; press and hold the NEF·MOI tab to rename it.",
  },
  {
    id: "fuel-card",
    tab: "fuel",
    target: "fuel-card",
    radius: 14,
    pad: 8,
    title: "Fuel Density",
    desc: "Type in either field. The other one converts automatically. Unit and fuel type are in Menu → Setting.",
  },
  {
    id: "menu-btn",
    tab: "actime",
    target: "menu-btn",
    radius: 10,
    pad: 4,
    title: "Menu",
    desc: "Switch tools, open Setting (standard time, density unit, fuel type, theme), and get support.",
  },
];

// Korean descriptions for devices set to Korean; titles, buttons and UI names (TIME, NORMAL, A) stay English as on screen.
const GUIDE_KO = {
  "header-clocks": "배지로 시계를 켜고 끕니다. 화살표로 시간대를 고릅니다.",
  "calc-display": "130은 1:30, 175는 2:15입니다.",
  "calc-units": "TIME은 시간, NORMAL은 일반·단위 계산입니다(× ÷ 먼저). 시계를 누르면 기록이 나옵니다.",
  "mel-cats": "A~D 마감일을 한 번에 봅니다. 기준 시간(UTC/현지)은 메뉴 → Setting. A는 눌러서 일수를 정합니다.",
  "moi-card": "시작일부터 달력 날짜로 셉니다. 일수를 눌러 바꾸고, NEF·MOI 탭을 길게 누르면 이름을 바꿀 수 있어요.",
  "fuel-card": "한 칸에 입력하면 다른 칸이 자동 환산됩니다. 단위·연료 종류는 메뉴 → Setting에서 고릅니다.",
  "menu-btn": "도구 전환, Setting(기준 시간·밀도 단위·연료 종류·테마), 지원.",
};
const GUIDE_IS_KO = typeof navigator !== "undefined" && /^ko\b/i.test(navigator.languages?.[0] || navigator.language || "");
const guideText = (item) => (GUIDE_IS_KO && GUIDE_KO[item.id] ? { ...item, desc: GUIDE_KO[item.id] } : item);

// One sentence per line (.tour-desc is white-space:pre-line). No RegExp lookbehind: iOS before 16.4 throws on it and the first launch failed.
const guideLines = (desc) => desc.replace(/\. /g, ".\n");

function measureTourTarget(targetName, pad = 6) {
  if (typeof document === "undefined") return null;
  const nodes = [...document.querySelectorAll(`[data-tour="${targetName}"]`)];
  // Include children: some (the header clock badges) stick out of their container.
  const rects = nodes
    .flatMap((node) => [node, ...node.querySelectorAll("*")])
    .map((node) => node.getBoundingClientRect())
    .filter((rect) => rect.width > 0 && rect.height > 0);
  if (!rects.length) return null;
  const vw = window.innerWidth || 390;
  const vh = window.innerHeight || 844;
  const minL = Math.min(...rects.map((r) => r.left));
  const minT = Math.min(...rects.map((r) => r.top));
  const maxR = Math.max(...rects.map((r) => r.right));
  const maxB = Math.max(...rects.map((r) => r.bottom));
  // Same padding on both sides of an axis, shrunk to stay on screen, so the box stays centred on the target.
  const padX = Math.max(0, Math.min(pad, minL, vw - maxR));
  const padY = Math.max(0, Math.min(pad, minT, vh - maxB));
  const clampedLeft = minL - padX;
  const clampedTop = minT - padY;
  const clampedWidth = Math.max(24, maxR - minL + 2 * padX);
  const clampedHeight = Math.max(24, maxB - minT + 2 * padY);
  return {
    node: nodes[0],
    left: clampedLeft,
    top: clampedTop,
    width: clampedWidth,
    height: clampedHeight,
    right: clampedLeft + clampedWidth,
    bottom: clampedTop + clampedHeight,
  };
}

function WatchPreview() {
  return <img src="watch-preview.png" alt="" className="watch-preview" />;
}

function OnboardingGuide({ open, onSwitchTab, onSkip, onComplete }) {
  const [step, setStep] = useState(0);
  const bubbleRef = useRef(null);
  // Announce each step to screen readers.
  React.useLayoutEffect(()=>{ if(open) bubbleRef.current?.querySelector("h2")?.focus({preventScroll:true}); },[open,step]);
  const [rect, setRect] = useState(null);
  const onSkipRef = useRef(onSkip);
  onSkipRef.current = onSkip;
  const onSwitchTabRef = useRef(onSwitchTab);
  onSwitchTabRef.current = onSwitchTab;

  useEffect(() => {
    if (!open) return;
    setStep(0);
    const onKeyDown = (event) => {
      if (event.key === "Escape") onSkipRef.current?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const current = guideText(GUIDE_STEPS[step] || GUIDE_STEPS[0]);

  useNativeDim(open, 0.72, 0);

  useEffect(() => {
    if (!open) return;
    onSwitchTabRef.current?.(current.tab, current.mode);

    const updateRect = () => {
      const measured = measureTourTarget(current.target, current.pad ?? 6);
      if (measured) {
        if (measured.node && typeof measured.node.scrollIntoView === "function") {
          const vh = window.innerHeight || 844;
          if (measured.top < 50 || measured.bottom > vh - 30) {
            measured.node.scrollIntoView({ block: "nearest", behavior: "smooth" });
          }
        }
        // The card stays put, so the highlight ends above it when a tall target runs underneath.
        const card = bubbleRef.current?.getBoundingClientRect();
        if (card && measured.bottom > card.top - 10 && measured.right > card.left && measured.left < card.right) {
          measured.bottom = card.top - 10;
          measured.height = Math.max(24, measured.bottom - measured.top);
        }
        setRect(measured);
      } else {
        setRect(null);
      }
    };

    const rafId = window.requestAnimationFrame(updateRect);
    const t1 = window.setTimeout(updateRect, 220);
    const t2 = window.setTimeout(updateRect, 380);
    // Unfolding reports an in-between width first, so measure once more after it settles.
    let settle;
    const onResize = () => { updateRect(); window.clearTimeout(settle); settle = window.setTimeout(updateRect, 400); };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", updateRect, true);
    return () => {
      window.clearTimeout(settle);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [open, step, current.tab, current.target, current.pad]);

  if (!open) return null;

  const isFirst = step === 0;
  const isLast = step === GUIDE_STEPS.length - 1;
  return (
    <div className="tour-root" role="dialog" aria-modal="true" aria-labelledby="tour-step-title">
      <div className="tour-blocker" />
      {rect ? (
        <div
          className="tour-spotlight"
          aria-hidden="true"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            borderRadius: current.radius ?? 14,
          }}
        />
      ) : (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.72)", zIndex: 720 }} />
      )}

      {/* Fixed place and height for every step: Next, Back and Skip never move under the finger, only the highlight does. */}
      <div ref={bubbleRef} className="tour-bubble">
        <div className="tour-bubble-body">
          <div className="tour-topbar">
            <span className="tour-step-pill">{step + 1}/{GUIDE_STEPS.length}</span>
            <button
              type="button"
              className="tour-skip-btn"
              onClick={onSkip}
              aria-label="Skip quick guide"
            >
              Skip
            </button>
          </div>

          {/* All steps share one grid cell, so the tallest text sets the height. One sentence per line. */}
          <div className="tour-texts">
            {GUIDE_STEPS.map(guideText).map((item) => item.id === current.id
              ? <div key={item.id} className="tour-text is-current">
                  <h2 tabIndex={-1} id="tour-step-title" className="tour-title">{item.title}</h2>
                  <p className="tour-desc">{guideLines(item.desc)}</p>
                </div>
              : <div key={item.id} className="tour-text" aria-hidden="true">
                  <div className="tour-title">{item.title}</div>
                  <p className="tour-desc">{guideLines(item.desc)}</p>
                </div>)}
          </div>

          <div className="tour-controls">
            <div className="tour-dots" role="group" aria-label="Guide steps">
              {GUIDE_STEPS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={idx === step}
                  aria-label={`Step ${idx + 1}: ${item.title}`}
                  className={`tour-dot ${idx === step ? "active" : ""}`}
                  onClick={() => setStep(idx)}
                />
              ))}
            </div>

            <div className="tour-btns">
              {!isFirst && (
                <button
                  type="button"
                  className="tour-back-btn"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                >
                  Back
                </button>
              )}
              <button
                type="button"
                className="tour-next-btn"
                onClick={() => (isLast ? onComplete() : setStep((s) => Math.min(GUIDE_STEPS.length - 1, s + 1)))}
              >
                {isLast ? "Finish" : "Next →"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Korean devices open the Korean help first; each version links to the other.
const SUPPORT_PAGE = GUIDE_IS_KO ? "support-ko.html" : "support.html";
// Only bundled documents are mounted. Keep the app and drawer alive beneath them.
const aboutPages = { "support.html":supportPage, "support-ko.html":supportKoPage, "privacy.html":privacyPage, "terms.html":termsPage };
// iOS 15.0-15.3 has no <dialog>: links then open the bundled page itself, which has its own way back.
const HAS_DIALOG = typeof HTMLDialogElement !== "undefined" && "showModal" in HTMLDialogElement.prototype;
function openDocument(event, push) {
  if (!HAS_DIALOG) return;
  const href = event.target.closest("a")?.getAttribute("href");
  if (!Object.prototype.hasOwnProperty.call(aboutPages, href) || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  push(href);
}

function AboutPage({ page, push, pop }) {
  const ref = useRef(null);
  const [closing, setClosing] = useState(false);
  const close = () => setClosing(true);
  const { offset, dragging, handlers } = useSwipeDismiss({
    axis:"right", onDismiss:close, canStart:e=>e.touches[0].clientX <= 32, stopPropagation:true, resetKey:page,
  });
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement;
    const main = new DOMParser().parseFromString(aboutPages[page === "watch" ? SUPPORT_PAGE : page], "text/html").querySelector("main");
    if (page === "watch") {
      const section = main.querySelector("#apple-watch");
      const title = document.createElement("h1");
      title.textContent = "Apple Watch";
      section.querySelector("h2").replaceWith(title);
      main.replaceChildren(main.querySelector(".back-nav"),section);
    }
    if (Capacitor.getPlatform() === "android") main.querySelectorAll("[data-ios]").forEach(el => el.remove());
    const back = main.querySelector(".back-nav a");
    back.textContent = "← Back";
    back.addEventListener("click", e=>{e.preventDefault(); close();});
    dialog.lang = main.ownerDocument.documentElement.lang;
    dialog.replaceChildren(main);
    dialog.setAttribute("aria-label", main.querySelector("h1").textContent);
    dialog.showModal();
    main.focus({preventScroll:true});
    return () => { dialog.close(); previous?.focus({preventScroll:true}); };
  }, [page]);
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(pop, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 245);
    return () => clearTimeout(timer);
  }, [closing, pop]);
  return <dialog className="about-page" ref={ref} onCancel={e=>{e.preventDefault(); close();}}
    onClick={e=>openDocument(e,push)} {...handlers}
    style={{ transform:closing?"translateX(100%)":`translateX(${offset}px)`, transition:dragging?"none":undefined }} />;
}

const DATE_BASIS_KEY = "aircraftTimeDateBasis";
// Read by theme.js before first paint; "auto" follows the device, unset (first install) is light.
const THEME_KEY = "aircraftTimeTheme";
// iOS: native override so the status bar text and the band above the web view match the chosen theme (SceneDelegate.swift AppearancePlugin).
const Appearance = registerPlugin("Appearance");
// iOS: the bands outside the web view (status bar, iPhone Duo's clock side) take the same shade as the page under a scrim.
// alpha and shade (grey level) are those of the scrim's CSS colour.
// sideOnly: only a band beside the page (iPhone Duo); the menu drawer would look cut off under a dark status bar.
function useNativeDim(on, alpha, shade, sideOnly = false) {
  useEffect(() => {
    if (!on || Capacitor.getPlatform() !== "ios") return;
    Appearance.dim({ alpha, shade, sideOnly }).catch(() => {});
    return () => { Appearance.dim({ alpha: 0, shade: 0 }).catch(() => {}); };
  }, [on, alpha, shade, sideOnly]);
}
// iOS only: shares the date basis, local time zone and NEF·MOI settings with the Apple Watch app.
const WatchSync = registerPlugin("WatchSync");
// iOS only: Apple's rating prompt, shown rarely (src/review-prompt.js rules). Called after a finished calculation.
const Review = registerPlugin("Review");
function readReview() { try { return JSON.parse(readStorage(REVIEW_KEY)); } catch { return null; } }
function noteAppUse() { writeStorage(REVIEW_KEY, JSON.stringify(recordUse(readReview(), Date.now()))); }
function maybeAskForReview() {
  if (Capacitor.getPlatform() !== "ios") return;
  const state = recordUse(readReview(), Date.now());
  if (!shouldAsk(state, Date.now(), APP_VERSION)) return;
  writeStorage(REVIEW_KEY, JSON.stringify({ ...state, asked: APP_VERSION }));
  setTimeout(() => Review.request().catch(() => {}), 800);
}
function SupportRowContent({ Icon, label }) {
  return (
    <>
      <span className="drawer-support-icon"><Icon size={16} /></span>
      <strong className="drawer-support-label">{label}</strong>
      <span className="drawer-support-chevron"><CaretRight size={13} weight="bold" /></span>
    </>
  );
}

function AboutList({ onSendFeedback, push }) {
  return (
    <div className="setting-group-list drawer-about-list" onClick={event=>openDocument(event,push)}>
      <a href={SUPPORT_PAGE}><SupportRowContent Icon={Question} label="Support" /></a>
      <a href="privacy.html"><SupportRowContent Icon={LockSimple} label="Privacy policy" /></a>
      <a href="terms.html"><SupportRowContent Icon={FileText} label="Terms of use" /></a>
      <button type="button" onClick={onSendFeedback}><SupportRowContent Icon={EnvelopeSimple} label="Feedback" /></button>
    </div>
  );
}

function SettingGroup({ title, value, onChange, options }) {
  return (
    <div className="setting-group" role="radiogroup" aria-label={title}>
      <div className="setting-group-title">{title}</div>
      <div className="setting-group-list">
        {options.map(o => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}>
            <span className="setting-check">{value === o.value && <Check size={16} weight="bold" />}</span>{o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function SideMenu({ open, onClose, activeTab, onSelectTab, moiLabel, moiDays, basis, setBasis, theme, setTheme, massUnit, setMassUnit, fuelType, setFuelType }) {
  const onCloseRef = useRef(onClose);
  const drawerRef = useRef(null);
  const [pages, setPages] = useState([]);
  // Apple Watch card: only when a watch is paired and Aircraft Timer is not on it yet (checked each time the menu opens).
  const [watchCard, setWatchCard] = useState(false);
  useEffect(() => {
    if (!open || Capacitor.getPlatform() !== "ios") return;
    WatchSync.status().then(s => setWatchCard(HAS_DIALOG && s.paired && !s.installed)).catch(() => setWatchCard(false));
  }, [open]);
  useNativeDim(open, 0.4, 25, true);
  const push = page => setPages(stack => {
    const previous = stack.indexOf(page);
    return previous < 0 ? [...stack, page] : stack.slice(0, previous + 1);
  });
  const pop = React.useCallback(()=>setPages(stack=>stack.slice(0,-1)), []);
  // Settings / About slide in over the menu (iOS-style push page); reset each time the menu opens.
  // subKind keeps the last page so its content stays while it slides out.
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [subKind, setSubKind] = useState("settings");
  const opener = useRef(null);
  const openSub = (kind, button) => { opener.current = button; setSubKind(kind); setSettingsOpen(true); };
  const settingsBackRef = useRef(null);
  useEffect(() => { if (open) setSettingsOpen(false); }, [open]);
  // Swipe right on the Settings page goes back to the menu. Like an iOS back swipe, the page follows the finger and the menu
  // slides back from the left with it; the DOM is moved directly (no re-render per touch) so the drag stays smooth.
  const subpageRef = useRef(null);
  const subDrag = useRef(null);
  const setSubOffset = (x, animate) => {
    const page = subpageRef.current, menu = drawerRef.current?.querySelectorAll(".drawer-header, .drawer-scroll") || [];
    const width = page.offsetWidth || 1, behind = x == null ? "" : `translateX(${-25 * (1 - x / width)}%)`;
    for (const el of [page, ...menu]) el.style.transition = animate ? "" : "none";
    page.style.transform = x == null ? "" : `translateX(${x}px)`;
    for (const el of menu) el.style.transform = behind;
  };
  const subpageTouch = {
    onTouchStart: e => {
      e.stopPropagation();
      if (e.touches.length !== 1) return subpageTouch.onTouchCancel(e);
      const t = e.touches[0];
      subDrag.current = { x: t.clientX, y: t.clientY, locked: false, vx: 0, lastX: t.clientX, lastT: e.timeStamp };
    },
    onTouchMove: e => {
      e.stopPropagation();
      const d = subDrag.current;
      if (e.touches.length !== 1) return subpageTouch.onTouchCancel(e);
      if (!d) return;
      const t = e.touches[0], dx = t.clientX - d.x, dy = t.clientY - d.y;
      if (!d.locked) {
        if ((Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) || dx < -6) { subDrag.current = null; return; }
        if (dx < 6) return;
        d.locked = true; d.x = t.clientX;  // start from here so the page does not jump by the slop
      }
      const dt = Math.max(1, e.timeStamp - d.lastT);
      d.vx = 0.8 * ((t.clientX - d.lastX) / dt) + 0.2 * d.vx;
      d.lastX = t.clientX; d.lastT = e.timeStamp;
      setSubOffset(Math.max(0, t.clientX - d.x), false);
    },
    onTouchEnd: e => {
      e.stopPropagation();
      const d = subDrag.current;
      subDrag.current = null;
      if (!d?.locked) return;
      const x = Math.max(0, d.lastX - d.x), width = subpageRef.current.offsetWidth;
      const back = d.vx > 0.35 || (x > width * 0.4 && d.vx > -0.2);
      setSubOffset(null, true);  // let the CSS transition carry it from here to open or closed
      if (back) setSettingsOpen(false);
    },
  };
  subpageTouch.onTouchCancel = e => {
    e.stopPropagation();
    if (subDrag.current?.locked) setSubOffset(null, true);
    subDrag.current = null;
  };
  useEffect(() => {
    if (settingsOpen) settingsBackRef.current?.focus({ preventScroll:true });
    else if (open) opener.current?.focus({ preventScroll:true });
    if (!open || !settingsOpen) opener.current = null;
  }, [settingsOpen, open]);

  const closeButtonRef = useRef(null);
  onCloseRef.current = onClose;
  const { offset: dragX, dragging, handlers: swipeHandlers } = useSwipeDismiss({
    axis: "left",
    onDismiss: onClose,
    resetKey: open,
  });
  // Stay mounted after `open` turns false so the drawer can slide out; unmount when the slide ends.
  const [rendered, setRendered] = useState(open);
  useEffect(() => {
    if (open) { setRendered(true); return; }
    const timer = setTimeout(() => setRendered(false), 320);
    return () => clearTimeout(timer);
  }, [open]);
  const closing = !open;

  useEffect(() => {
    if (!open) return;
    const drawer = drawerRef.current;
    const closeButton = closeButtonRef.current;
    closeButton?.focus({ preventScroll: true });
    const onKeyDown = (event) => {
      if (drawer.querySelector("dialog[open]")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        if (subpageRef.current?.classList.contains("open")) setSettingsOpen(false);
        else onCloseRef.current?.();
        return;
      }
      trapTabFocus(event, subpageRef.current?.classList.contains("open") ? subpageRef.current : drawer, "button:not([disabled]), a[href], input");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (keyboardNav) document.getElementById("open-navigation-menu")?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open && !rendered) return null;
  const sendFeedback = () => {
    const subject = encodeURIComponent("Aircraft Timer Feedback");
    // Prefilled so support can reproduce a date problem; the user sees and can edit all of it before sending.
    const ua = navigator.userAgent;
    const iosVersion = ua.match(/OS (\d+[_\d]*) like Mac OS X/)?.[1];
    const os = iosVersion ? `iOS ${iosVersion.replace(/_/g, ".")}` : ua.match(/Android [\d.]+/)?.[0] || Capacitor.getPlatform();
    const device = /iPad/.test(ua) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : "Web";
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "unknown";
    const body = encodeURIComponent(`APP VERSION: ${APP_VERSION}\nDEVICE: ${device}, ${os}\nTIME ZONE: ${zone}\nSTANDARD TIME: ${basis}\n\nFEEDBACK:\n`);
    const targetEmail = serviceConfig.feedbackEmail || "msha9163@gmail.com";
    window.location.href = `mailto:${targetEmail}?subject=${subject}&body=${body}`;
  };

  const navItems = [
    { id: "actime", label: "Calc", meta: "Time · Normal", Icon: Calculator },
    { id: "mel", label: "MEL", meta: "Category A–D", Icon: BookOpenText },
    { id: "moi", label: moiLabel, meta: moiDays == null ? "Set days" : dayCountLabel(moiDays), Icon: CalendarCheck },
    { id: "fuel", label: "Fuel", meta: "Density", Icon: Drop },
  ];

  const drawerWidth = drawerRef.current?.offsetWidth || 296;
  const scrimOpacity = Math.max(0, Math.min(1, 1 + dragX / drawerWidth));

  return (
    <div className={`menu-overlay${closing ? " is-closing" : ""}`} onTransitionEnd={event => { if (closing && event.target === drawerRef.current) setRendered(false); }}>
      <div className="menu-scrim" aria-hidden="true" onClick={onClose}
        style={!closing && dragX < 0 ? { opacity: scrimOpacity, transition: dragging ? "none" : "opacity 200ms ease" } : undefined} />
      <aside
        className={`flight-log-drawer${settingsOpen ? " sub-open" : ""}`}
        id="navigation-menu"
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        style={closing ? undefined : dragX < 0
          ? { transform: `translateX(${dragX}px)`, animation: "none", transition: dragging ? "none" : "transform 200ms cubic-bezier(.22,1,.36,1)" }
          : dragging ? { animation: "none" } : undefined}
        {...swipeHandlers}
      >
        <header className="drawer-header">
          <span className="brand-wordmark" role="img" aria-label="Aircraft Timer" style={{ height:30 }} />
          <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Close menu"><X size={20} weight="bold" /></button>
        </header>
        <div className="drawer-scroll">
          <div className="drawer-section-label">TOOL</div>
          <nav className="drawer-nav-list" aria-label="Tools">
            {navItems.map(({ id, label, meta, Icon }) => {
              const active = activeTab === id;
              const select = () => { onSelectTab?.(id); onClose(); };
              const lead = (
                <>
                  <span className="drawer-nav-icon"><Icon size={18} weight={active ? "bold" : "regular"} /></span>
                  <strong className="drawer-nav-title">{label}</strong>
                </>
              );
              return (
                <button
                  key={id}
                  type="button"
                  className={`drawer-nav-item${active ? " active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  onClick={select}
                >
                  {lead}
                  <span className="drawer-nav-meta">{meta}</span>
                </button>
              );
            })}
          </nav>
          {watchCard && <button type="button" className="watch-link" onClick={()=>push("watch")} aria-haspopup="dialog">
            <WatchPreview /><span>Apple Watch<small>Setup &amp; features</small></span><CaretRight size={15} weight="bold" />
          </button>}
          <section className="drawer-settings" aria-label="Setting and about">
            {[["settings", "Setting", GearSix], ["about", "About", Info]].map(([kind, label, Icon]) => (
              <button key={kind} type="button" className="drawer-nav-item" onClick={e=>openSub(kind, e.currentTarget)} aria-haspopup="true">
                <span className="drawer-nav-icon"><Icon size={18} /></span>
                <strong className="drawer-nav-title">{label}</strong>
                <span className="drawer-support-chevron"><CaretRight size={13} weight="bold" /></span>
              </button>
            ))}
          </section>
          <div className="drawer-footer-meta">
            <span>Aircraft Timer</span>
            <span>Version {APP_VERSION}</span>
          </div>
          {pages.map((page,i)=><AboutPage key={i} page={page} push={push} pop={pop} />)}
        </div>
        <section className={`drawer-subpage${settingsOpen ? " open" : ""}`} aria-label={subKind === "about" ? "About" : "Setting"} inert={settingsOpen ? undefined : ""}
          ref={subpageRef} {...subpageTouch}>
          <div className="drawer-subpage-bar">
            <button type="button" ref={settingsBackRef} onClick={()=>setSettingsOpen(false)}><CaretLeft size={18} weight="bold" />Back</button>
            <button type="button" onClick={onClose} aria-label="Close menu"><X size={20} weight="bold" /></button>
          </div>
          <div className="drawer-subpage-scroll">
            {subKind === "about" ? <>
              <h2>About</h2>
              <AboutList onSendFeedback={sendFeedback} push={push} />
            </> : <>
            <h2>Setting</h2>
            <SettingGroup title="Standard time" value={basis} onChange={setBasis}
              options={[{ value:"UTC", label:"UTC" }, { value:"LOCAL", label:"Local" }]} />
            <SettingGroup title="Density unit" value={massUnit} onChange={setMassUnit} options={MASS_UNIT_OPTIONS} />
            <SettingGroup title="Fuel type" value={fuelType} onChange={setFuelType} options={FUEL_TYPE_OPTIONS} />
            <SettingGroup title="Theme" value={theme} onChange={setTheme}
              options={[{ value:"light", label:"Light" }, { value:"dark", label:"Dark" }, { value:"auto", label:"Auto" }]} />
            </>}
          </div>
        </section>
      </aside>
    </div>
  );
}

function App() {
  const [tab,setTab]=useStoredState("aircraftTimeLastTab", v=>TAB_IDS.includes(v)?v:"actime"); // reopen on the last tab used
  const split = useMedia(SPLIT_QUERY);
  const [sideTab, setSideTab] = useState(() => tab==="actime" ? "mel" : tab); // the tab shown beside Calc
  const [calcMode,setCalcMode]=useStoredState("aircraftTimeCalcMode", v=>v==="time"?"time":"multi"); // default NORMAL; the last mode used is kept
  const [menuOpen,setMenuOpen]=useState(false);
  const [onboardingState, setOnboardingState] = useState(readOnboardingStateSync);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideMode, setGuideMode] = useState(null); // the guide shows TIME for one step without changing the saved mode
  const onboardingRef = useRef(onboardingState);
  onboardingRef.current = onboardingState;
  const [slideDir,setSlideDir]=useState(0);

  const [tzActive,setTzActive]=useState({UTC:true,KST:true});
  const [basis,setBasis]=useStoredState(DATE_BASIS_KEY, v=>v==="LOCAL"?"LOCAL":"UTC");
  const [massUnit,setMassUnit]=useStoredState(FUEL_MASS_UNIT_STORAGE_KEY, v=>v==="kgm3"?"kgm3":"gcm3");
  const [fuelType,setFuelType]=useStoredState("aircraftTimeFuelType", v => Object.prototype.hasOwnProperty.call(FUEL_TYPES, v) ? v : "jeta");
  const [theme,storeTheme]=useStoredState(THEME_KEY, t=>t==="auto"||t==="dark"?t:"light"); // first install: light
  const setTheme=next=>{ storeTheme(next); window.applyTheme?.(); };
  useEffect(()=>{ if (Capacitor.getPlatform()==="ios") Appearance.set({ style:theme }).catch(()=>{}); },[theme]);
  useEffect(()=>{ noteAppUse(); },[]);
  // Android Back: close the top layer, or put the app in the background (a calculation in progress stays).
  useEffect(()=>{
    if (Capacitor.getPlatform()!=="android") return;
    const sub=NativeApp.addListener("backButton",()=>{ if (!closeTopLayer()) NativeApp.minimizeApp(); });
    return ()=>{ sub.then(h=>h.remove()).catch(()=>{}); };
  },[]);
  // Long-press on the app icon: MEL, NEF·MOI or Fuel. Both platforms hand the choice over as an app URL
  // (iOS SceneDelegate.swift, Android res/xml/shortcuts.xml). It can only switch tabs.
  const openShortcut = useRef(null);
  openShortcut.current = url => {
    // t = when it was pressed (iOS). iOS reloads the page when it reclaims a background app's memory and then reports
    // the old launch URL again; a press older than a minute must not override the last tab.
    const [, id, t] = /^aircrafttimer:\/\/(mel|moi|fuel)\/?(?:\?t=(\d+))?$/.exec(url || "") || [];
    if (!id || guideOpen || (t && Date.now() - t > 60000)) return;
    switchTab(id, 0);
    // Sheets, About pages and the menu close one by one: each needs a render before the next one is on top.
    const peel = n => { if (n && closeTopLayer()) setTimeout(peel, 50, n - 1); };
    peel(20);
  };
  useEffect(()=>{
    if (!Capacitor.isNativePlatform()) return;
    const sub=NativeApp.addListener("appUrlOpen",({ url })=>openShortcut.current(url));
    NativeApp.getLaunchUrl().then(launch=>openShortcut.current(launch?.url)).catch(()=>{});
    return ()=>{ sub.then(h=>h.remove()).catch(()=>{}); };
  },[]);
  // Android draws edge-to-edge: the page paints behind the status bar, so only its icon colour needs to follow the theme (system changes too when on Auto).
  useEffect(()=>{
    if (Capacitor.getPlatform()!=="android") return;
    const sync=()=>SystemBars.setStyle({ style:document.documentElement.dataset.theme==="dark"?SystemBarsStyle.Dark:SystemBarsStyle.Light }).catch(()=>{});
    sync();
    const media=matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener?.("change",sync);
    return ()=>media.removeEventListener?.("change",sync);
  },[theme]);
  const [tzSelection,setTzSelection]=useState(getSavedTzSelection);
  const [deviceZone,setDeviceZone]=useState(deviceZoneOrUtc);
  const [,setCalendarMinute]=useState(()=>Math.floor(Date.now()/60000));
  const selectedTz = resolveLocalZone(tzSelection, deviceZone);

  useEffect(()=>{
    const refreshZone = () => {
      setDeviceZone(deviceZoneOrUtc());
      setCalendarMinute(Math.floor(Date.now()/60000));
    };
    const interval = setInterval(refreshZone, 1000);
    window.addEventListener("focus", refreshZone);
    document.addEventListener("visibilitychange", refreshZone);
    return ()=>{
      clearInterval(interval);
      window.removeEventListener("focus", refreshZone);
      document.removeEventListener("visibilitychange", refreshZone);
    };
  },[]);
  const [moiConfig,setMoiConfig]=useState(DEFAULT_CALCULATOR_SETTINGS);
  const [renamingMoi,setRenamingMoi]=useState(false);
  const [settingsReady, setSettingsReady] = useState(false);
  const editedMoi = useRef(false);
  useEffect(() => {
    let mounted = true;
    localStore.calculatorSettings.get().then(saved => {
      if (!mounted || editedMoi.current) return;
      setMoiConfig(calculatorSettings(saved));
      setSettingsReady(true);
    });
    return () => { mounted = false; };
  }, []);
  const saveMoiConfig=next=>{ const clean=calculatorSettings(next); editedMoi.current=true; setMoiConfig(clean); setSettingsReady(true); localStore.calculatorSettings.set(clean).catch(()=>{}); };
  const moiTabLabel=moiConfig.nefMoiName;
  const swipeRef = useRef({});
  // Long-press (500 ms, <=10px drift) on the NEF·MOI tab opens RENAME; the click that follows must not switch tabs.
  const pressRef = useRef({});
  const tabPress = id => id!=="moi" ? {} : {
    onPointerDown:e=>{ const p=pressRef.current; clearTimeout(p.timer); p.x=e.clientX; p.y=e.clientY; p.fired=false;
      p.timer=setTimeout(()=>{ p.fired=true; setRenamingMoi(true); },500); },
    onPointerMove:e=>{ const p=pressRef.current; if(p.timer && Math.hypot(e.clientX-p.x,e.clientY-p.y)>10){ clearTimeout(p.timer); p.timer=0; } },
    onPointerUp:()=>clearTimeout(pressRef.current.timer),
    onPointerCancel:()=>clearTimeout(pressRef.current.timer),
    // iOS would turn this touch into a click on the just-opened sheet's backdrop and close it.
    onTouchEnd:e=>{ if(pressRef.current.fired) e.preventDefault(); },
    onContextMenu:e=>e.preventDefault(),
  };
  const tzOffset = liveTz(findTz(selectedTz));
  useEffect(() => {
    if (!settingsReady || Capacitor.getPlatform() !== "ios") return;
    const sendSettings = () => WatchSync.update({ basis, tz: tzSelection, tzLabel: tzOffset.label, nefMoiDays: moiConfig.nefMoiDays ?? -1, nefMoiName: moiConfig.nefMoiName, densityUnit: massUnit, fuelType }).catch(() => {});
    sendSettings();
    const resume = () => { if (!document.hidden) sendSettings(); };
    document.addEventListener("visibilitychange", resume);
    return () => document.removeEventListener("visibilitychange", resume);
  }, [settingsReady, basis, tzSelection, tzOffset.label, moiConfig.nefMoiDays, moiConfig.nefMoiName, massUnit, fuelType]);

  useEffect(() => {
    let mounted = true;
    localStore.onboarding.get()
      .catch(() => readOnboardingStateSync())
      .then((storedOnboarding) => {
        if (!mounted) return;
        const mergedOnboarding = parseOnboardingState({
          completed: storedOnboarding.completed || onboardingRef.current.completed,
          skipped: storedOnboarding.skipped || onboardingRef.current.skipped,
          seenAccounts: [...(storedOnboarding.seenAccounts || []), ...(onboardingRef.current.seenAccounts || [])],
          updatedAt: storedOnboarding.updatedAt || onboardingRef.current.updatedAt,
        });
        setOnboardingState(mergedOnboarding);
        onboardingRef.current = mergedOnboarding;
        if (shouldTriggerFirstLaunchOnboarding(mergedOnboarding)) {
          setGuideOpen(true);
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  const dismissGuide = async ({ skipped }) => {
    setGuideOpen(false);
    setGuideMode(null);
    switchTab("actime");
    requestAnimationFrame(()=>document.querySelector(".h-tabs [aria-current]")?.focus({preventScroll:true}));
    const nextState = recordOnboardingDismissal(onboardingRef.current, { skipped });
    setOnboardingState(nextState);
    onboardingRef.current = nextState;
    await localStore.onboarding.set(nextState).catch(() => {});
  };

  useEffect(() => {
    // iOS decimal keypads have no return key; the accessory bar's Done button closes them.
    Keyboard.setAccessoryBarVisible({ isVisible: true }).catch(() => {});
  }, []);

  useEffect(()=>{
    writeStorage(TZ_MODE_STORAGE_KEY, tzSelection === "auto" ? "auto" : "manual");
    if (tzSelection !== "auto") writeStorage(TZ_STORAGE_KEY, tzSelection);
  }, [tzSelection]);

  const switchTab = (nextTab, forcedDir = null) => {
    if (nextTab === tab) return; // split: panels swap in place, only the one-page layout slides
    const cur = TAB_IDS.indexOf(tab);
    const next = TAB_IDS.indexOf(nextTab);
    setSlideDir(forcedDir ?? (next > cur ? 1 : -1));

    setTab(nextTab);
    if (nextTab !== "actime") setSideTab(nextTab);
  };

  const handleTouchStart = (e) => {
    if (e.target.closest("dialog, input, textarea, select, [data-tour=header-clocks]") || e.touches.length !== 1) {
      swipeRef.current = {};
      return;
    }
    const x = e.touches[0].clientX;
    swipeRef.current = {
      x,
      y: e.touches[0].clientY,
      fromMenuEdge: x <= MENU_EDGE_WIDTH,
    };
  };

  const handleTouchEnd = (e) => {
    const s = swipeRef.current;
    if (typeof s.x !== "number") return;
    const dx = e.changedTouches[0].clientX - s.x;
    const dy = e.changedTouches[0].clientY - s.y;
    // Horizontal swipe: movement must be wider than vertical and at least 45px.
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > SWIPE_THRESHOLD) {
      const cur = split ? 0 : TAB_IDS.indexOf(tab);
      if (split) {
        if (dx > 0 && s.fromMenuEdge) setMenuOpen(true);
      } else if (dx < 0 && cur < TAB_IDS.length - 1) {
        switchTab(TAB_IDS[cur + 1], 1);
      } else if (dx > 0 && cur > 0) {
        switchTab(TAB_IDS[cur - 1], -1);
      } else if (dx > 0 && cur === 0 && s.fromMenuEdge) {
        setMenuOpen(true);
      }
    }
    swipeRef.current = {};
  };

  return (
    <>
      <div aria-hidden="true" style={{ position:"fixed", inset:"0 0 auto", height:"env(safe-area-inset-top)", background:PAGE_BG, zIndex:100, pointerEvents:"none" }} />
      {renamingMoi && <MoiNameSheet initial={moiConfig.nefMoiName} onClose={()=>setRenamingMoi(false)}
        onSet={name=>{ saveMoiConfig({ ...moiConfig, nefMoiName:name }); setRenamingMoi(false); }} />}
      <SideMenu
        open={menuOpen}
        onClose={()=>setMenuOpen(false)}
        activeTab={split ? sideTab : tab}
        onSelectTab={(nextTab)=>switchTab(nextTab)}
        moiLabel={moiTabLabel}
        moiDays={moiConfig.nefMoiDays}
        basis={basis}
        setBasis={setBasis}
        theme={theme}
        setTheme={setTheme}
        massUnit={massUnit}
        setMassUnit={setMassUnit}
        fuelType={fuelType}
        setFuelType={setFuelType}
      />
      <AppBoundary onError={() => dismissGuide({ skipped: true })}>
      <OnboardingGuide
        open={guideOpen}
        onSwitchTab={(nextTab, mode) => { switchTab(nextTab); setGuideMode(mode || null); }}
        onSkip={() => dismissGuide({ skipped: true })}
        onComplete={() => dismissGuide({ skipped: false })}
      />
      </AppBoundary>
      <div
        className="app-shell"
        inert={menuOpen || guideOpen ? "" : undefined}
        onTouchStart={handleTouchStart}
        onTouchCancel={()=>{swipeRef.current={};}}
        onTouchEnd={handleTouchEnd}
        style={{ height:"var(--app-height, 100dvh)", paddingTop:"env(safe-area-inset-top)", paddingBottom:"env(safe-area-inset-bottom)", paddingLeft:"env(safe-area-inset-left)", paddingRight:"env(safe-area-inset-right)", background:PAGE_BG, fontFamily:"inherit", display:"flex", flexDirection:"column", overflow:"hidden", touchAction:"pan-y", transform:"translate3d(0, 0, 0)", transition:"transform 180ms ease-out", willChange:"transform" }}>
        <Header tzActive={tzActive} setTzActive={setTzActive} selectedTz={selectedTz} tzSelection={tzSelection} setTzSelection={setTzSelection} onTitleClick={()=>switchTab("actime")} onMenuClick={()=>setMenuOpen(true)} menuOpen={menuOpen} />
        <div className={split ? "tab-area is-split" : "tab-area"}>
        <div className="tab-nav" style={{ flexShrink:0, width:"100%", maxWidth:520, margin:"0 auto", padding:"12px 14px 0", boxSizing:"border-box" }}>
        <nav aria-label="Calculators" className="h-tabs" style={{ display:"flex", gap:2, background:APP_BLUE_BG, borderRadius:999, padding:3 }}>
          {(split ? SIDE_TABS : TABS).map(({id,label})=>{
            const active=(split ? sideTab : tab)===id;
            const displayLabel=id==="moi"?moiTabLabel:label;
            return (
              <button key={id} className="tab-btn" {...tabPress(id)} onClick={()=>{ if(id==="moi" && pressRef.current.fired){ pressRef.current.fired=false; return; } switchTab(id); }} aria-current={active?"page":undefined} style={{ flex:1, minWidth:0, minHeight:44, padding:"0 4px", background:active?"var(--ink-fill)":"transparent", border:"none", borderRadius:999, boxShadow:active?"0 2px 6px rgba(0,0,0,0.18)":"none", color:active?ON_FILL:TEXT_MUTED, fontWeight:active?700:500, fontSize:"clamp(14px, 4.9vw, 19px)", cursor:"pointer", transition:"background 0.15s, color 0.15s", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", fontFamily:"inherit" }}>
                {displayLabel}
              </button>
            );
          })}
        </nav>
        </div>
        {TABS.map(({id,label})=><section
          key={id} hidden={split ? !(id==="actime" || id===sideTab) : tab!==id} aria-label={id==="moi" ? moiTabLabel : label}
          className={id==="actime" ? "tab-panel calc-panel" : "tab-panel side-panel"}
          onPointerDown={event=>{
            if(event.target.closest("input, textarea, select, button, a, [contenteditable='true']"))return;
            dismissKeyboard();
          }}
          style={{ flex:"1 1 auto", minHeight:0, width:"100%", padding:id==="actime"?"14px 14px 10px":"14px 14px 20px", maxWidth:520, margin:"0 auto", overflowX:"hidden", overflowY:"auto", WebkitOverflowScrolling:"touch", animation: split || slideDir===0 ? "none" : `${slideDir>0?"tabSlideFromRight":"tabSlideFromLeft"} 180ms ease-out` }}
        >
          {id==="mel"    && <MelTab    basis={basis} tzOffset={tzOffset} />}
          {id==="fuel"   && <FuelDensityTab massUnit={massUnit} fuelType={fuelType} />}
          {id==="moi"    && <MoiNefTab basis={basis} tzOffset={tzOffset} config={moiConfig} onConfigChange={saveMoiConfig} />}
          {id==="actime" && <AcTimeTab active={(split || tab==="actime") && !menuOpen && !guideOpen} mode={guideMode || calcMode} onModeChange={setCalcMode} />}
        </section>)}
        </div>
      </div>
    </>
  );
}
class AppBoundary extends React.Component {
  state = { failed:false };
  static getDerivedStateFromError() { return { failed:true }; }
  componentDidCatch() { this.props.onError?.(); }
  render() {
    if (this.state.failed && this.props.onError) return null; // an optional part (the guide): leave it out, keep the app
    if (this.state.failed) return <div role="alert" style={{padding:28,background:PAGE_BG,color:TEXT_BLACK,height:"100%"}}><h1>Aircraft Timer</h1><p>Unable to display this screen. Your saved data has not been cleared.</p><button onClick={()=>location.reload()}>Retry / 다시 시도</button></div>;
    return this.props.children;
  }
}
const root = createRoot(document.getElementById('root'));
root.render(<AppBoundary><App /></AppBoundary>);
