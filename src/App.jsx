import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  History,
  Home,
  LineChart,
  PlusCircle,
  Settings,
  Trash2,
  Copy,
  Scale,
  Save,
  Moon,
  Target,
  Pencil,
  Upload,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart as RLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

const STORAGE_KEY = "nutrition-tracker-prototype-v1";

const mealTags = [
  "Breakfast",
  "Lunch",
  "Dinner",
  "Snack",
  "Pre-workout",
  "Post-workout",
];

const defaultState = {
  settings: {
    calorieTarget: 2300,
    proteinTarget: 170,
    carbTarget: 220,
    fatTarget: 75,
    weightGoal: 185,
    darkMode: true,
  },
  entries: [],
  weights: [],
  recentFoods: ["Carrots + hummus", "Protein shake", "Chicken + rice", "Greek yogurt"],
};

const todayKey = () => new Date().toISOString().slice(0, 10);
const formatDate = (d) => new Date(d + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });
const formatTime = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const clamp = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);

function estimateFromNote(note) {
  const text = note.toLowerCase();
  if (!text.trim()) return { calories: 350, protein: 25, carbs: 30, fat: 12, fiber: 4, confidence: "Low" };
  if (text.includes("carrots") && text.includes("hummus")) {
    return { calories: 125, protein: 3, carbs: 14, fat: 6, fiber: 5, confidence: "Medium" };
  }
  if (text.includes("protein shake") || text.includes("shake")) {
    return { calories: 180, protein: 30, carbs: 6, fat: 4, fiber: 1, confidence: "Medium" };
  }
  if (text.includes("chicken") && text.includes("rice")) {
    return { calories: 520, protein: 42, carbs: 48, fat: 14, fiber: 2, confidence: "Medium" };
  }
  if (text.includes("greek yogurt")) {
    return { calories: 140, protein: 17, carbs: 8, fat: 3, fiber: 0, confidence: "Medium" };
  }
  if (text.includes("burger")) {
    return { calories: 650, protein: 32, carbs: 42, fat: 38, fiber: 2, confidence: "Low" };
  }
  if (text.includes("salad")) {
    return { calories: 280, protein: 14, carbs: 18, fat: 16, fiber: 5, confidence: "Low" };
  }
  return { calories: 350, protein: 20, carbs: 30, fat: 12, fiber: 3, confidence: "Low" };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    return { ...defaultState, ...JSON.parse(raw) };
  } catch {
    return defaultState;
  }
}

function StatCard({ label, value, subvalue, accent }) {
  return (
    <div className={`rounded-3xl border border-white/10 bg-white/5 p-4 shadow-lg ${accent || ""}`}>
      <div className="text-xs uppercase tracking-[0.2em] text-zinc-400">{label}</div>
      <div className="mt-2 text-3xl font-semibold text-white">{value}</div>
      {subvalue ? <div className="mt-1 text-sm text-zinc-400">{subvalue}</div> : null}
    </div>
  );
}

function ProgressBar({ label, value, target, unit = "g" }) {
  const pct = Math.min(100, Math.round((value / Math.max(target, 1)) * 100));
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
      <div className="mb-2 flex items-center justify-between text-sm text-zinc-300">
        <span>{label}</span>
        <span>{value}{unit} / {target}{unit}</span>
      </div>
      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full rounded-full bg-white/80" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function EmptyState({ title, body }) {
  return (
    <div className="rounded-3xl border border-dashed border-white/15 bg-white/[0.03] p-8 text-center text-zinc-400">
      <div className="text-lg font-medium text-zinc-200">{title}</div>
      <div className="mt-2 text-sm leading-6">{body}</div>
    </div>
  );
}

export default function NutritionTrackerPrototype() {
  const [app, setApp] = useState(defaultState);
  const [tab, setTab] = useState("home");
  const [selectedDate, setSelectedDate] = useState(todayKey());
  const [editingId, setEditingId] = useState(null);
  const fileRef = useRef(null);

  const [form, setForm] = useState({
    image: "",
    note: "",
    tag: "Snack",
    timestamp: new Date().toISOString(),
    calories: 125,
    protein: 3,
    carbs: 14,
    fat: 6,
    fiber: 5,
    confidence: "Medium",
  });

  useEffect(() => {
    const loaded = loadState();
    setApp(loaded);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(app));
  }, [app]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", app.settings.darkMode);
  }, [app.settings.darkMode]);

  const entriesForSelectedDate = useMemo(() => {
    return app.entries
      .filter((e) => e.date === selectedDate)
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  }, [app.entries, selectedDate]);

  const totalsForSelectedDate = useMemo(() => {
    return entriesForSelectedDate.reduce(
      (acc, e) => ({
        calories: acc.calories + clamp(e.calories),
        protein: acc.protein + clamp(e.protein),
        carbs: acc.carbs + clamp(e.carbs),
        fat: acc.fat + clamp(e.fat),
        fiber: acc.fiber + clamp(e.fiber),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
    );
  }, [entriesForSelectedDate]);

  const trendData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayEntries = app.entries.filter((e) => e.date === key);
      const calories = dayEntries.reduce((s, e) => s + clamp(e.calories), 0);
      const protein = dayEntries.reduce((s, e) => s + clamp(e.protein), 0);
      const weight = app.weights.find((w) => w.date === key)?.weight ?? null;
      days.push({ date: formatDate(key), calories, protein, weight });
    }
    return days;
  }, [app.entries, app.weights]);

  const weeklyAverages = useMemo(() => {
    const values = trendData.filter((d) => d.calories > 0 || d.protein > 0 || d.weight !== null);
    const avg = (arr, key) => {
      const nums = arr.map((x) => x[key]).filter((v) => typeof v === "number" && !Number.isNaN(v));
      if (!nums.length) return 0;
      return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
    };
    return {
      calories: avg(values, "calories"),
      protein: avg(values, "protein"),
      weight: avg(values.filter((v) => v.weight !== null), "weight"),
    };
  }, [trendData]);

  const recentFoods = app.recentFoods.slice(0, 6);

  function resetForm() {
    setEditingId(null);
    setForm({
      image: "",
      note: "",
      tag: "Snack",
      timestamp: new Date().toISOString(),
      calories: 125,
      protein: 3,
      carbs: 14,
      fat: 6,
      fiber: 5,
      confidence: "Medium",
    });
  }

  function saveEntry() {
    const date = form.timestamp.slice(0, 10);
    const payload = {
      id: editingId || crypto.randomUUID(),
      date,
      ...form,
      calories: clamp(form.calories),
      protein: clamp(form.protein),
      carbs: clamp(form.carbs),
      fat: clamp(form.fat),
      fiber: clamp(form.fiber),
    };

    setApp((prev) => {
      const entries = editingId
        ? prev.entries.map((e) => (e.id === editingId ? payload : e))
        : [payload, ...prev.entries];

      const nextRecent = form.note.trim()
        ? [form.note.trim(), ...prev.recentFoods.filter((r) => r.toLowerCase() !== form.note.trim().toLowerCase())].slice(0, 12)
        : prev.recentFoods;

      return { ...prev, entries, recentFoods: nextRecent };
    });

    setSelectedDate(date);
    setTab("home");
    resetForm();
  }

  function editEntry(entry) {
    setEditingId(entry.id);
    setForm({
      image: entry.image || "",
      note: entry.note || "",
      tag: entry.tag || "Snack",
      timestamp: entry.timestamp,
      calories: entry.calories,
      protein: entry.protein,
      carbs: entry.carbs,
      fat: entry.fat,
      fiber: entry.fiber,
      confidence: entry.confidence || "Manual",
    });
    setTab("add");
  }

  function duplicateEntry(entry) {
    const timestamp = new Date().toISOString();
    const duplicate = { ...entry, id: crypto.randomUUID(), timestamp, date: timestamp.slice(0, 10) };
    setApp((prev) => ({ ...prev, entries: [duplicate, ...prev.entries] }));
    setSelectedDate(todayKey());
  }

  function deleteEntry(id) {
    setApp((prev) => ({ ...prev, entries: prev.entries.filter((e) => e.id !== id) }));
  }

  function addWeight(weight) {
    const date = selectedDate;
    setApp((prev) => {
      const existing = prev.weights.find((w) => w.date === date);
      const weights = existing
        ? prev.weights.map((w) => (w.date === date ? { ...w, weight: clamp(weight) } : w))
        : [...prev.weights, { date, weight: clamp(weight) }];
      return { ...prev, weights };
    });
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(app, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nutrition-tracker-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function shiftDay(direction) {
    const d = new Date(selectedDate + "T12:00:00");
    d.setDate(d.getDate() + direction);
    setSelectedDate(d.toISOString().slice(0, 10));
  }

  const navItems = [
    { key: "home", label: "Home", icon: Home },
    { key: "add", label: "Add", icon: PlusCircle },
    { key: "history", label: "History", icon: History },
    { key: "trends", label: "Trends", icon: LineChart },
    { key: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#09090b] text-white">
      <div className="mx-auto max-w-md px-4 pb-28 pt-6">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.25em] text-zinc-400">
              <Moon className="h-3.5 w-3.5" /> Dark mode default
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">Nutrition Tracker</h1>
            <p className="mt-2 text-sm leading-6 text-zinc-400">
              Photo-first food logging with editable macros, daily totals, weight tracking, and weekly trends.
            </p>
          </div>
          <button
            onClick={() => setTab("add")}
            className="rounded-2xl border border-white/10 bg-white/10 p-3 hover:bg-white/15"
          >
            <Camera className="h-5 w-5" />
          </button>
        </div>

        {tab === "home" && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="flex items-center justify-between rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <button onClick={() => shiftDay(-1)} className="rounded-xl bg-white/5 p-2"><ChevronLeft className="h-4 w-4" /></button>
              <div className="text-center">
                <div className="text-sm text-zinc-400">Selected day</div>
                <div className="text-lg font-medium">{formatDate(selectedDate)}</div>
              </div>
              <button onClick={() => shiftDay(1)} className="rounded-xl bg-white/5 p-2"><ChevronRight className="h-4 w-4" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <StatCard label="Calories" value={Math.round(totalsForSelectedDate.calories)} subvalue={`${Math.max(0, app.settings.calorieTarget - totalsForSelectedDate.calories)} remaining`} />
              <StatCard label="Protein" value={`${Math.round(totalsForSelectedDate.protein)}g`} subvalue={`${Math.max(0, app.settings.proteinTarget - totalsForSelectedDate.protein)}g to target`} accent="ring-1 ring-white/20" />
            </div>

            <div className="space-y-3 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center gap-2 text-lg font-medium"><Target className="h-4 w-4" /> Daily targets</div>
              <ProgressBar label="Protein" value={Math.round(totalsForSelectedDate.protein)} target={app.settings.proteinTarget} />
              <ProgressBar label="Carbs" value={Math.round(totalsForSelectedDate.carbs)} target={app.settings.carbTarget} />
              <ProgressBar label="Fat" value={Math.round(totalsForSelectedDate.fat)} target={app.settings.fatTarget} />
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-lg font-medium">Today’s meals</div>
                <button onClick={() => setTab("add")} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm">Add meal</button>
              </div>
              <div className="space-y-3">
                {entriesForSelectedDate.length ? entriesForSelectedDate.slice(0, 3).map((entry) => (
                  <div key={entry.id} className="flex gap-3 rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-white/5">
                      {entry.image ? <img src={entry.image} alt={entry.note} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-zinc-500"><Camera className="h-5 w-5" /></div>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="truncate font-medium">{entry.note || "Untitled meal"}</div>
                        <div className="text-xs text-zinc-500">{formatTime(entry.timestamp)}</div>
                      </div>
                      <div className="mt-1 text-sm text-zinc-400">{entry.tag} · {entry.calories} cal · {entry.protein}P / {entry.carbs}C / {entry.fat}F</div>
                    </div>
                  </div>
                )) : <EmptyState title="No meals logged yet" body="Start with a photo, add a note if you want, and save your first meal for the day." />}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-3 flex items-center gap-2 text-lg font-medium"><Scale className="h-4 w-4" /> Weight log</div>
              <WeightEntry selectedDate={selectedDate} existing={app.weights.find((w) => w.date === selectedDate)?.weight || ""} onSave={addWeight} />
            </div>
          </motion.div>
        )}

        {tab === "add" && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-4 flex items-center justify-between">
                <div className="text-lg font-medium">{editingId ? "Edit meal" : "Add meal"}</div>
                {editingId ? <button onClick={resetForm} className="text-sm text-zinc-400">Cancel edit</button> : null}
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => setForm((prev) => ({ ...prev, image: String(reader.result || "") }));
                  reader.readAsDataURL(file);
                }}
              />

              <button onClick={() => fileRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-3xl border border-dashed border-white/20 bg-black/20 p-6 text-zinc-300 hover:bg-black/30">
                <Upload className="h-5 w-5" /> Upload food photo
              </button>

              {form.image ? <img src={form.image} alt="Meal preview" className="mt-4 h-48 w-full rounded-3xl object-cover" /> : null}

              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-2 block text-sm text-zinc-400">Meal note</label>
                  <textarea
                    value={form.note}
                    onChange={(e) => setForm((prev) => ({ ...prev, note: e.target.value }))}
                    placeholder="Example: Kirkland hummus + baby carrots, about 2.5 tbsp"
                    className="min-h-[90px] w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none placeholder:text-zinc-500"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm text-zinc-400">Meal tag</label>
                  <div className="grid grid-cols-3 gap-2">
                    {mealTags.map((tag) => (
                      <button
                        key={tag}
                        onClick={() => setForm((prev) => ({ ...prev, tag }))}
                        className={`rounded-2xl px-3 py-2 text-sm ${form.tag === tag ? "bg-white text-black" : "border border-white/10 bg-white/5 text-zinc-300"}`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-sm text-zinc-400">Timestamp</label>
                  <input
                    type="datetime-local"
                    value={form.timestamp.slice(0, 16)}
                    onChange={(e) => setForm((prev) => ({ ...prev, timestamp: new Date(e.target.value).toISOString() }))}
                    className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none"
                  />
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="text-sm font-medium">Auto estimate</div>
                    <button
                      onClick={() => setForm((prev) => ({ ...prev, ...estimateFromNote(prev.note) }))}
                      className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm"
                    >
                      Estimate from note
                    </button>
                  </div>
                  <div className="text-xs text-zinc-500">Hybrid workflow: use this as a quick estimate, then refine with ChatGPT if needed.</div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    ["Calories", "calories"],
                    ["Protein", "protein"],
                    ["Carbs", "carbs"],
                    ["Fat", "fat"],
                    ["Fiber", "fiber"],
                  ].map(([label, key]) => (
                    <div key={key}>
                      <label className="mb-2 block text-sm text-zinc-400">{label}</label>
                      <input
                        type="number"
                        value={form[key]}
                        onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                        className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none"
                      />
                    </div>
                  ))}
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                  <div className="mb-2 text-sm text-zinc-400">Quick portion tweaks</div>
                  <div className="grid grid-cols-3 gap-2">
                    <QuickAdjustButton label="Small" onClick={() => scaleMacros(setForm, 0.8)} />
                    <QuickAdjustButton label="Medium" onClick={() => scaleMacros(setForm, 1.0)} />
                    <QuickAdjustButton label="Large" onClick={() => scaleMacros(setForm, 1.3)} />
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-3">
                  <div className="mb-2 text-sm text-zinc-400">Recent foods</div>
                  <div className="flex flex-wrap gap-2">
                    {recentFoods.map((food) => (
                      <button
                        key={food}
                        onClick={() => setForm((prev) => ({ ...prev, note: food, ...estimateFromNote(food) }))}
                        className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-300"
                      >
                        {food}
                      </button>
                    ))}
                  </div>
                </div>

                <button onClick={saveEntry} className="flex w-full items-center justify-center gap-2 rounded-3xl bg-white px-4 py-3 font-medium text-black">
                  <Save className="h-4 w-4" /> Save meal
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {tab === "history" && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-lg font-medium">Meal history</div>
                <div className="text-sm text-zinc-500">{app.entries.length} total entries</div>
              </div>
              <div className="space-y-3">
                {app.entries.length ? app.entries
                  .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
                  .map((entry) => (
                    <div key={entry.id} className="rounded-3xl border border-white/10 bg-black/20 p-3">
                      <div className="flex gap-3">
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-white/5">
                          {entry.image ? <img src={entry.image} alt={entry.note} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-zinc-500"><Camera className="h-5 w-5" /></div>}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="font-medium text-white">{entry.note || "Untitled meal"}</div>
                              <div className="mt-1 text-sm text-zinc-400">{formatDate(entry.date)} · {formatTime(entry.timestamp)} · {entry.tag}</div>
                              <div className="mt-2 text-sm text-zinc-300">{entry.calories} cal · {entry.protein}P / {entry.carbs}C / {entry.fat}F · {entry.fiber} fiber</div>
                            </div>
                            <div className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-xs text-zinc-400">{entry.confidence || "Manual"}</div>
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <IconButton icon={Pencil} label="Edit" onClick={() => editEntry(entry)} />
                        <IconButton icon={Copy} label="Repeat" onClick={() => duplicateEntry(entry)} />
                        <IconButton icon={Trash2} label="Delete" onClick={() => deleteEntry(entry.id)} danger />
                      </div>
                    </div>
                  )) : <EmptyState title="No history yet" body="Once you log meals, they will appear here with photo thumbnails and one-tap actions." />}
              </div>
            </div>
          </motion.div>
        )}

        {tab === "trends" && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <StatCard label="7-day cal" value={weeklyAverages.calories || 0} />
              <StatCard label="7-day protein" value={`${weeklyAverages.protein || 0}g`} />
              <StatCard label="Avg weight" value={weeklyAverages.weight || "—"} subvalue={weeklyAverages.weight ? "lb" : "Log weight to start"} />
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-3 text-lg font-medium">Calories trend</div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <RLineChart data={trendData}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "#a1a1aa", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#a1a1aa", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: "#18181b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16 }} />
                    <Line type="monotone" dataKey="calories" stroke="currentColor" strokeWidth={3} dot={{ r: 4 }} />
                  </RLineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-3 text-lg font-medium">Protein trend</div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <RLineChart data={trendData}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "#a1a1aa", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#a1a1aa", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: "#18181b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16 }} />
                    <Line type="monotone" dataKey="protein" stroke="currentColor" strokeWidth={3} dot={{ r: 4 }} />
                  </RLineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-3 text-lg font-medium">Weight trend</div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <RLineChart data={trendData.filter((d) => d.weight !== null)}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: "#a1a1aa", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: "#a1a1aa", fontSize: 12 }} domain={["dataMin - 1", "dataMax + 1"]} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: "#18181b", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 16 }} />
                    <Line type="monotone" dataKey="weight" stroke="currentColor" strokeWidth={3} dot={{ r: 4 }} />
                  </RLineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </motion.div>
        )}

        {tab === "settings" && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <div className="mb-4 text-lg font-medium">Goals & settings</div>
              <div className="grid grid-cols-2 gap-3">
                <SettingNumber label="Calorie target" value={app.settings.calorieTarget} onChange={(v) => setApp((prev) => ({ ...prev, settings: { ...prev.settings, calorieTarget: clamp(v) } }))} />
                <SettingNumber label="Protein target" value={app.settings.proteinTarget} onChange={(v) => setApp((prev) => ({ ...prev, settings: { ...prev.settings, proteinTarget: clamp(v) } }))} />
                <SettingNumber label="Carb target" value={app.settings.carbTarget} onChange={(v) => setApp((prev) => ({ ...prev, settings: { ...prev.settings, carbTarget: clamp(v) } }))} />
                <SettingNumber label="Fat target" value={app.settings.fatTarget} onChange={(v) => setApp((prev) => ({ ...prev, settings: { ...prev.settings, fatTarget: clamp(v) } }))} />
                <SettingNumber label="Weight goal" value={app.settings.weightGoal} onChange={(v) => setApp((prev) => ({ ...prev, settings: { ...prev.settings, weightGoal: clamp(v) } }))} />
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">Dark mode</div>
                    <div className="text-sm text-zinc-400">Default appearance for the app</div>
                  </div>
                  <button
                    onClick={() => setApp((prev) => ({ ...prev, settings: { ...prev.settings, darkMode: !prev.settings.darkMode } }))}
                    className={`h-7 w-12 rounded-full p-1 transition ${app.settings.darkMode ? "bg-white" : "bg-zinc-700"}`}
                  >
                    <div className={`h-5 w-5 rounded-full transition ${app.settings.darkMode ? "translate-x-5 bg-black" : "translate-x-0 bg-white"}`} />
                  </button>
                </div>
              </div>

              <button onClick={exportData} className="mt-4 w-full rounded-3xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium">
                Export data
              </button>
            </div>
          </motion.div>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 mx-auto max-w-md border-t border-white/10 bg-[#09090b]/95 px-3 py-3 backdrop-blur">
        <div className="grid grid-cols-5 gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={`flex flex-col items-center gap-1 rounded-2xl px-2 py-2 text-xs ${active ? "bg-white text-black" : "text-zinc-400 hover:bg-white/5"}`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function QuickAdjustButton({ label, onClick }) {
  return <button onClick={onClick} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-300">{label}</button>;
}

function scaleMacros(setForm, factor) {
  setForm((prev) => ({
    ...prev,
    calories: Math.round(clamp(prev.calories) * factor),
    protein: Math.round(clamp(prev.protein) * factor),
    carbs: Math.round(clamp(prev.carbs) * factor),
    fat: Math.round(clamp(prev.fat) * factor),
    fiber: Math.round(clamp(prev.fiber) * factor),
    confidence: "Adjusted",
  }));
}

function IconButton({ icon: Icon, label, onClick, danger }) {
  return (
    <button onClick={onClick} className={`inline-flex items-center gap-2 rounded-2xl border px-3 py-2 text-sm ${danger ? "border-red-500/20 bg-red-500/10 text-red-200" : "border-white/10 bg-white/5 text-zinc-300"}`}>
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

function SettingNumber({ label, value, onChange }) {
  return (
    <div>
      <label className="mb-2 block text-sm text-zinc-400">{label}</label>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none"
      />
    </div>
  );
}

function WeightEntry({ selectedDate, existing, onSave }) {
  const [weight, setWeight] = useState(existing || "");
  useEffect(() => {
    setWeight(existing || "");
  }, [existing, selectedDate]);

  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        step="0.1"
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        placeholder="193.0"
        className="flex-1 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm outline-none"
      />
      <button onClick={() => onSave(weight)} className="rounded-2xl bg-white px-4 py-3 text-sm font-medium text-black">Save</button>
    </div>
  );
}