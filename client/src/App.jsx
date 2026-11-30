import { useEffect, useMemo, useState } from 'react';
import {
  Camera, Globe, Smartphone, Monitor, Download, FileText, Image as ImageIcon,
  LoaderCircle, CheckCircle2, AlertCircle, ExternalLink, RefreshCw, ShieldCheck
} from 'lucide-react';
import { createJob, getJob, assetUrl, downloadUrl } from './api.js';

function Stat({ label, value }) {
  return <div className="stat"><strong>{value}</strong><span>{label}</span></div>;
}

export default function App() {
  const [url, setUrl] = useState('');
  const [maxPages, setMaxPages] = useState(20);
  const [mode, setMode] = useState('both');
  const [jobId, setJobId] = useState('');
  const [job, setJob] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [galleryMode, setGalleryMode] = useState('desktop');

  async function startScan(e) {
    e.preventDefault();
    setError('');
    setJob(null);
    setJobId('');
    setBusy(true);
    try {
      const result = await createJob({ url, maxPages: Number(maxPages), mode });
      setJobId(result.jobId);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!jobId) return;
    let alive = true;
    let timer;
    const poll = async () => {
      try {
        const result = await getJob(jobId);
        if (!alive) return;
        setJob(result);
        if (['completed', 'failed'].includes(result.status)) {
          setBusy(false);
          return;
        }
        timer = setTimeout(poll, 1200);
      } catch (err) {
        if (alive) { setError(err.message); setBusy(false); }
      }
    };
    poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [jobId]);

  const successful = useMemo(() => (job?.pages || []).filter(p => !p.error), [job]);
  const failed = useMemo(() => (job?.pages || []).filter(p => p.error), [job]);
  const canShowMobile = mode !== 'desktop';
  const canShowDesktop = mode !== 'mobile';

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-mark"><Camera size={20}/></span><span>SiteSnap <b>AI</b></span></a>
        <div className="top-meta"><span className="status-dot"/> LOCAL-FIRST · OPEN SOURCE</div>
      </header>

      <main className="container">
        <section className="hero">
          <div className="eyebrow"><ShieldCheck size={14}/> WEBSITE DOCUMENTATION WORKSPACE</div>
          <h1>Every page.<br/><span>Captured automatically.</span></h1>
          <p>Discover public pages, capture full-page screenshots, and package your website into an AI-ready visual report.</p>
        </section>

        <section className="panel scan-panel">
          <form onSubmit={startScan}>
            <label htmlFor="site-url">Website URL</label>
            <div className="url-field"><Globe size={19}/><input id="site-url" type="url" placeholder="https://your-project.example" value={url} onChange={e => setUrl(e.target.value)} required /></div>
            <div className="form-grid">
              <div><label htmlFor="limit">Maximum pages</label><input id="limit" type="number" min="1" max="100" value={maxPages} onChange={e => setMaxPages(e.target.value)} /></div>
              <div><label htmlFor="mode">Capture devices</label><select id="mode" value={mode} onChange={e => {setMode(e.target.value); setGalleryMode(e.target.value === 'mobile' ? 'mobile' : 'desktop');}}><option value="both">Desktop + Mobile</option><option value="desktop">Desktop only</option><option value="mobile">Mobile only</option></select></div>
            </div>
            <button className="primary-button" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={18}/> Scanning website…</> : <><Camera size={18}/> Start website scan</>}</button>
            <p className="hint">Only scan websites you own or have permission to inspect. Private networks and cross-origin requests are blocked.</p>
          </form>
          {error && <div className="alert error"><AlertCircle size={17}/>{error}</div>}
        </section>

        {job && <section className="panel results-panel">
          <div className="section-title"><div><div className="eyebrow">SCAN JOB</div><h2>Capture progress</h2></div><span className={`pill ${job.status}`}>{job.status}</span></div>
          <div className="progress-meta"><span>{job.completedPages || 0} of {job.totalPages || 0} pages processed</span><b>{job.progress || 0}%</b></div>
          <div className="progress-track"><div className="progress-fill" style={{width:`${job.progress || 0}%`}}/></div>
          {job.status === 'failed' && <div className="alert error"><AlertCircle size={17}/>{job.error || 'The scan failed.'}</div>}
          <div className="stats-grid">
            <Stat label="Discovered / processed" value={job.totalPages ?? 0}/>
            <Stat label="Successful pages" value={successful.length}/>
            <Stat label="Failed pages" value={failed.length}/>
          </div>

          {job.status === 'completed' && <>
            <div className="section-title gallery-heading"><div><div className="eyebrow">OUTPUT</div><h2>Download your report</h2></div></div>
            <div className="download-grid">
              <a className="download-card" href={downloadUrl(jobId,'zip')}><Download/><b>Complete ZIP</b><small>Screenshots + reports</small></a>
              <a className="download-card" href={downloadUrl(jobId,'pdf')}><FileText/><b>PDF report</b><small>Page-by-page overview</small></a>
              {canShowDesktop && <a className="download-card" href={downloadUrl(jobId,'desktop')}><ImageIcon/><b>Desktop contact sheet</b><small>Visual page overview</small></a>}
              {canShowMobile && <a className="download-card" href={downloadUrl(jobId,'mobile')}><Smartphone/><b>Mobile contact sheet</b><small>Mobile page overview</small></a>}
              <a className="download-card" href={downloadUrl(jobId,'report')}><FileText/><b>JSON report</b><small>Page URLs and metadata</small></a>
            </div>

            <div className="section-title gallery-heading"><div><div className="eyebrow">SCREENSHOT REVIEW</div><h2>Captured pages</h2></div></div>
            {mode === 'both' && <div className="tabs"><button className={galleryMode==='desktop'?'active':''} onClick={()=>setGalleryMode('desktop')}><Monitor size={15}/> Desktop</button><button className={galleryMode==='mobile'?'active':''} onClick={()=>setGalleryMode('mobile')}><Smartphone size={15}/> Mobile</button></div>}
            <div className="gallery">
              {successful.map((page, i) => {
                const file = page.screenshots?.[galleryMode];
                if (!file) return null;
                const name = file.split(/[\\/]/).pop();
                return <article className="shot-card" key={`${page.url}-${i}`}>
                  <a href={assetUrl(jobId,galleryMode,name)} target="_blank" rel="noreferrer" className="shot-image"><img loading="lazy" src={assetUrl(jobId,galleryMode,name)} alt={`Screenshot of ${page.title || page.url}`}/><span><ExternalLink size={14}/> Open full image</span></a>
                  <div className="shot-info"><b>{page.title || 'Untitled page'}</b><small>{page.url}</small><span className="success-label"><CheckCircle2 size={13}/> Captured</span></div>
                </article>;
              })}
            </div>
            {failed.length > 0 && <div className="failed-list"><h3>Pages with errors</h3>{failed.map((p,i)=><div key={i}><AlertCircle size={15}/><span>{p.url}</span><small>{p.error}</small></div>)}</div>}
          </>}
          {job.status === 'running' && <p className="live-note"><LoaderCircle className="spin" size={15}/> The browser worker is visiting pages and saving screenshots.</p>}
        </section>}

        <footer><span>SiteSnap AI</span><span>Built with Playwright · React · Node.js · No paid APIs</span></footer>
      </main>
    </div>
  );
}
