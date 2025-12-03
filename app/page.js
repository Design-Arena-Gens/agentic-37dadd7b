"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { nanoid } from "nanoid";
import clsx from "clsx";

function MoonIcon({ size = 18, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function BellIcon({ size = 18, color = "currentColor" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M13.73 21a2 2 0 01-3.46 0" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function CamelLogo({ size = 40 }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path fill="#a16207" d="M8 44c0-6 6-10 12-10h6l6-8 6 8h6c6 0 12 4 12 10v6H8v-6z"/>
      <circle cx="32" cy="20" r="5" fill="#a16207"/>
      <circle cx="24" cy="24" r="4" fill="#b7791f"/>
      <circle cx="40" cy="24" r="4" fill="#b7791f"/>
    </svg>
  );
}

function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    if (typeof window === "undefined") return initialValue;
    try {
      const stored = window.localStorage.getItem(key);
      return stored ? JSON.parse(stored) : initialValue;
    } catch {
      return initialValue;
    }
  });
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch { /* ignore */ }
  }, [key, value]);
  return [value, setValue];
}

function highlight(text, query) {
  if (!query) return text;
  const q = query.trim();
  if (!q) return text;
  const parts = String(text).split(new RegExp(`(${q.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')})`, "gi"));
  return parts.map((part, i) =>
    part.toLowerCase() === q.toLowerCase() ? <span key={i} className="highlight">{part}</span> : part
  );
}

const DEFAULT_PRICE_OPTIONS = [30000, 40000];
const ALARM_THRESHOLD_KG = 30000; // triggers when net weight exceeds this

export default function Page() {
  const [search, setSearch] = useState("");
  const [items, setItems] = useLocalStorage("camel-items", []);
  const [editingId, setEditingId] = useState(null);
  const [alarmEnabled, setAlarmEnabled] = useLocalStorage("alarm-enabled", true);
  const [blink, setBlink] = useState(false);
  const audioRef = useRef(null);

  useEffect(() => {
    audioRef.current = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABYzAAACABYAAAABAAAAgGZmZmY=");
  }, []);

  useEffect(() => {
    if (!alarmEnabled) return;
    const anyOver = items.some((it) => Number(it.sofVazin || 0) >= ALARM_THRESHOLD_KG);
    if (anyOver) {
      setBlink(true);
      try { audioRef.current && audioRef.current.play().catch(() => {}); } catch {}
    } else {
      setBlink(false);
    }
  }, [items, alarmEnabled]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((it) =>
      Object.values(it).some((v) => String(v ?? "").toLowerCase().includes(q))
    );
  }, [items, search]);

  function upsertItem(next) {
    setItems((prev) => {
      const exists = prev.some((p) => p.id === next.id);
      const list = exists ? prev.map((p) => (p.id === next.id ? next : p)) : [{ ...next }, ...prev];
      return list;
    });
    setEditingId(null);
  }
  function removeItem(id) {
    setItems((prev) => prev.filter((p) => p.id !== id));
  }
  function onPrint() {
    window.print();
  }
  function onReload() {
    window.location.reload();
  }

  return (
    <div className="backdrop">
      <div className="container">
        <div className="topbar">
          <div className="brand">
            <CamelLogo />
            <div className="pill">Camel Caravan Weighbridge</div>
          </div>
          <div className="search" role="search">
            <MoonIcon />
            <input
              placeholder="Search (Plate, Date, Price, ...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="actions">
            <button className="button ghost icon" onClick={() => setAlarmEnabled((v) => !v)} title="Toggle alarm">
              <span className={clsx("alarm", blink && alarmEnabled && "blink")}>
                <BellIcon />
                <span>{alarmEnabled ? "Alarm On" : "Alarm Off"}</span>
              </span>
            </button>
            <button className="button secondary" onClick={onReload}>Reload</button>
            <button className="button" onClick={onPrint}>Print</button>
          </div>
        </div>

        <div className="card" style={{ marginTop: 8, marginBottom: 16 }}>
          <EntryForm
            key={editingId || "create"}
            initial={editingId ? items.find((it) => it.id === editingId) : null}
            onCancel={() => setEditingId(null)}
            onSubmit={upsertItem}
          />
        </div>

        <div className="card">
          <DataTable
            items={filtered}
            query={search}
            onEdit={(id) => setEditingId(id)}
            onDelete={removeItem}
          />
          {filtered.length === 0 && (
            <div className="muted" style={{ padding: 12 }}>
              No results. Try adjusting your search.
            </div>
          )}
        </div>

        <div className="footer">? {new Date().getFullYear()} Camel Caravan</div>
      </div>
    </div>
  );
}

function EntryForm({ initial, onSubmit, onCancel }) {
  const [id] = useState(initial?.id || nanoid(12));
  const [plate, setPlate] = useState(initial?.plate || "");
  const [yukBilan, setYukBilan] = useState(initial?.yukBilan || "");
  const [yuksiz, setYuksiz] = useState(initial?.yuksiz || "");
  const [date, setDate] = useState(initial?.date || format(new Date(), "yyyy-MM-dd"));
  const [price, setPrice] = useState(initial?.price || DEFAULT_PRICE_OPTIONS[0]);
  const [checkNo, setCheckNo] = useState(initial?.checkNo || "");

  const sofVazin = useMemo(() => {
    const loaded = Number(yukBilan || 0);
    const empty = Number(yuksiz || 0);
    const net = loaded - empty;
    return Number.isFinite(net) ? Math.max(0, Math.round(net)) : 0;
  }, [yukBilan, yuksiz]);

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit({
      id,
      plate: plate.trim(),
      yukBilan: Number(yukBilan || 0),
      yuksiz: Number(yuksiz || 0),
      sofVazin,
      date,
      price: Number(price),
      checkNo: checkNo.trim(),
      createdAt: Date.now(),
    });
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid">
        <div className="field">
          <label>Plate Number</label>
          <input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="ABC 123" required />
        </div>
        <div className="field">
          <label>Yuk bilan (Kg)</label>
          <input type="number" inputMode="numeric" value={yukBilan} onChange={(e) => setYukBilan(e.target.value)} placeholder="e.g. 52000" required />
        </div>
        <div className="field">
          <label>Yuksiz (Kg)</label>
          <input type="number" inputMode="numeric" value={yuksiz} onChange={(e) => setYuksiz(e.target.value)} placeholder="e.g. 18000" required />
        </div>
        <div className="field">
          <label>Sof Vazin (Kg)</label>
          <input value={sofVazin} readOnly />
        </div>
        <div className="field">
          <label>Sana (Date)</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div className="field">
          <label>Price (Summa)</label>
          <select value={price} onChange={(e) => setPrice(e.target.value)}>
            {DEFAULT_PRICE_OPTIONS.map((p) => (
              <option key={p} value={p}>{p.toLocaleString()}</option>
            ))}
            <option value="custom">Custom?</option>
          </select>
          {String(price) === "custom" && (
            <input
              style={{ marginTop: 6 }}
              type="number"
              placeholder="Enter custom price"
              onChange={(e) => setPrice(Number(e.target.value || 0))}
            />
          )}
        </div>
        <div className="field">
          <label>Check Number</label>
          <input value={checkNo} onChange={(e) => setCheckNo(e.target.value)} placeholder="e.g. CHK-00123" />
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button className="button" type="submit">{initial ? "Save Changes" : "Add"}</button>
        {initial && <button className="button secondary" type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function DataTable({ items, query, onEdit, onDelete }) {
  return (
    <div style={{ overflow: "auto" }}>
      <table className="table">
        <thead>
          <tr>
            <th>Plate_Number</th>
            <th>Yuk_bilan</th>
            <th>Sana (Date)</th>
            <th>Yuksiz</th>
            <th>Sof_Vazin</th>
            <th>Price</th>
            <th>Check No</th>
            <th style={{ width: 160 }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.id}>
              <td>{highlight(it.plate, query)}</td>
              <td>{highlight(it.yukBilan, query)}</td>
              <td>{highlight(it.date, query)}</td>
              <td>{highlight(it.yuksiz, query)}</td>
              <td>
                <span style={{ color: Number(it.sofVazin) >= ALARM_THRESHOLD_KG ? "var(--danger)" : "inherit", fontWeight: Number(it.sofVazin) >= ALARM_THRESHOLD_KG ? 700 : 400 }}>
                  {highlight(it.sofVazin, query)}
                </span>
              </td>
              <td>{highlight(Number(it.price).toLocaleString(), query)}</td>
              <td>{highlight(it.checkNo || "-", query)}</td>
              <td>
                <div className="actions">
                  <button className="button ghost" onClick={() => onEdit(it.id)}>Edit</button>
                  <button className="button danger" onClick={() => onDelete(it.id)}>Delete</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

