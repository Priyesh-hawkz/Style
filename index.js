import Head from "next/head";
import { useState, useRef, useCallback } from "react";
import styles from "../styles/Home.module.css";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const CHIP_GROUPS = [
  {
    key: "length",
    label: "Hair Length",
    required: true,
    options: [
      { label: "Buzzed",  value: "Very Short / Buzzed" },
      { label: "Short",   value: "Short (1-3 inches)" },
      { label: "Medium",  value: "Medium (3-6 inches)" },
      { label: "Long",    value: "Long (6+ inches)" },
    ],
  },
  {
    key: "texture",
    label: "Hair Texture",
    required: true,
    options: [
      { label: "Straight", value: "Straight" },
      { label: "Wavy",     value: "Wavy" },
      { label: "Curly",    value: "Curly" },
      { label: "Coily",    value: "Coily / Kinky" },
    ],
  },
  {
    key: "density",
    label: "Hair Density",
    required: true,
    options: [
      { label: "Thin",   value: "Thin / Fine" },
      { label: "Medium", value: "Medium" },
      { label: "Thick",  value: "Thick / Dense" },
    ],
  },
  {
    key: "style",
    label: "Style Preference",
    required: false,
    options: [
      { label: "Classic", value: "Clean & Classic" },
      { label: "Modern",  value: "Modern & Trendy" },
      { label: "Edgy",    value: "Bold & Edgy" },
      { label: "Easy",    value: "Low Maintenance" },
    ],
  },
];

const LOADING_STEPS = [
  "Detecting facial landmarks...",
  "Mapping face shape geometry...",
  "Analysing hair texture & density...",
  "Cross-referencing style database...",
  "Generating personalised recommendations...",
];

const RANK_COLORS = ["#c9a84c", "#8a8070", "#7a5a2a"];
const RANK_TEXT   = ["#0a0806", "#0a0806", "#f0e8d8"];

// ─── IMAGE RESIZE ─────────────────────────────────────────────────────────────
// Blueprint section 11: resize to max 1024px before sending
function resizeImage(file, maxWidth = 1024) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width  = Math.round(img.width  * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob(
        (blob) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            const dataUrl = e.target.result;
            resolve({
              base64:   dataUrl.split(",")[1],
              mimeType: "image/jpeg",
              preview:  dataUrl,
            });
          };
          reader.readAsDataURL(blob);
        },
        "image/jpeg",
        0.88
      );
    };
    img.src = url;
  });
}

// ─── ICONS ────────────────────────────────────────────────────────────────────
const IconUser = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#c9a84c" strokeWidth="1.5">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
    <circle cx="12" cy="7" r="4"/>
  </svg>
);
const IconSearch = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
  </svg>
);
const IconSpinner = () => (
  <svg className="spin-anim" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
  </svg>
);

// ─── COMPONENT ────────────────────────────────────────────────────────────────
export default function Home() {
  const [image,    setImage]    = useState(null);   // { base64, mimeType, preview }
  const [drag,     setDrag]     = useState(false);
  const [sel,      setSel]      = useState({ length:"", texture:"", density:"", style:"" });
  const [phase,    setPhase]    = useState("idle"); // idle | loading | results | error
  const [stepIdx,  setStepIdx]  = useState(0);
  const [results,  setResults]  = useState(null);
  const [error,    setError]    = useState("");

  const fileRef    = useRef();
  const stepTimer  = useRef();
  const resultsRef = useRef();

  const canAnalyze = image && sel.length && sel.texture && sel.density;

  // ── File handling ──────────────────────────────────────────────────────────
  const handleFile = useCallback(async (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    const data = await resizeImage(file);
    setImage(data);
    setPhase("idle");
    setResults(null);
    setError("");
  }, []);

  const onInputChange = (e) => handleFile(e.target.files[0]);
  const onDrop = (e) => {
    e.preventDefault();
    setDrag(false);
    handleFile(e.dataTransfer.files[0]);
  };

  // ── Chip toggle ───────────────────────────────────────────────────────────
  const toggleChip = (key, value) =>
    setSel((prev) => ({ ...prev, [key]: prev[key] === value ? "" : value }));

  // ── Loading animation ─────────────────────────────────────────────────────
  const startSteps = () => {
    let i = 0;
    setStepIdx(0);
    stepTimer.current = setInterval(() => {
      i = (i + 1) % LOADING_STEPS.length;
      setStepIdx(i);
    }, 1900);
  };
  const stopSteps = () => clearInterval(stepTimer.current);

  // ── Analyze ───────────────────────────────────────────────────────────────
  const analyze = async () => {
    if (!canAnalyze || phase === "loading") return;
    setPhase("loading");
    setError("");
    startSteps();

    try {
      const res = await fetch("/api/analyze", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image:      image.base64,
          mimeType:   image.mimeType,
          selections: sel,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Server error ${res.status}`);
      }

      setResults(data);
      setPhase("results");
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      setPhase("error");
    } finally {
      stopSteps();
    }
  };

  // ── Reset ─────────────────────────────────────────────────────────────────
  const reset = () => {
    if (fileRef.current) fileRef.current.value = "";
    setImage(null);
    setSel({ length:"", texture:"", density:"", style:"" });
    setPhase("idle");
    setResults(null);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ── WhatsApp share ────────────────────────────────────────────────────────
  const shareWhatsApp = () => {
    if (!results?.recommendations?.[0]) return;
    const r = results.recommendations[0];
    const msg = `✂️ *Cave Men's Salon — Your Style Recommendation*\n\n*Face Shape:* ${results.face?.shape}\n\n*#1 Recommended Style:* ${r.name} (${r.match}% match)\n\n${r.why}\n\n*Tell your barber:* "${r.barber_instruction}"\n\n*Product:* ${r.product}\n*Maintenance:* ${r.maintenance}\n\n_Because, men deserve better._`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <>
      <Head>
        <title>Cave — Style Advisor</title>
        <meta name="description" content="AI-powered hairstyle recommendations for men" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <meta name="theme-color" content="#0a0806" />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <div className={styles.app}>

        {/* ── HEADER ── */}
        <header className={styles.header}>
          <div className={styles.logo}>
            <div className={styles.logoMark}>C</div>
            <div>
              <div className={styles.logoName}>Cave</div>
              <div className={styles.logoSub}>Men's Salon</div>
            </div>
          </div>
          <div className={styles.headerBadge}>Style AI</div>
        </header>

        {/* ── HERO ── */}
        <section className={styles.hero}>
          <p className={styles.eyebrow}>Powered by AI Analysis</p>
          <h1 className={styles.heroTitle}>
            Your Face.<br /><em>Your Cut.</em>
          </h1>
          <p className={styles.heroDesc}>
            Upload a client photo, fill in what you see, and get three expert hairstyle recommendations in seconds.
          </p>
        </section>

        {/* ── UPLOAD ZONE ── */}
        {!image && (
          <div
            className={`${styles.uploadZone} ${drag ? styles.uploadDrag : ""}`}
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="user"
              style={{ display: "none" }}
              onChange={onInputChange}
            />
            <div className={styles.uploadIcon}><IconUser /></div>
            <p className={styles.uploadTitle}>Upload Client Photo</p>
            <p className={styles.uploadHint}>
              <strong>Tap to open camera</strong> or choose from gallery<br />
              Front-facing photo, good lighting
            </p>
          </div>
        )}

        {/* ── PREVIEW ── */}
        {image && (
          <div className={styles.preview}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.preview} alt="Client" className={styles.previewImg} />
            <div className={styles.previewOverlay} />
            <div className={styles.previewBar}>
              <span className={styles.previewLoaded}>✓ Photo Loaded</span>
              <button className={styles.changeBtn} onClick={reset}>Change</button>
            </div>
          </div>
        )}

        {/* ── HAIR PROFILE CHIPS ── */}
        {image && (
          <section className={styles.chipsSection}>
            <div className={styles.sectionLabel}>Hair Profile</div>
            {CHIP_GROUPS.map((group) => (
              <div key={group.key} className={styles.chipBlock}>
                <p className={styles.chipGroupLabel}>
                  {group.label}
                  {group.required && <span className={styles.required}> *</span>}
                </p>
                <div className={styles.chipRow}>
                  {group.options.map((opt) => (
                    <button
                      key={opt.value}
                      className={`${styles.chip} ${sel[group.key] === opt.value ? styles.chipActive : ""}`}
                      onClick={() => toggleChip(group.key, opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <p className={styles.requiredNote}>* Required to enable analysis</p>
          </section>
        )}

        {/* ── ANALYZE BUTTON ── */}
        {image && (
          <div className={styles.btnWrap}>
            <button
              className={styles.analyzeBtn}
              disabled={!canAnalyze || phase === "loading"}
              onClick={analyze}
            >
              {phase === "loading" ? (
                <><IconSpinner /> Analysing...</>
              ) : (
                <><IconSearch /> Analyse &amp; Recommend</>
              )}
            </button>
          </div>
        )}

        {/* ── ERROR ── */}
        {phase === "error" && (
          <div className={styles.errorBox}>
            <strong>⚠ Analysis failed</strong><br />
            {error}
          </div>
        )}

        {/* ── LOADING ── */}
        {phase === "loading" && (
          <div className={styles.loadingWrap}>
            <div className={styles.loadBarBg}>
              <div className={styles.loadBar} />
            </div>
            <p className={styles.loadLabel}>Analysing</p>
            <p className={styles.loadStep}>{LOADING_STEPS[stepIdx]}</p>
          </div>
        )}

        {/* ── RESULTS ── */}
        {phase === "results" && results && (
          <section ref={resultsRef} className={`${styles.results} fade-up`}>
            <div className={styles.divider} />

            {/* Face & Hair Analysis Card */}
            <div className={styles.sectionLabel}>Face &amp; Hair Analysis</div>
            <div className={styles.analysisCard}>
              <div className={styles.cardTitle}>
                Face Profile
                <span className={styles.cardBadge}>
                  {results.face?.confidence || "High"} Confidence
                </span>
              </div>
              <div className={styles.pills}>
                {[
                  { icon: "◆", label: "Face Shape", value: results.face?.shape },
                  { icon: "▬", label: "Forehead",   value: results.face?.forehead },
                  { icon: "⬡", label: "Jawline",    value: results.face?.jawline },
                  { icon: "≈", label: "Texture",    value: results.hair?.texture },
                  { icon: "⊞", label: "Density",    value: results.hair?.density },
                  { icon: "✂", label: "Currently",  value: results.hair?.current_style },
                ].filter(p => p.value).map((p) => (
                  <div key={p.label} className={styles.pill}>
                    <span className={styles.pillIcon}>{p.icon}</span>
                    <div>
                      <div className={styles.pillLabel}>{p.label}</div>
                      <div className={styles.pillValue}>{p.value}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recommendation Cards */}
            <div className={styles.sectionLabel}>Recommended Styles</div>
            {(results.recommendations || []).map((rec, i) => (
              <div key={i} className={styles.styleCard} style={{ animationDelay: `${i * 0.1}s` }}>
                <div className={styles.cardTop}>
                  <div
                    className={styles.rankBadge}
                    style={{ background: RANK_COLORS[i] || RANK_COLORS[2], color: RANK_TEXT[i] || RANK_TEXT[2] }}
                  >
                    {i + 1}
                  </div>
                  <div className={styles.matchPct}>{rec.match}% Match</div>
                </div>
                <div className={styles.cardBody}>
                  <h3 className={styles.styleName}>{rec.name}</h3>
                  <p className={styles.styleWhy}>{rec.why}</p>
                  <div className={styles.styleTags}>
                    {(rec.tags || []).map((tag) => (
                      <span key={tag} className={styles.styleTag}>{tag}</span>
                    ))}
                  </div>
                  <div className={styles.detailTable}>
                    {[
                      ["Description",    rec.description],
                      ["Length Needed",  rec.length_needed],
                      ["Product",        rec.product],
                      ["Maintenance",    rec.maintenance],
                      ["Tell Barber",    `"${rec.barber_instruction}"`],
                    ].map(([k, v]) => (
                      <div key={k} className={styles.detRow}>
                        <span className={styles.detKey}>{k}</span>
                        <span className={styles.detVal}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}

            {/* Pro Tip */}
            {results.pro_tip && (
              <div className={styles.proTip}>
                <div className={styles.proTipHeader}>✦ Barber's Pro Tip</div>
                <p>{results.pro_tip}</p>
              </div>
            )}

            {/* What to Avoid */}
            {results.avoid && (
              <div className={styles.avoidCard}>
                <div className={styles.cardTitle}>What to Avoid</div>
                <p className={styles.avoidText}>{results.avoid}</p>
              </div>
            )}

            {/* Action Buttons */}
            <div className={styles.actionRow}>
              <button className={styles.whatsappBtn} onClick={shareWhatsApp}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                </svg>
                Share via WhatsApp
              </button>
              <button className={styles.resetBtn} onClick={reset}>
                ↩ New Client
              </button>
            </div>
          </section>
        )}

        <footer className={styles.footer}>
          Because, <strong>men deserve better</strong>
        </footer>
      </div>
    </>
  );
}
