import React, { useEffect, useMemo, useRef, useState } from "react";

type Manifest = { slug: string; title: string; author: string; pagination?: { pageCount: number }; theme: { displayFont: string; fontFamily: string; fontSize: string; lineHeight: number; paper: string; text: string; accent: string }; chapters: { id: string; title: string; file: string; audioUrl?: string }[]; music?: { url?: string; loop?: boolean; duckVolume?: number } };
type Page = { id: string; pageNumber: number; paragraphs: { id: string; text: string }[]; illustration?: { url?: string | null; fallback?: string; attribution?: string | null; sourceUrl?: string; alt?: string } };
type ChapterData = { id: string; title: string; pages: Page[] };

export default function CanonicalBookReader({ manifest, onClose }: { manifest: Manifest; onClose: () => void }) {
  const [chapterIdx, setChapterIdx] = useState(0);
  const [chapter, setChapter] = useState<ChapterData | null>(null);
  const [pageIdx, setPageIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState("");
  const [musicOn, setMusicOn] = useState(false);
  const [musicVolume, setMusicVolume] = useState(0.22);
  const [fontScale, setFontScale] = useState(1);
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const narrationRef = useRef<HTMLAudioElement | null>(null);
  const openLastPageRef = useRef(false);
  const pausedRef = useRef(false);
  const page = chapter?.pages[pageIdx];
  const text = useMemo(() => page?.paragraphs.map(p => p.text).join('\n\n') || '', [page]);
  const totalPages = chapter?.pages.length || 0;

  useEffect(() => {
    let alive = true;
    setLoading(true); setPageIdx(0); setPlaying(false);
    window.speechSynthesis?.cancel();
    fetch(`/books/${manifest.slug}/${manifest.chapters[chapterIdx].file}`).then(r => { if (!r.ok) throw new Error('Unable to load chapter data'); return r.json(); }).then((d: ChapterData) => { if (alive) { setChapter(d); if (openLastPageRef.current) { openLastPageRef.current = false; setPageIdx(d.pages.length - 1); } } }).catch(() => { if (alive) setChapter(null); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [chapterIdx, manifest]);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const update = () => setVoices(window.speechSynthesis.getVoices());
    update(); window.speechSynthesis.addEventListener?.('voiceschanged', update);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', update);
  }, []);

  useEffect(() => {
    const url = manifest.music?.url;
    if (!url) return;
    const audio = new Audio(url); audio.loop = manifest.music?.loop ?? true; audio.preload = 'none'; audio.volume = musicVolume; musicRef.current = audio;
    const AudioCtx = window.AudioContext;
    if (AudioCtx) { const ctx = new AudioCtx(); const source = ctx.createMediaElementSource(audio); const gain = ctx.createGain(); source.connect(gain); gain.connect(ctx.destination); audioCtxRef.current = ctx; gainRef.current = gain; }
    return () => { audio.pause(); audio.src = ''; audioCtxRef.current?.close(); musicRef.current = null; gainRef.current = null; };
  }, [manifest]);
  useEffect(() => { const g = gainRef.current; const level = musicOn ? musicVolume * (playing ? (manifest.music?.duckVolume ?? 0.2) : 1) : 0; if (g) g.gain.setTargetAtTime(level, audioCtxRef.current?.currentTime || 0, 0.08); else if (musicRef.current) musicRef.current.volume = level; }, [musicOn, musicVolume, playing, manifest.music?.duckVolume]);

  function stopNarration() { window.speechSynthesis?.cancel(); if (narrationRef.current) { narrationRef.current.pause(); narrationRef.current = null; } pausedRef.current = false; gainRef.current?.gain.setTargetAtTime(musicOn ? musicVolume : 0, audioCtxRef.current?.currentTime || 0, 0.18); setPlaying(false); }
  function toggleNarration() {
    if (playing) {
      pausedRef.current = true; window.speechSynthesis?.pause(); narrationRef.current?.pause();
      gainRef.current?.gain.setTargetAtTime(musicOn ? musicVolume : 0, audioCtxRef.current?.currentTime || 0, 0.18); setPlaying(false); return;
    }
    if (pausedRef.current) {
      pausedRef.current = false; gainRef.current?.gain.setTargetAtTime(musicOn ? musicVolume * (manifest.music?.duckVolume ?? 0.2) : 0, audioCtxRef.current?.currentTime || 0, 0.12);
      if (narrationRef.current) void narrationRef.current.play().then(() => setPlaying(true)).catch(() => {}); else { window.speechSynthesis?.resume(); setPlaying(true); } return;
    }
    speak();
  }
  function speak() {
    if (!page) return;
    stopNarration();
    const music = musicRef.current;
    if (musicOn && music && music.paused) { void audioCtxRef.current?.resume(); void music.play().catch(() => {}); }
    gainRef.current?.gain.setTargetAtTime(musicOn ? musicVolume * (manifest.music?.duckVolume ?? 0.2) : 0, audioCtxRef.current?.currentTime || 0, 0.12);
    const audioUrl = manifest.chapters[chapterIdx].audioUrl;
    if (audioUrl) {
      const audio = new Audio(audioUrl); narrationRef.current = audio; audio.playbackRate = rate;
      audio.onended = () => { gainRef.current?.gain.setTargetAtTime(musicOn ? musicVolume : 0, audioCtxRef.current?.currentTime || 0, 0.2); setPlaying(false); };
      audio.onerror = () => sayText(); void audio.play().then(() => setPlaying(true)).catch(() => sayText());
    } else sayText();
  }
  function sayText() {
    if (!('speechSynthesis' in window)) { setPlaying(false); return; }
    const utterance = new SpeechSynthesisUtterance(text); utterance.rate = rate;
    const voice = voices.find(v => v.voiceURI === voiceURI); if (voice) utterance.voice = voice;
    utterance.onend = () => { gainRef.current?.gain.setTargetAtTime(musicOn ? musicVolume : 0, audioCtxRef.current?.currentTime || 0, 0.2); setPlaying(false); };
    utterance.onerror = () => { setPlaying(false); gainRef.current?.gain.setTargetAtTime(musicOn ? musicVolume : 0, audioCtxRef.current?.currentTime || 0, 0.2); };
    setPlaying(true); window.speechSynthesis.speak(utterance);
  }
  function toggleMusic() { const next = !musicOn; setMusicOn(next); if (next) { void audioCtxRef.current?.resume(); void musicRef.current?.play().catch(() => {}); } else musicRef.current?.pause(); }
  function turnPage(next: number) {
    if (chapter && next >= 0 && next < chapter.pages.length) { stopNarration(); setPageIdx(next); return; }
    const isPreviousChapter = next < 0;
    const c = chapterIdx + (isPreviousChapter ? -1 : 1);
    if (c >= 0 && c < manifest.chapters.length) { stopNarration(); openLastPageRef.current = isPreviousChapter; setChapterIdx(c); }
  }
  useEffect(() => () => { window.speechSynthesis?.cancel(); musicRef.current?.pause(); narrationRef.current?.pause(); }, []);

  const theme = manifest.theme;
  return <main className="canonical-reader" style={{ '--reader-paper': theme.paper, '--reader-ink': theme.text, '--reader-accent': theme.accent, '--reader-line-height': theme.lineHeight, '--reader-font': theme.fontFamily, '--reader-font-size': `calc(${theme.fontSize} * ${fontScale})` } as React.CSSProperties}>
    <header className="canonical-reader-header"><button onClick={onClose} className="canonical-back">← Library</button><div><span>THE COMPLETE EDITION</span><h1 style={{ fontFamily: theme.displayFont }}>{manifest.title}</h1><p>{manifest.author} · Chapter {chapterIdx + 1} of {manifest.chapters.length}</p></div><div className="canonical-settings"><button onClick={() => setFontScale(Math.max(.8, +(fontScale - .1).toFixed(1)))} aria-label="Decrease text size">A−</button><button onClick={() => setFontScale(Math.min(1.5, +(fontScale + .1).toFixed(1)))} aria-label="Increase text size">A+</button></div></header>
    <section className="canonical-page" aria-live="polite">
      <div className="canonical-running"><span>{manifest.title}</span><span>{chapter?.title || ''}</span></div>
      {loading ? <p>Opening chapter…</p> : !page ? <p>Chapter data could not be loaded.</p> : <><article className="canonical-prose">{page.paragraphs.map(p => <p key={p.id}>{p.text}</p>)}</article>{page.illustration?.url ? <figure className="canonical-illustration"><img src={page.illustration.url} alt={page.illustration?.alt || 'Public-domain book illustration'} onError={e => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement?.classList.add('is-unavailable'); }} />{page.illustration.attribution && <figcaption>{page.illustration.sourceUrl ? <a href={page.illustration.sourceUrl} target="_blank" rel="noreferrer">Hugh Thomson · 1894 · Public domain (US) · Wikimedia Commons ↗</a> : page.illustration.attribution}</figcaption>}</figure> : <div className="canonical-art-fallback" aria-label="Illustration not available"><span>✦</span><small>ILLUSTRATION SLOT</small></div>}</>}
      <footer className="canonical-page-footer"><span>{chapter?.title}</span><span>{pageIdx + 1} / {totalPages}</span></footer>
    </section>
    <nav className="canonical-controls" aria-label="Reader controls">
      <button onClick={() => turnPage(pageIdx - 1)} disabled={chapterIdx === 0 && pageIdx === 0}>← Previous page</button><span>Page {pageIdx + 1} · {manifest.pagination?.pageCount ?? ''} total</span><button onClick={() => turnPage(pageIdx + 1)} disabled={!chapter || (pageIdx === totalPages - 1 && chapterIdx === manifest.chapters.length - 1)}>Next page →</button>
      <button onClick={toggleNarration}>{playing ? 'Pause narration' : pausedRef.current ? 'Resume narration' : 'Read this page'}</button><label>Rate <select value={rate} onChange={e => setRate(Number(e.target.value))}>{[0.75,1,1.25,1.5,1.75,2].map(x => <option key={x} value={x}>{x}×</option>)}</select></label><label>Voice <select value={voiceURI} onChange={e => setVoiceURI(e.target.value)}><option value="">System default</option>{voices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name} · {v.lang}</option>)}</select></label>{manifest.music?.url ? <><button onClick={toggleMusic}>{musicOn ? 'Mute music' : 'Play ambience'}</button><label>Music <input type="range" min="0" max="1" step="0.02" value={musicVolume} onChange={e => setMusicVolume(Number(e.target.value))} /></label></> : <span className="canonical-media-note">No licensed ambience track is attached to this edition.</span>}
    </nav>
  </main>;
}
