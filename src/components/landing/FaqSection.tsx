"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus } from "lucide-react";

const FAQS = [
  ["Will callers know they're talking to an AI?", "M.E. introduces itself as your virtual assistant, so nobody is misled. The voice is natural enough that most callers just get their question answered and move on."],
  ["What happens when M.E. can't answer something?", "It doesn't guess. It only states facts you've approved, and otherwise it takes a message or hands the call to a person on your team."],
  ["Can I keep my current phone number?", "You get a new number for M.E. to answer. Forward your existing line to it, for example after hours or when you're busy, and keep your number as it is."],
  ["How does the free trial work?", "Pick a plan and start a 7-day trial. Add a card at checkout. You aren't charged until the trial ends, and you can cancel before then."],
  ["What counts as an AI minute?", "Minutes M.E. spends on a call. If you reach your plan's limit, M.E. pauses until you upgrade or your next billing period starts. Agency has no limit."],
  ["Is my customers' data safe?", "Call data is kept in your private workspace and isn't shared with other businesses. You can delete recordings and transcripts at any time."],
];

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="mx-auto max-w-3xl px-5 py-24">
      <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">Questions, answered</h2>
      <div className="mt-10 divide-y divide-border rounded-2xl border border-border bg-zinc-950/60">
        {FAQS.map(([q, a], i) => {
          const isOpen = open === i;
          return (
            <div key={q}>
              <h3>
                <button aria-expanded={isOpen} aria-controls={`faq-${i}`} onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
                  {q}
                  <Plus className={`size-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-45" : ""}`} aria-hidden />
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div id={`faq-${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <p className="px-6 pb-5 text-sm leading-relaxed text-muted-foreground">{a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </section>
  );
}
