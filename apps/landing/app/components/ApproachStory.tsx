"use client";

import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useRef, useState } from "react";

const steps = [
  {
    number: "01", label: "ROOM GRID", title: "Takvimden başlayın",
    description: "Odaları, rezervasyonları ve bugün yapılacak işleri görün.",
    preview: ["101  ·  Check-in bekliyor", "102  ·  Konaklıyor", "103  ·  Müsait"],
  },
  {
    number: "02", label: "DAILY OPERATIONS", title: "Operasyonu tamamlayın",
    description: "Misafir check-in / check-out işlemlerini ve oda hazırlığını takip edin.",
    preview: ["Check-in  ·  04", "Check-out  ·  03", "Housekeeping  ·  02"],
  },
  {
    number: "03", label: "FOLIO & REPORTS", title: "Hesabı ve sonucu görün",
    description: "Folio, kasa ve temel raporlarla günü değerlendirin.",
    preview: ["Oda ücreti  ·  Kaydedildi", "Tahsilat  ·  Tamamlandı", "Gün sonu  ·  Hazır"],
  },
];

export function ApproachStory() {
  const ref = useRef<HTMLElement>(null);
  const reducedMotion = useReducedMotion();
  const [activeStep, setActiveStep] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 65%", "end 35%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 90, damping: 24, restDelta: 0.001 });

  useMotionValueEvent(scrollYProgress, "change", (value) => {
    const nextStep = Math.max(0, Math.min(steps.length - 1, Math.floor(value * steps.length)));
    setActiveStep((current) => current === nextStep ? current : nextStep);
  });

  return <section className="approach" id="nasil-calisir" aria-labelledby="approach-title" ref={ref}>
    <div className="section-wrap approach-inner">
      <div className="approach-copy">
        <p className="eyebrow eyebrow-light"><span className="eyebrow-line" /> Günlük akış</p>
        <h2 id="approach-title">Sabah açın.<br />Günü yönetin.<br /><em>İşin izini koruyun.</em></h2>
        <p>OtelPanel, günlük operasyonu birbirinden kopuk tablolar yerine aynı tesisin verileri etrafında toplar.</p>
        <a className="button button-light" href="#iletisim">Birlikte inceleyelim <span aria-hidden="true">↗</span></a>
        <div className="story-current" aria-hidden="true">
          <span>ŞU AN ODAKTA</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.strong key={activeStep}
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -14 }}
              transition={{ duration: 0.25 }}>
              {steps[activeStep].number} / {steps[activeStep].title}
            </motion.strong>
          </AnimatePresence>
        </div>
      </div>
      <div className="approach-timeline">
        <div className="story-rail" aria-hidden="true"><motion.span style={reducedMotion ? { scaleY: 1 } : { scaleY: progress }} /></div>
        <ol className="approach-steps">
          {steps.map((step, index) => <motion.li key={step.number} className={activeStep === index ? "is-active" : ""}
            animate={reducedMotion ? undefined : { opacity: activeStep === index ? 1 : 0.72, scale: activeStep === index ? 1 : 0.96 }}
            transition={{ type: "spring", stiffness: 130, damping: 24 }}>
            <div className="story-card-top"><span>{step.number}</span><small>{step.label}</small></div>
            <div className="story-card-body"><h3>{step.title}</h3><p>{step.description}</p></div>
            <div className="story-card-preview" aria-hidden="true">
              {step.preview.map((row) => <span key={row}><i />{row}</span>)}
            </div>
          </motion.li>)}
        </ol>
      </div>
    </div>
  </section>;
}
