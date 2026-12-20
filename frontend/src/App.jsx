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

function BookCard({ book, index, saved, onSave, onSelect }) {
  return <article className="book-card" role="button" tabIndex="0" aria-label={`Open details for ${book.title}`} onClick={() => onSelect(book)} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); onSelect(book); } }}>
    <div className="cover-wrap"><BookCover book={book} index={index}/><button className={`save-button ${saved ? 'is-saved' : ''}`} onClick={(event) => { event.stopPropagation(); onSave(book); }} aria-label={saved ? 'Remove saved book' : 'Save book'}><Icon name="bookmark"/></button></div>
    <div className="book-info">
      <div className="book-meta"><span>{book.length_bucket} read</span><i /> <span>{book.pacing} pace</span></div>
      <h3>{book.title}</h3><p className="author">by {book.author}</p>
      <p className="description">{book.description}</p>
      <div className="reason"><Icon name="spark"/><span>{book.reasons?.[0] || 'A thoughtful match for your reading mood'}</span></div>
      <button type="button" className="details-button" onClick={(event) => { event.stopPropagation(); onSelect(book); }}>See book details <span>↗</span></button>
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
  const [profile, setProfile] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState({ username: '', display_name: '', age_range: '', gender: '', region: '', favorite_themes: [], avoid_topics: [] });
  const [profileBusy, setProfileBusy] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);
  const [readingMinutes, setReadingMinutes] = useState('20');
  const [wheelRotation, setWheelRotation] = useState(0);
  const [wheelBusy, setWheelBusy] = useState(false);
  const [wheelLoading, setWheelLoading] = useState(true);
  const [wheelOptions, setWheelOptions] = useState([]);
  const [wheelBook, setWheelBook] = useState(null);
  const [wheelError, setWheelError] = useState('');
  const [wheelSeen, setWheelSeen] = useState(() => JSON.parse(localStorage.getItem('readnext-wheel-seen') || '[]'));
  const [comments, setComments] = useState([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentNotice, setCommentNotice] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const savedIds = useMemo(() => new Set(saved.map((book) => book.external_id)), [saved]);

  const updateSession = (nextSession) => {
    setSession(nextSession);
    if (nextSession) localStorage.setItem('readnext-session', JSON.stringify(nextSession));
    else localStorage.removeItem('readnext-session');
  };

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = fragment.get('access_token');
    const refreshToken = fragment.get('refresh_token');
    if (!accessToken) return;
    (async () => {
      try {
        const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${accessToken}` } });
        if (!response.ok) throw new Error('Email confirmation finished, but sign-in could not be completed. Please sign in again.');
        await response.json();
        updateSession(null);
        setAuthMode('signin'); setAccountOpen(true);
        setAuthNotice('Email confirmed! Go back to ReadNext and sign in.');
      } catch (err) { setAuthMode('signin'); setAccountOpen(true); setAuthNotice(err.message); }
      finally { window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.search}`); }
    })();
  }, []);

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
        const [shelfResponse, preferencesResponse, profileResponse] = await Promise.all([apiFetch('/me/shelf/'), apiFetch('/me/preferences/'), apiFetch('/me/profile/')]);
        if (!shelfResponse.ok || !preferencesResponse.ok || !profileResponse.ok) throw new Error('Could not sync your account data.');
        const entries = await shelfResponse.json();
        const remotePrefs = await preferencesResponse.json();
        const remoteProfile = await profileResponse.json();
        if (cancelled) return;
        const remoteBooks = entries.map((entry) => entry.book);
        const merged = [...remoteBooks];
        for (const book of saved) if (!merged.some((item) => item.external_id === book.external_id)) merged.push(book);
        setSaved(merged);
        setProfile(remoteProfile.profile);
        if (remoteProfile.profile) {
          setProfileDraft(remoteProfile.profile);
          setPickedThemes(remoteProfile.profile.favorite_themes || []);
          setAvoid(remoteProfile.profile.avoid_topics || []);
        } else {
          const emailName = session?.user?.email?.split('@')[0] || '';
          setProfileDraft((old) => ({ ...old, username: emailName.toLowerCase().replace(/[^a-z0-9_.]/g, '').slice(0, 24), display_name: emailName }));
          setProfileOpen(true);
        }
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
    event?.preventDefault(); setError(''); setActiveTab('discover');
    if (!mood && !pacing && !length && !pickedThemes.length && !avoid.length) {
      setError('Choose at least one mood, pace, length, theme, or topic to avoid. Then I can match books to you.');
      return;
    }
    setBusy(true);
    try {
      const preferences = { mood, pacing, length, themes: pickedThemes, avoid, limit: 12 };
      const response = await apiFetch('/recommendations/', { method: 'POST', body: JSON.stringify(preferences) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.detail || `The book service returned ${response.status}.`);
      setBooks(payload);
      if (!payload.length) setError('No books matched those choices. Try removing one of the topics to avoid.');
      if (session) await apiFetch('/me/preferences/', { method: 'PUT', body: JSON.stringify({ preferences }) });
    } catch (e) { setError(`${e.message} Check that the API is running and VITE_API_BASE_URL is set.`); }
    finally { setBusy(false); }
  };
  const saveProfile = async (event) => {
    event.preventDefault(); setProfileBusy(true); setAuthNotice('');
    try {
      const response = await apiFetch('/me/profile/', { method: 'PUT', body: JSON.stringify(profileDraft) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.username?.[0] || data.detail || 'Could not save your profile.');
      setProfile(data.profile); setProfileDraft(data.profile);
      setPickedThemes(data.profile.favorite_themes || []); setAvoid(data.profile.avoid_topics || []);
      setProfileOpen(false); setAuthNotice('Profile saved. Your favorite themes and topics to skip will shape your matches.');
    } catch (err) { setAuthNotice(err.message); }
    finally { setProfileBusy(false); }
  };
  const openBook = async (book) => { setSelectedBook(book); setComments([]); setCommentNotice('Loading reader notes…'); setCommentDraft(''); };
  const fetchWheelOptions = async (excludeIds = []) => {
    const params = new URLSearchParams({ exclude: [...new Set(excludeIds)].slice(-300).join(','), avoid: avoid.join(',') });
    const response = await apiFetch(`/recommendations/spin/?${params}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || 'Could not load fresh books for the wheel.');
    return data.options || [];
  };
  useEffect(() => {
    let cancelled = false;
    fetchWheelOptions([...wheelSeen, ...saved.map((book) => book.external_id)])
      .then((options) => { if (!cancelled) setWheelOptions(options); })
      .catch((err) => { if (!cancelled) setWheelError(err.message); })
      .finally(() => { if (!cancelled) setWheelLoading(false); });
    return () => { cancelled = true; };
  }, []);
  const spinWheel = async () => {
    if (wheelBusy || wheelLoading) return;
    setWheelBusy(true); setWheelError('');
    try {
      const baseExcluded = [...new Set([...wheelSeen, ...saved.map((book) => book.external_id), ...books.map((book) => book.external_id), ...(wheelBook ? [wheelBook.external_id] : [])])];
      const options = wheelOptions.length ? wheelOptions : await fetchWheelOptions(baseExcluded);
      if (!options.length) throw new Error('You’ve spun through the available books. Choose “Start fresh” to spin again.');
      setWheelOptions(options);
      const targetIndex = Math.floor(Math.random() * options.length);
      const targetAngle = (360 - (targetIndex * 60 + 30) + 360) % 360;
      const extraTurn = (targetAngle - (wheelRotation % 360) + 360) % 360;
      setWheelRotation(wheelRotation + 5 * 360 + extraTurn);
      await new Promise((resolve) => setTimeout(resolve, 1650));
      const picked = options[targetIndex];
      setWheelBook(picked);
      const nextSeen = [...new Set([...wheelSeen, ...options.map((book) => book.external_id)])];
      setWheelSeen(nextSeen); localStorage.setItem('readnext-wheel-seen', JSON.stringify(nextSeen));
      try {
        const freshOptions = await fetchWheelOptions([...nextSeen, ...saved.map((book) => book.external_id), ...books.map((book) => book.external_id), picked.external_id]);
        setWheelOptions(freshOptions);
        if (!freshOptions.length) setWheelError('You’ve seen all the current books. Choose “Start fresh” to spin again.');
      } catch (err) { setWheelOptions([]); setWheelError(err.message); }
    } catch (err) { setWheelError(err.message); }
    finally { setWheelBusy(false); }
  };
  const resetWheel = async () => {
    setWheelSeen([]); localStorage.removeItem('readnext-wheel-seen'); setWheelBook(null); setWheelError(''); setWheelLoading(true);
    try { setWheelOptions(await fetchWheelOptions([...saved.map((book) => book.external_id), ...books.map((book) => book.external_id)])); }
    catch (err) { setWheelOptions([]); setWheelError(err.message); }
    finally { setWheelLoading(false); }
  };
  useEffect(() => {
    if (!selectedBook) return;
    let cancelled = false;
    apiFetch(`/books/${encodeURIComponent(selectedBook.external_id)}/comments/`).then(async (response) => {
      const data = await response.json();
      if (!cancelled) { setComments(response.ok ? data : []); setCommentNotice(response.ok ? '' : 'Reader notes are unavailable right now.'); }
    }).catch(() => { if (!cancelled) setCommentNotice('Reader notes are unavailable right now.'); });
    return () => { cancelled = true; };
  }, [selectedBook?.external_id]);
  const submitComment = async (event) => {
    event.preventDefault(); if (!session) { setCommentNotice('Sign in to leave a reader note.'); return; }
    setCommentBusy(true); setCommentNotice('');
    try { const response = await apiFetch(`/books/${encodeURIComponent(selectedBook.external_id)}/comments/`, { method: 'POST', body: JSON.stringify({ body: commentDraft }) }); const data = await response.json(); if (!response.ok) throw new Error(data.detail || data.body?.[0] || 'Could not post your note.'); setComments((old) => [data, ...old]); setCommentDraft(''); }
    catch (err) { setCommentNotice(err.message); } finally { setCommentBusy(false); }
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
      const authBody = { email: authEmail, password: authPassword };
      if (authMode === 'signup') authBody.options = { emailRedirectTo: `${window.location.origin}/` };
      const response = await fetch(`${SUPABASE_URL}${endpoint}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify(authBody) });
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
    <header className="topbar"><a href="#top" className="brand"><span className="brand-mark">r.</span><span>read<span className="brand-light">next</span></span></a><nav><button className={activeTab === 'discover' ? 'nav-active' : ''} onClick={() => setActiveTab('discover')}>Discover</button><button className={activeTab === 'saved' ? 'nav-active' : ''} onClick={() => setActiveTab('saved')}>My shelf <span className="saved-count">{saved.length}</span></button></nav><div className="account-actions">{session ? <><button className="profile-name" onClick={() => setProfileOpen(true)}>{profile?.display_name || profile?.username || 'Your profile'}{profile?.username && <small>@{profile.username}</small>}</button><button className="account-button" onClick={async () => { if (supabaseReady) await fetch(`${SUPABASE_URL}/auth/v1/logout`, { method: 'POST', headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${session.access_token}` } }); updateSession(null); setProfile(null); setAuthNotice('Signed out. Your guest shelf stays on this device.'); }}>Sign out</button></> : <button className="account-button" onClick={() => setAccountOpen(true)}>Sign in</button>}</div><div className="top-note"><span className="status-dot"/> a little less scrolling, a little more reading</div></header>
    {profileOpen && session && <div className="account-backdrop" role="presentation" onClick={() => profile && setProfileOpen(false)}><section className="account-panel profile-panel" role="dialog" aria-modal="true" aria-labelledby="profile-title" onClick={(event) => event.stopPropagation()}><button className="account-close" onClick={() => profile && setProfileOpen(false)} aria-label="Close">×</button><span className="eyebrow">A LITTLE ABOUT YOU</span><h2 id="profile-title">Your reader profile.</h2><p>Choose a name and username. Favorite themes and topics to skip help personalize recommendations. Other details are optional.</p><form onSubmit={saveProfile}><label>Display name<input required maxLength="80" value={profileDraft.display_name} onChange={(e) => setProfileDraft({...profileDraft, display_name:e.target.value})}/></label><label>Username<input required maxLength="24" value={profileDraft.username} onChange={(e) => setProfileDraft({...profileDraft, username:e.target.value})}/></label><label>Age range <select value={profileDraft.age_range} onChange={(e)=>setProfileDraft({...profileDraft, age_range:e.target.value})}><option value="">Prefer not to say</option><option value="18-24">18–24</option><option value="25-34">25–34</option><option value="35-44">35–44</option><option value="45+">45+</option><option value="prefer_not_to_say">Prefer not to say</option></select></label><label>Gender (optional)<input maxLength="40" placeholder="Prefer not to say" value={profileDraft.gender} onChange={(e)=>setProfileDraft({...profileDraft, gender:e.target.value})}/></label><label>Country or region (optional)<input maxLength="100" placeholder="e.g. India" value={profileDraft.region} onChange={(e)=>setProfileDraft({...profileDraft, region:e.target.value})}/></label><div className="profile-pills"><span>Favorite themes</span><PillGroup items={themes} value={profileDraft.favorite_themes || []} onChange={(v)=>setProfileDraft({...profileDraft,favorite_themes:v})} multi/></div><div className="profile-pills"><span>Topics to avoid</span><PillGroup items={avoidList} value={profileDraft.avoid_topics || []} onChange={(v)=>setProfileDraft({...profileDraft,avoid_topics:v})} multi/></div><p className="privacy-note">Only favorite themes and topics to avoid currently affect book matching. Age, gender, and region are optional and do not change recommendations.</p><button className="submit-button" disabled={profileBusy}>{profileBusy ? 'Saving…' : 'Save my profile'} <Icon name="arrow"/></button></form>{authNotice && <p className="auth-notice" role="status">{authNotice}</p>}</section></div>}
    {accountOpen && <div className="account-backdrop" role="presentation" onClick={() => setAccountOpen(false)}><section className="account-panel" role="dialog" aria-modal="true" aria-labelledby="account-title" onClick={(event) => event.stopPropagation()}><button className="account-close" onClick={() => setAccountOpen(false)} aria-label="Close">×</button><span className="eyebrow">YOUR READNEXT ACCOUNT</span><h2 id="account-title">{authMode === 'signup' ? 'Make a little space.' : 'Welcome back.'}</h2><p>Sign in to sync your shelf and save your reading mood.</p><form onSubmit={submitAuth}><label>Email<input required type="email" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} /></label><label>Password<input required minLength="8" type="password" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} /></label><button className="submit-button" disabled={authBusy || !supabaseReady}>{authBusy ? 'One moment…' : authMode === 'signup' ? 'Create account' : 'Sign in'} <Icon name="arrow"/></button></form>{authNotice && <p className="auth-notice" role="status">{authNotice}</p>}<button className="reset-link" onClick={() => { setAuthNotice(''); setAuthMode(authMode === 'signup' ? 'signin' : 'signup'); }}>{authMode === 'signup' ? 'Already have an account? Sign in' : 'New to ReadNext? Create an account'}</button>{!supabaseReady && <p className="privacy-note">Accounts turn on after you add the Supabase project values in your local .env.</p>}</section></div>}
    <main id="top">
      <section className="hero"><div className="hero-copy"><span className="eyebrow"><span className="eyebrow-line"/> YOUR NEXT CHAPTER STARTS HERE</span><h1>Find the book<br/>for <em>right now.</em></h1><p>Not just your usual genre. The mood, the pace, the kind of story you need today.</p><button className="text-link" onClick={() => document.getElementById('matcher')?.scrollIntoView({ behavior: 'smooth' })}>Build my reading mood <span>↓</span></button></div><div className="hero-art" aria-hidden="true"><div className="sun-disc"/><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-book book-back"><span>THE ART<br/>OF NOTICING</span></div><div className="hero-book book-front"><span className="mini-label">A NOVEL</span><span className="front-mark">R</span><span className="front-title">somewhere<br/>soft to land</span><span className="mini-author">A READNEXT MOMENT</span></div><div className="art-caption"><span>01 / THE FEELING</span><span>your story, your season</span></div><span className="floating-star star-one">✳</span><span className="floating-star star-two">✳</span></div><div className="hero-index">01 — 04</div></section>
      <div className="section-rule"><span>THE MATCHER</span><span>01 / TELL US WHAT YOU NEED</span></div>
      <section id="matcher" className="matcher-layout"><div className="matcher-intro"><div className="step-number">01</div><h2>A book for<br/><em>this version</em><br/>of you.</h2><p>Choose what feels right. There are no wrong answers, and you can change your mind whenever you like.</p><div className="margin-note"><span>✳</span><span>Your mood is a good<br/>place to begin.</span></div><section className="wheel-widget" aria-labelledby="wheel-title"><span className="eyebrow"><span className="eyebrow-line"/> THE READNEXT WHEEL</span><h3 id="wheel-title">Let chance<br/><em>choose your next read.</em></h3><p>Spin for a fresh book pick. No quiz needed.</p><div className="wheel-stage"><span className="wheel-pointer" aria-hidden="true"/><div className="spin-wheel" style={{transform: `rotate(${wheelRotation}deg)`}} aria-label={`Wheel with ${wheelOptions.length} book suggestions`}>{(wheelOptions.length ? wheelOptions : Array.from({length:6},(_,index)=>({external_id:`placeholder-${index}`,title:wheelLoading ? 'Loading books' : 'Fresh book'}))).slice(0,6).map((book,index)=><span key={book.external_id} title={`${book.title} by ${book.author || 'Unknown author'}`} className={`wheel-label wheel-label-${index}`} style={{transform:`rotate(${-wheelRotation}deg)`}}><strong>{book.title}</strong><small>{book.author || 'Unknown author'}</small></span>)}</div><button type="button" className="wheel-center" onClick={spinWheel} disabled={wheelBusy || wheelLoading || !wheelOptions.length}>{wheelLoading ? '…' : wheelBusy ? '…' : 'SPIN'}</button></div><p className="wheel-queue-note" aria-live="polite">{wheelLoading ? 'Finding books for your wheel…' : wheelOptions.length ? `${wheelOptions.length} fresh books on the wheel` : 'No fresh books loaded yet.'}</p>{wheelError && <p className="wheel-error" role="status">{wheelError}</p>}{wheelBook && <article className="wheel-result"><span className="eyebrow">YOUR SURPRISE PICK</span><h4>{wheelBook.title}</h4><p className="author">by {wheelBook.author}</p><p>{wheelBook.reasons?.[0]}</p><div className="wheel-result-actions"><button type="button" onClick={()=>openBook(wheelBook)}>Book details ↗</button><button type="button" onClick={()=>toggleSaved(wheelBook)}>{savedIds.has(wheelBook.external_id) ? 'Saved ✓' : 'Save book ♡'}</button></div></article>}<button type="button" className="wheel-reset" onClick={resetWheel} disabled={wheelBusy || wheelLoading}>Start fresh</button></section></div>
        <form className="quiz" onSubmit={submit}>
          <div className="question-block"><div className="question-heading"><span>01</span><div><h3>What are you in the mood for?</h3><p>Pick the feeling you want to leave with.</p></div></div><div className="mood-grid">{moods.map((item) => <button type="button" key={item.id} className={`mood-card ${mood === item.id ? 'chosen' : ''}`} onClick={() => setMood(mood === item.id ? '' : item.id)}><span className="mood-icon">{item.icon}</span><span className="mood-label">{item.label}</span><span className="mood-note">{item.note}</span></button>)}</div></div>
          <div className="question-block"><div className="question-heading"><span>02</span><div><h3>Choose your pace</h3><p>How quickly should the pages turn?</p></div></div><PillGroup items={['slow', 'steady', 'fast']} value={pacing} onChange={setPacing}/></div>
          <div className="question-block"><div className="question-heading"><span>03</span><div><h3>How much time do you have?</h3><p>A small escape or a book to settle into.</p></div></div><PillGroup items={['short', 'medium', 'long']} value={length} onChange={setLength}/></div>
          <div className="question-block"><div className="question-heading"><span>04</span><div><h3>What would you like to explore?</h3><p>Choose as many as you like.</p></div></div><PillGroup items={themes} value={pickedThemes} onChange={setPickedThemes} multi/></div>
          <div className="question-block avoid-block"><div className="question-heading"><span>05</span><div><h3>Anything you’d rather skip?</h3><p>We’ll leave out books tagged with these topics.</p></div></div><PillGroup items={avoidList} value={avoid} onChange={setAvoid} multi/></div>
          <div className="question-block"><div className="question-heading"><span>06</span><div><h3>How long is your reading moment?</h3><p>We’ll estimate how many pages you might get through. About 25 pages an hour.</p></div></div><PillGroup items={[{id:'15',label:'15 min'},{id:'20',label:'20 min'},{id:'30',label:'30 min'},{id:'45',label:'45 min'}]} value={readingMinutes} onChange={setReadingMinutes}/></div>
          <div className="submit-row"><button className="submit-button" type="submit" disabled={busy}>{busy ? 'Finding your books…' : 'Find my next read'} <Icon name="arrow"/></button><span className="privacy-note">No account needed. Just a good match.</span></div>
        </form>
      </section>
      <section className="results-section" id="results"><div className="section-rule"><span>{activeTab === 'saved' ? 'YOUR SHELF' : 'THE SHORTLIST'}</span><span>{activeTab === 'saved' ? `${saved.length} SAVED` : '02 / PICKED FOR YOU'}</span></div><div className="results-heading"><div><span className="eyebrow"><span className="eyebrow-line"/> {activeTab === 'saved' ? 'KEEP THESE CLOSE' : 'A FEW PLACES TO BEGIN'}</span><h2>{activeTab === 'saved' ? <>Your little<br/><em>reading shelf.</em></> : <>Stories for <em>this moment.</em></>}</h2></div><div className="results-side"><p>{activeTab === 'saved' ? 'The books you tucked away for another day.' : 'Every pick comes with a reason. Take what resonates, leave what doesn’t.'}</p><button className="reset-link" onClick={activeTab === 'saved' ? () => setActiveTab('discover') : loadSamples}>{activeTab === 'saved' ? 'Back to discovery ↗' : 'Load sample shelf ↗'}</button></div></div>
        {catalogNotice && <p className="catalog-notice">{catalogNotice}</p>}{error && <p className="error-note">{error}</p>}{authNotice && <p className="catalog-notice">{authNotice}</p>}
        {activeTab === 'saved' ? saved.length ? <div className="book-grid">{saved.map((book, i) => <BookCard key={book.external_id} book={book} index={i} saved onSave={toggleSaved} onSelect={openBook}/>)}</div> : <div className="empty-state"><span>♡</span><h3>A shelf is a lovely thing to fill.</h3><p>Save a book from your shortlist and it’ll wait here for you.</p></div> : books.length ? <div className="book-grid">{books.map((book, i) => <BookCard key={book.external_id} book={book} index={i} saved={savedIds.has(book.external_id)} onSave={toggleSaved} onSelect={openBook}/>)}</div> : <div className="empty-state"><span>✳</span><h3>Your shortlist is waiting.</h3><p>Pick a mood above, then let us find a few stories that meet you there.</p></div>}
        {books.length > 0 && activeTab === 'discover' && <button className="more-button" onClick={submit}>Try a different mix <span>↗</span></button>}
      </section>
      {selectedBook && <div className="account-backdrop book-backdrop" role="presentation" onClick={() => setSelectedBook(null)}><section className="book-detail" role="dialog" aria-modal="true" aria-labelledby="book-detail-title" onClick={(event) => event.stopPropagation()}><button className="account-close" onClick={() => setSelectedBook(null)} aria-label="Close book details">×</button><div className="detail-cover"><BookCover book={selectedBook}/></div><div className="detail-copy"><span className="eyebrow">A READNEXT PICK</span><h2 id="book-detail-title">{selectedBook.title}</h2><p className="author">by {selectedBook.author}</p><p>{selectedBook.description || 'A story waiting to be discovered.'}</p><div className="detail-facts"><span>{selectedBook.page_count ? `${selectedBook.page_count} pages` : `${selectedBook.length_bucket} read`}</span><span>{selectedBook.pacing} pace</span><span>{selectedBook.length_bucket} read</span></div>{selectedBook.page_count > 0 && <p className="session-estimate">For a {readingMinutes}-minute reading moment: about {Math.max(1, Math.round(Number(readingMinutes) * 25 / 60))} pages at an estimated 25 pages/hour. Actual pace varies.</p>}<h3>Why it may fit</h3><p>{selectedBook.reasons?.join(' · ') || 'A thoughtful match for your reading mood.'}</p>{selectedBook.theme_tags?.length > 0 && <><h3>Themes</h3><p>{selectedBook.theme_tags.join(' · ')}</p></>}{selectedBook.content_notes?.length > 0 && <><h3>Content notes</h3><p>{selectedBook.content_notes.join(' · ')}</p></>}<div className="community-section"><h3>Reader notes</h3><p className="privacy-note">Share a kind, spoiler-aware thought with the ReadNext community.</p><form onSubmit={submitComment}><textarea value={commentDraft} onChange={(e)=>setCommentDraft(e.target.value)} maxLength="800" placeholder={session ? 'What did you think of this book?' : 'Sign in to join the conversation.'} disabled={!session}/><button className="submit-button" disabled={!session || commentBusy || !commentDraft.trim()}>{commentBusy ? 'Posting…' : 'Post note'} <Icon name="arrow"/></button></form>{commentNotice && <p className="privacy-note">{commentNotice}</p>}{comments.map((comment)=><article className="reader-comment" key={comment.id}><div><strong>@{comment.username}</strong><time>{new Date(comment.created_at).toLocaleDateString()}</time></div><p>{comment.body}</p>{session && profile?.username === comment.username && <button className="comment-delete" onClick={async()=>{const r=await apiFetch(`/community/comments/${comment.id}/`,{method:'DELETE'});if(r.ok)setComments((old)=>old.filter((c)=>c.id!==comment.id));}}>Delete my note</button>}</article>)}</div><a className="details-button find-book-link" href={`https://www.google.com/search?q=${encodeURIComponent(`${selectedBook.title} ${selectedBook.author} book`)}`} target="_blank" rel="noreferrer">Find this book <span>↗</span></a></div></section></div>}
      <section className="closing-note"><span className="closing-star">✳</span><p>Some days call for a plot twist.<br/>Some days call for a soft place to land.</p><span className="closing-signature">Either way, there’s a book for that.</span></section>
    </main>
    <footer><a href="#top" className="brand"><span className="brand-mark">r.</span><span>read<span className="brand-light">next</span></span></a><span>Made for the reader you are today.</span><span>© 2026 READNEXT</span></footer>
  </div>;
}
