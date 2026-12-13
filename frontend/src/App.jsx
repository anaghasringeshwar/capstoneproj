import { useEffect, useMemo, useState } from 'react';

const API = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/$/, '');
const CATALOGUE = import.meta.env.VITE_CATALOGUE_URL || 'http://localhost:8001';
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
const supabaseReady = Boolean(SUPABASE_URL && SUPABASE_KEY);
const moods = [
  { id: 'cozy', label: 'Cozy', icon: '☕', note: 'soft edges, warm company' },
  { id: 'curious', label: 'Curious', icon: '✳', note: 'surprise me with an idea' },
  { id: 'hopeful', label: 'Hopeful', icon: '☀', note: 'leave me a little lighter' },
  { id: 'dreamy', label: 'Dreamy', icon: '☾', note: 'somewhere else for a while' },
  { id: 'tense', label: 'On edge', icon: '⌁', note: 'keep the pages turning' },
  { id: 'funny', label: 'A laugh', icon: '↗', note: 'something with a wink' },
];
const themes = ['friendship', 'found family', 'mystery', 'nature', 'magic', 'space', 'starting over', 'history', 'growth', 'love', 'technology', 'wonder'];
const avoidList = ['grief', 'violence', 'illness', 'war', 'abuse', 'family violence'];
const coverTones = ['plum', 'ochre', 'forest', 'blue', 'coral', 'sage'];

function PillGroup({ items, value, onChange, multi = false }) {
  const selected = multi ? value : [value];
  return <div className="pill-group">{items.map((item) => {
    const id = typeof item === 'string' ? item : item.id;
    const label = typeof item === 'string' ? item : item.label;
    return <button type="button" key={id} className={`pill ${selected.includes(id) ? 'selected' : ''}`} onClick={() => {
      if (multi) onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
      else onChange(selected.includes(id) ? '' : id);
    }}>{label}</button>;
  })}</div>;
}

function Icon({ name }) {
  const paths = {
    bookmark: <><path d="M6 4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21l-6-3.8L6 21z" /></>,
    arrow: <><path d="M4 12h15M13 5l7 7-7 7" /></>,
    spark: <><path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6z"/><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z"/></>,
    heart: <path d="M20.8 8.8c0 5.2-8.8 10.3-8.8 10.3S3.2 14 3.2 8.8A4.4 4.4 0 0 1 12 6.7a4.4 4.4 0 0 1 8.8 2.1Z"/>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

function BookCover({ book, index = 0 }) {
  const tone = coverTones[index % coverTones.length];
  const initials = book.title.split(/\s+/).slice(0, 2).map((word) => word[0]).join('');
  return <div className={`book-cover ${tone}`}>
    <div className="cover-rule" />
    <span className="cover-kicker">A READNEXT PICK</span>
    <div className="cover-art"><span>{initials}</span></div>
    <span className="cover-title">{book.title}</span>
    <span className="cover-author">{book.author}</span>
  </div>;
}

function BookCard({ book, index, saved, onSave }) {
  return <article className="book-card">
    <div className="cover-wrap"><BookCover book={book} index={index}/><button className={`save-button ${saved ? 'is-saved' : ''}`} onClick={() => onSave(book)} aria-label={saved ? 'Remove saved book' : 'Save book'}><Icon name="bookmark"/></button></div>
    <div className="book-info">
      <div className="book-meta"><span>{book.length_bucket} read</span><i /> <span>{book.pacing} pace</span></div>
      <h3>{book.title}</h3><p className="author">by {book.author}</p>
      <p className="description">{book.description}</p>
      <div className="reason"><Icon name="spark"/><span>{book.reasons?.[0] || 'A thoughtful match for your reading mood'}</span></div>
    </div>
  </article>;
}

export default function App() {
  const [mood, setMood] = useState('');
  const [pacing, setPacing] = useState('');
  const [length, setLength] = useState('');
  const [pickedThemes, setPickedThemes] = useState([]);
  const [avoid, setAvoid] = useState([]);
  const [books, setBooks] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('discover');
  const [saved, setSaved] = useState(() => JSON.parse(localStorage.getItem('readnext-saved') || '[]'));
  const [catalogNotice, setCatalogNotice] = useState('');
  const [session, setSession] = useState(() => JSON.parse(localStorage.getItem('readnext-session') || 'null'));
  const [accountOpen, setAccountOpen] = useState(false);
  const [authMode, setAuthMode] = useState('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const savedIds = useMemo(() => new Set(saved.map((book) => book.external_id)), [saved]);

  const updateSession = (nextSession) => {
    setSession(nextSession);
    if (nextSession) localStorage.setItem('readnext-session', JSON.stringify(nextSession));
    else localStorage.removeItem('readnext-session');
  };

  const apiFetch = async (path, options = {}) => {
    const send = (token) => fetch(`${API}${path}`, {
      ...options,
      headers: { 'content-type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
    });
    let response = await send(session?.access_token);
    if (response.status === 401 && session?.refresh_token && supabaseReady) {
      const refreshed = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify({ refresh_token: session.refresh_token }) });
      if (refreshed.ok) {
        const nextSession = await refreshed.json(); updateSession(nextSession); response = await send(nextSession.access_token);
      } else updateSession(null);
    }
    return response;
  };

  useEffect(() => {
    if (!session?.access_token) return;
    let cancelled = false;
    (async () => {
      try {
        const [shelfResponse, preferencesResponse] = await Promise.all([apiFetch('/me/shelf/'), apiFetch('/me/preferences/')]);
        if (!shelfResponse.ok || !preferencesResponse.ok) throw new Error('Could not sync your account data.');
        const entries = await shelfResponse.json();
        const remotePrefs = await preferencesResponse.json();
        if (cancelled) return;
        const remoteBooks = entries.map((entry) => entry.book);
        const merged = [...remoteBooks];
        for (const book of saved) if (!merged.some((item) => item.external_id === book.external_id)) merged.push(book);
        setSaved(merged);
        localStorage.setItem('readnext-saved', JSON.stringify(merged));
        for (const book of saved) await apiFetch('/me/shelf/', { method: 'POST', body: JSON.stringify({ external_id: book.external_id }) });
        if (remotePrefs.preferences && Object.keys(remotePrefs.preferences).length) {
          const prefs = remotePrefs.preferences;
          setMood(prefs.mood || ''); setPacing(prefs.pacing || ''); setLength(prefs.length || '');
          setPickedThemes(prefs.themes || []); setAvoid(prefs.avoid || []);
        }
      } catch (err) { setAuthNotice(err.message); }
    })();
    return () => { cancelled = true; };
  }, [session?.access_token]);

  const submit = async (event) => {
    event?.preventDefault(); setBusy(true); setError(''); setActiveTab('discover');
    try {
      const preferences = { mood, pacing, length, themes: pickedThemes, avoid, limit: 6 };
      const response = await apiFetch('/recommendations/', { method: 'POST', body: JSON.stringify(preferences) });
      if (!response.ok) throw new Error('The book shelf is taking a moment. Please try again.');
      setBooks(await response.json());
      if (session) await apiFetch('/me/preferences/', { method: 'PUT', body: JSON.stringify({ preferences }) });
    } catch (e) { setError(`${e.message} Check that the API is running and VITE_API_BASE_URL is set.`); }
    finally { setBusy(false); }
  };
  const toggleSaved = async (book) => {
    const next = savedIds.has(book.external_id) ? saved.filter((item) => item.external_id !== book.external_id) : [...saved, book];
    setSaved(next); localStorage.setItem('readnext-saved', JSON.stringify(next));
    if (session) {
      const adding = !savedIds.has(book.external_id);
      const response = await apiFetch('/me/shelf/', { method: adding ? 'POST' : 'DELETE', body: JSON.stringify({ external_id: book.external_id }) });
      if (!response.ok) setAuthNotice('Could not save this change to your account. Check your connection and try again.');
    }
  };
  const submitAuth = async (event) => {
    event.preventDefault(); setAuthBusy(true); setAuthNotice('');
    try {
      if (!supabaseReady) throw new Error('Add the Supabase URL and anon key to enable accounts.');
      const endpoint = authMode === 'signup' ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password';
      const response = await fetch(`${SUPABASE_URL}${endpoint}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify({ email: authEmail, password: authPassword }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.msg || data.message || data.error_description || 'Sign-in was not successful.');
      if (authMode === 'signup' && !data.access_token) setAuthNotice('Check your email to confirm your account, then sign in.');
      else { updateSession(data); setAuthNotice('You’re signed in. Your shelf will sync to your account.'); setAccountOpen(false); }
    } catch (err) { setAuthNotice(err.message); }
    finally { setAuthBusy(false); }
  };
  const loadSamples = async () => {
    setCatalogNotice('Loading the sample shelf…');
    try { const response = await fetch(`${CATALOGUE}/sync`, { method: 'POST' }); const body = await response.json(); if (!response.ok) throw new Error(body.detail || 'Could not load samples'); setCatalogNotice(`${body.imported} books are on the shelf. Try your preferences.`); }
    catch { setCatalogNotice('Sample import is available when the local catalogue service is running.'); }
  };

  return <div className="app-shell">
    <header className="topbar"><a href="#top" className="brand"><span className="brand-mark">r.</span><span>read<span className="brand-light">next</span></span></a><nav><button className={activeTab === 'discover' ? 'nav-active' : ''} onClick={() => setActiveTab('discover')}>Discover</button><button className={activeTab === 'saved' ? 'nav-active' : ''} onClick={() => setActiveTab('saved')}>My shelf <span className="saved-count">{saved.length}</span></button></nav><div className="account-actions">{session ? <><span className="account-email">{session.user?.email}</span><button className="account-button" onClick={async () => { if (supabaseReady) await fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access_token}` } }); updateSession(null); setAuthNotice('Signed out. Your guest shelf stays on this device.'); }}>Sign out</button></> : <button className="account-button" onClick={() => setAccountOpen(true)}>Sign in</button>}</div><div className="top-note"><span className="status-dot"/> a little less scrolling, a little more reading</div></header>
    {accountOpen && <div className="account-backdrop" role="presentation" onClick={() => setAccountOpen(false)}><section className="account-panel" role="dialog" aria-modal="true" aria-labelledby="account-title" onClick={(event) => event.stopPropagation()}><button className="account-close" onClick={() => setAccountOpen(false)} aria-label="Close">×</button><span className="eyebrow">YOUR READNEXT ACCOUNT</span><h2 id="account-title">{authMode === 'signup' ? 'Make a little space.' : 'Welcome back.'}</h2><p>Sign in to sync your shelf and save your reading mood.</p><form onSubmit={submitAuth}><label>Email<input required type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} /></label><label>Password<input required minLength="8" type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} /></label><button className="submit-button" disabled={authBusy}>{authBusy ? 'One moment…' : authMode === 'signup' ? 'Create account' : 'Sign in'} <Icon name="arrow"/></button></form><button className="reset-link" onClick={() => setAuthMode(authMode === 'signup' ? 'signin' : 'signup')}>{authMode === 'signup' ? 'Already have an account? Sign in' : 'New to ReadNext? Create an account'}</button>{!supabaseReady && <p className="privacy-note">Accounts turn on after you add the Supabase project values in your local .env.</p>}</section></div>}
    <main id="top">
      <section className="hero"><div className="hero-copy"><span className="eyebrow"><span className="eyebrow-line"/> YOUR NEXT CHAPTER STARTS HERE</span><h1>Find the book<br/>for <em>right now.</em></h1><p>Not just your usual genre. The mood, the pace, the kind of story you need today.</p><button className="text-link" onClick={() => document.getElementById('matcher')?.scrollIntoView({ behavior: 'smooth' })}>Build my reading mood <span>↓</span></button></div><div className="hero-art" aria-hidden="true"><div className="sun-disc"/><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-book book-back"><span>THE ART<br/>OF NOTICING</span></div><div className="hero-book book-front"><span className="mini-label">A NOVEL</span><span className="front-mark">R</span><span className="front-title">somewhere<br/>soft to land</span><span className="mini-author">A READNEXT MOMENT</span></div><div className="art-caption"><span>01 / THE FEELING</span><span>your story, your season</span></div><span className="floating-star star-one">✳</span><span className="floating-star star-two">✳</span></div><div className="hero-index">01 — 04</div></section>
      <div className="section-rule"><span>THE MATCHER</span><span>01 / TELL US WHAT YOU NEED</span></div>
      <section id="matcher" className="matcher-layout"><div className="matcher-intro"><div className="step-number">01</div><h2>A book for<br/><em>this version</em><br/>of you.</h2><p>Choose what feels right. There are no wrong answers, and you can change your mind whenever you like.</p><div className="margin-note"><span>✳</span><span>Your mood is a good<br/>place to begin.</span></div></div>
        <form className="quiz" onSubmit={submit}>
          <div className="question-block"><div className="question-heading"><span>01</span><div><h3>What are you in the mood for?</h3><p>Pick the feeling you want to leave with.</p></div></div><div className="mood-grid">{moods.map((item) => <button type="button" key={item.id} className={`mood-card ${mood === item.id ? 'chosen' : ''}`} onClick={() => setMood(mood === item.id ? '' : item.id)}><span className="mood-icon">{item.icon}</span><span className="mood-label">{item.label}</span><span className="mood-note">{item.note}</span></button>)}</div></div>
          <div className="question-block"><div className="question-heading"><span>02</span><div><h3>Choose your pace</h3><p>How quickly should the pages turn?</p></div></div><PillGroup items={['slow', 'steady', 'fast']} value={pacing} onChange={setPacing}/></div>
          <div className="question-block"><div className="question-heading"><span>03</span><div><h3>How much time do you have?</h3><p>A small escape or a book to settle into.</p></div></div><PillGroup items={['short', 'medium', 'long']} value={length} onChange={setLength}/></div>
          <div className="question-block"><div className="question-heading"><span>04</span><div><h3>What would you like to explore?</h3><p>Choose as many as you like.</p></div></div><PillGroup items={themes} value={pickedThemes} onChange={setPickedThemes} multi/></div>
          <div className="question-block avoid-block"><div className="question-heading"><span>05</span><div><h3>Anything you’d rather skip?</h3><p>We’ll leave out books tagged with these topics.</p></div></div><PillGroup items={avoidList} value={avoid} onChange={setAvoid} multi/></div>
          <div className="submit-row"><button className="submit-button" type="submit" disabled={busy}>{busy ? 'Finding your books…' : 'Find my next read'} <Icon name="arrow"/></button><span className="privacy-note">No account needed. Just a good match.</span></div>
        </form>
      </section>
      <section className="results-section" id="results"><div className="section-rule"><span>{activeTab === 'saved' ? 'YOUR SHELF' : 'THE SHORTLIST'}</span><span>{activeTab === 'saved' ? `${saved.length} SAVED` : '02 / PICKED FOR YOU'}</span></div><div className="results-heading"><div><span className="eyebrow"><span className="eyebrow-line"/> {activeTab === 'saved' ? 'KEEP THESE CLOSE' : 'A FEW PLACES TO BEGIN'}</span><h2>{activeTab === 'saved' ? <>Your little<br/><em>reading shelf.</em></> : <>Stories for <em>this moment.</em></>}</h2></div><div className="results-side"><p>{activeTab === 'saved' ? 'The books you tucked away for another day.' : 'Every pick comes with a reason. Take what resonates, leave what doesn’t.'}</p><button className="reset-link" onClick={activeTab === 'saved' ? () => setActiveTab('discover') : loadSamples}>{activeTab === 'saved' ? 'Back to discovery ↗' : 'Load sample shelf ↗'}</button></div></div>
        {catalogNotice && <p className="catalog-notice">{catalogNotice}</p>}{error && <p className="error-note">{error}</p>}{authNotice && <p className="catalog-notice">{authNotice}</p>}
        {activeTab === 'saved' ? saved.length ? <div className="book-grid">{saved.map((book, i) => <BookCard key={book.external_id} book={book} index={i} saved onSave={toggleSaved}/>)}</div> : <div className="empty-state"><span>♡</span><h3>A shelf is a lovely thing to fill.</h3><p>Save a book from your shortlist and it’ll wait here for you.</p></div> : books.length ? <div className="book-grid">{books.map((book, i) => <BookCard key={book.external_id} book={book} index={i} saved={savedIds.has(book.external_id)} onSave={toggleSaved}/>)}</div> : <div className="empty-state"><span>✳</span><h3>Your shortlist is waiting.</h3><p>Pick a mood above, then let us find a few stories that meet you there.</p></div>}
        {books.length > 0 && activeTab === 'discover' && <button className="more-button" onClick={submit}>Try a different mix <span>↗</span></button>}
      </section>
      <section className="closing-note"><span className="closing-star">✳</span><p>Some days call for a plot twist.<br/>Some days call for a soft place to land.</p><span className="closing-signature">Either way, there’s a book for that.</span></section>
    </main>
    <footer><a href="#top" className="brand"><span className="brand-mark">r.</span><span>read<span className="brand-light">next</span></span></a><span>Made for the reader you are today.</span><span>© 2026 READNEXT</span></footer>
  </div>;
}
