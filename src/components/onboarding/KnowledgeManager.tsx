"use client";

import { useCallback, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, FileText, Globe, Loader2, Pencil, Plus, Trash2, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendJson, useApi } from "@/hooks/use-api";
import { cn } from "@/lib/utils";

const CATEGORIES = ["SERVICE", "PRICING", "FAQ", "POLICY", "HOURS", "OTHER"] as const;
const CAT_LABEL: Record<string, string> = { SERVICE: "Service", PRICING: "Pricing", FAQ: "FAQ", POLICY: "Policy", HOURS: "Hours", OTHER: "Other" };
type Item = { id: string; category: string; title: string; content: string; enabled: boolean };
type Fact = { category: string; title: string; content: string };

const inputCls = "w-full rounded-lg border border-input bg-zinc-950 px-3 py-2 text-sm placeholder:text-zinc-600 focus-visible:outline-2 focus-visible:outline-ring";

export function KnowledgeManager() {
  const { data, error, loading, setData } = useApi<{ items: Item[] }>("/api/knowledge");
  const items = data?.items ?? [];
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<null | "scrape" | "upload">(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<{ source: "WEBSITE" | "FILE"; ref: string; facts: (Fact & { keep: boolean })[] } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const scrape = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setBusy("scrape"); setNotice(null);
    try {
      const r = await sendJson<{ url: string; facts: Fact[]; method: string }>("/api/knowledge/scrape", "POST", { url });
      setSuggested({ source: "WEBSITE", ref: r.url, facts: r.facts.map((f) => ({ ...f, keep: true })) });
      if (r.method === "basic") setNotice("AI summarizing isn't connected, so these are plain excerpts. Review them before adding.");
    } catch (err) { setNotice(err instanceof Error ? err.message : "Couldn't read that page."); }
    finally { setBusy(null); }
  };

  const upload = useCallback(async (file: File) => {
    setBusy("upload"); setNotice(null);
    try {
      const form = new FormData(); form.set("file", file);
      const res = await fetch("/api/knowledge/upload", { method: "POST", body: form });
      const out = await res.json().catch(() => null);
      if (!res.ok) throw new Error(out?.error ?? "Couldn't read that file.");
      setSuggested({ source: "FILE", ref: out.fileName, facts: (out.facts as Fact[]).map((f) => ({ ...f, keep: true })) });
      if (out.method === "basic") setNotice("AI summarizing isn't connected, so these are plain excerpts. Review them before adding.");
    } catch (err) { setNotice(err instanceof Error ? err.message : "Couldn't read that file."); }
    finally { setBusy(null); }
  }, []);

  const confirm = async () => {
    if (!suggested) return;
    const chosen = suggested.facts.filter((f) => f.keep).map((f) => ({ category: f.category, title: f.title, content: f.content, source: suggested.source, sourceRef: suggested.ref }));
    if (!chosen.length) { setSuggested(null); return; }
    try {
      const r = await sendJson<{ items: Item[] }>("/api/knowledge", "POST", { items: chosen });
      setData(r); setSuggested(null); setUrl("");
    } catch (err) { setNotice(err instanceof Error ? err.message : "Couldn't save."); }
  };

  const patch = async (id: string, change: Partial<Item>) => {
    const prev = items;
    setData({ items: items.map((i) => (i.id === id ? { ...i, ...change } : i)) });
    try { await sendJson(`/api/knowledge/${id}`, "PATCH", change); }
    catch (err) { setData({ items: prev }); setNotice(err instanceof Error ? err.message : "Couldn't save that change."); }
  };
  const remove = async (id: string) => {
    const prev = items;
    setData({ items: items.filter((i) => i.id !== id) });
    try { await sendJson(`/api/knowledge/${id}`, "DELETE"); }
    catch (err) { setData({ items: prev }); setNotice(err instanceof Error ? err.message : "Couldn't delete."); }
  };
  const addBlank = async () => {
    try {
      const r = await sendJson<{ items: Item[] }>("/api/knowledge", "POST", { items: [{ category: "FAQ", title: "New fact", content: "Write what M.E. should say.", source: "MANUAL" }] });
      setData(r); setEditing(r.items[r.items.length - 1].id);
    } catch (err) { setNotice(err instanceof Error ? err.message : "Couldn't add."); }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={scrape} className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="kb-url">Your website address</label>
        <div className="relative flex-1">
          <Globe className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" aria-hidden />
          <input id="kb-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="yourbusiness.com" inputMode="url" className={cn(inputCls, "pl-9")} />
        </div>
        <Button type="submit" disabled={busy !== null || !url.trim()}>{busy === "scrape" ? <><Loader2 className="animate-spin" /> Reading your site…</> : "Learn from my website"}</Button>
      </form>

      <motion.div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) void upload(f); }}
        animate={{ scale: dragging ? 1.01 : 1 }}
        className={cn("flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors", dragging ? "border-indigo-400 bg-indigo-500/10" : "border-border bg-zinc-950/40")}
      >
        {busy === "upload" ? <Loader2 className="size-6 animate-spin text-indigo-400" aria-hidden /> : <UploadCloud className="size-6 text-zinc-500" aria-hidden />}
        <p className="mt-3 text-sm">{busy === "upload" ? "Reading your file…" : "Drop a price list, menu or policy document here"}</p>
        <p className="mt-1 text-xs text-muted-foreground">.pdf or .txt, up to 4 MB</p>
        <input ref={fileRef} type="file" accept=".pdf,.txt,application/pdf,text/plain" className="sr-only" aria-label="Upload a PDF or text file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
        <Button variant="secondary" size="sm" className="mt-4" disabled={busy !== null} onClick={() => fileRef.current?.click()}><FileText /> Choose a file</Button>
      </motion.div>

      <p role="status" className={cn("text-sm", notice ? "text-amber-300" : "sr-only")}>{notice}</p>

      <AnimatePresence>
        {suggested && (
          <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-xl border border-indigo-500/40 bg-indigo-500/5 p-5" aria-label="Review what M.E. found">
            <h3 className="font-medium">M.E. found {suggested.facts.length} facts in {suggested.ref}</h3>
            <p className="mt-1 text-sm text-muted-foreground">Untick anything wrong. Nothing is saved until you add it.</p>
            <ul className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
              {suggested.facts.map((f, i) => (
                <li key={i}>
                  <label className="flex cursor-pointer gap-3 rounded-lg border border-border bg-zinc-950/70 p-3 has-[:checked]:border-indigo-500/40">
                    <input type="checkbox" checked={f.keep} className="mt-1 accent-indigo-500" onChange={() => setSuggested({ ...suggested, facts: suggested.facts.map((x, j) => (j === i ? { ...x, keep: !x.keep } : x)) })} />
                    <span className="min-w-0"><span className="text-xs uppercase tracking-wide text-indigo-300">{CAT_LABEL[f.category]}</span><span className="block text-sm font-medium">{f.title}</span><span className="block text-sm text-muted-foreground">{f.content}</span></span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-2">
              <Button onClick={confirm}><Check /> Add {suggested.facts.filter((f) => f.keep).length} to M.E.</Button>
              <Button variant="ghost" onClick={() => setSuggested(null)}>Discard</Button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <section aria-label="What M.E. knows">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-medium">What M.E. knows <span className="ml-1 text-sm font-normal text-muted-foreground">{items.length}</span></h3>
          <Button variant="ghost" size="sm" onClick={addBlank}><Plus /> Add a fact</Button>
        </div>
        {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : error ? <p className="text-sm text-red-300">{error}</p> : items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Nothing yet. Add your website or a document and M.E. will start learning.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            <AnimatePresence initial={false}>
              {items.map((it) => (
                <motion.li key={it.id} layout initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className={cn("rounded-xl border bg-zinc-950/70 p-4", it.enabled ? "border-border" : "border-border/50 opacity-60")}>
                  {editing === it.id ? <EditCard item={it} onSave={(c) => { void patch(it.id, c); setEditing(null); }} onCancel={() => setEditing(null)} /> : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] uppercase tracking-wide text-zinc-300">{CAT_LABEL[it.category]}</span>
                        <button role="switch" aria-checked={it.enabled} aria-label={`${it.enabled ? "Turn off" : "Turn on"} ${it.title}`} onClick={() => patch(it.id, { enabled: !it.enabled })}
                          className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring", it.enabled ? "bg-emerald-500" : "bg-zinc-700")}>
                          <span className={cn("absolute top-0.5 size-4 rounded-full bg-white transition-all", it.enabled ? "left-[18px]" : "left-0.5")} />
                        </button>
                      </div>
                      <h4 className="mt-2 text-sm font-medium">{it.title}</h4>
                      <p className="mt-1 text-sm text-muted-foreground">{it.content}</p>
                      <div className="mt-3 flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setEditing(it.id)}><Pencil /> Edit</Button>
                        <Button variant="ghost" size="sm" onClick={() => remove(it.id)} aria-label={`Delete ${it.title}`}><Trash2 /> Delete</Button>
                      </div>
                    </>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>
    </div>
  );
}

function EditCard({ item, onSave, onCancel }: { item: Item; onSave: (c: Partial<Item>) => void; onCancel: () => void }) {
  const [t, setT] = useState(item.title);
  const [c, setC] = useState(item.content);
  const [cat, setCat] = useState(item.category);
  return (
    <div className="space-y-2">
      <select value={cat} onChange={(e) => setCat(e.target.value)} className={inputCls} aria-label="Category">{CATEGORIES.map((x) => <option key={x} value={x}>{CAT_LABEL[x]}</option>)}</select>
      <input value={t} onChange={(e) => setT(e.target.value)} className={inputCls} aria-label="Title" maxLength={120} />
      <textarea value={c} onChange={(e) => setC(e.target.value)} className={cn(inputCls, "min-h-24")} aria-label="What M.E. should say" maxLength={2000} />
      <div className="flex gap-2">
        <Button size="sm" disabled={!t.trim() || !c.trim()} onClick={() => onSave({ title: t.trim(), content: c.trim(), category: cat })}><Check /> Save</Button>
        <Button size="sm" variant="ghost" onClick={onCancel}><X /> Cancel</Button>
      </div>
    </div>
  );
}
