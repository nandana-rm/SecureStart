import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import { formatRelativeTime } from '../utils/urlValidator';
import {
  Radar,
  Globe,
  FileCode2,
  FormInput,
  Cpu,
  Play,
  ShieldCheck,
  RefreshCw,
  ArrowRight,
  ExternalLink,
  Search,
  Lock,
  Server,
  Network,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Clock,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

export default function AttackSurfaceMap() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    websites,
    attackSurfaceMaps,
    fetchAttackSurfaceMap,
    runReconnaissance,
    setActiveWebsiteId,
  } = useSecurity();

  const initialSite =
    (id && websites.find((w) => w.website_id === id)) ||
    websites.find((w) => w.is_verified) ||
    websites[0];

  const [selectedSiteId, setSelectedSiteId] = useState(initialSite?.website_id || '');
  const [activeTab, setActiveTab] = useState('pages'); // pages | forms | endpoints | tech
  const [maxDepth, setMaxDepth] = useState(2);
  const [maxPages, setMaxPages] = useState(25);
  const [endpointFilter, setEndpointFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [running, setRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (id) {
      setSelectedSiteId(id);
    } else if (!selectedSiteId && websites.length > 0) {
      const preferred = websites.find((w) => w.is_verified) || websites[0];
      setSelectedSiteId(preferred.website_id);
    }
  }, [id, websites, selectedSiteId]);

  const currentSite = websites.find((w) => w.website_id === selectedSiteId) || initialSite;
  const surfaceMap = currentSite ? attackSurfaceMaps[currentSite.website_id] : null;

  useEffect(() => {
    if (currentSite?.website_id && currentSite.is_verified) {
      fetchAttackSurfaceMap(currentSite.website_id);
    }
  }, [currentSite?.website_id, currentSite?.is_verified]);

  const handleRunRecon = async () => {
    if (!currentSite) return;
    setErrorMsg('');
    setRunning(true);
    const res = await runReconnaissance(currentSite.website_id, {
      max_depth: Number(maxDepth),
      max_pages: Number(maxPages),
      use_playwright: true,
    });
    setRunning(false);
    if (!res.success && res.error) {
      setErrorMsg(res.error);
    }
  };

  if (!currentSite) {
    return (
      <div className="linear-card p-10 text-center space-y-4 animate-fade-in">
        <div className="w-12 h-12 rounded-2xl bg-lavender/10 border border-lavender/25 text-lavender flex items-center justify-center mx-auto">
          <Radar className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white">No Website Available for Mapping</h2>
        <p className="text-xs text-charcoal-400 max-w-md mx-auto">
          Register and verify a website first to explore its pages, endpoints, forms, and technologies.
        </p>
        <Link
          to="/websites"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-lavender text-charcoal-950 font-bold text-xs shadow-card-glow"
        >
          Go to My Websites
        </Link>
      </div>
    );
  }

  const summary = surfaceMap?.summary || {
    pages_count: 0,
    endpoints_count: 0,
    forms_count: 0,
    inputs_count: 0,
    technologies_count: 0,
    dns_records_count: 0,
  };

  const pages = surfaceMap?.pages || [];
  const forms = surfaceMap?.forms || [];
  const endpoints = surfaceMap?.endpoints || [];
  const technologies = surfaceMap?.technologies || [];
  const baselineHeaders = surfaceMap?.baseline_headers || {};
  const dnsRecords = surfaceMap?.dns_records || [];
  const tlsMetadata = surfaceMap?.tls_metadata || {};

  const filteredPages = pages.filter((p) =>
    !searchQuery.trim()
      ? true
      : (p.url || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.title || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredEndpoints = endpoints.filter((ep) => {
    const matchesType = endpointFilter === 'ALL' || ep.endpoint_type === endpointFilter;
    const matchesSearch =
      !searchQuery.trim() ||
      (ep.path || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ep.method || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  const filteredForms = forms.filter((f) =>
    !searchQuery.trim()
      ? true
      : (f.action || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (f.purpose || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (f.inputs || []).some((inp) => (inp.name || '').toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Recon Command Header */}
      <section className="linear-card p-5 sm:p-6 bg-gradient-to-br from-charcoal-850 via-[#171824] to-lavender/[0.08] cyber-grid-bg relative overflow-hidden">
        <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-lavender/[0.08] blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-lavender/10 border border-lavender/25 text-[10px] font-bold text-lavender uppercase tracking-wider">
                <Radar className="w-3 h-3" /> Module 1 • Attack Surface Discovery
              </span>
              <StatusBadge status={currentSite.is_verified} type="verification" />
              {surfaceMap?.crawler_engine && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-charcoal-900 border border-white/[0.08] text-charcoal-300">
                  Engine: {surfaceMap.crawler_engine}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight truncate">
                {currentSite.domain}
              </h2>
              <a
                href={currentSite.url}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-mono text-charcoal-400 hover:text-lavender inline-flex items-center gap-1"
              >
                {currentSite.url} <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <p className="text-xs text-charcoal-300">
              Maps accessible pages, endpoints, forms, inputs, technologies, and baseline HTTP/DNS/TLS profile prior to Module 2 scanning.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {currentSite.is_verified ? (
              <>
                <button
                  type="button"
                  onClick={handleRunRecon}
                  disabled={running}
                  className="px-4 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow inline-flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
                  {running ? 'Crawling & Mapping...' : surfaceMap?.last_mapped_at ? 'Re-Map Attack Surface' : 'Map Attack Surface'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveWebsiteId(currentSite.website_id);
                    navigate('/scans');
                  }}
                  className="px-4 py-2.5 rounded-xl border border-white/[0.1] hover:border-lavender/40 bg-charcoal-900/80 hover:bg-charcoal-800 text-white font-semibold text-xs inline-flex items-center gap-1.5 transition"
                >
                  <span>Handoff to Security Scan</span>
                  <ArrowRight className="w-3.5 h-3.5 text-lavender" />
                </button>
              </>
            ) : (
              <Link
                to={`/websites/${currentSite.website_id}/verify`}
                className="px-4 py-2.5 rounded-xl bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-xs shadow-peach-glow inline-flex items-center gap-1.5 transition"
              >
                <ShieldCheck className="w-4 h-4" /> Verify Allowlist First
              </Link>
            )}
          </div>
        </div>

        {/* Target Switcher Pills & Crawl Controls */}
        <div className="relative z-10 mt-5 pt-4 border-t border-white/[0.07] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 shrink-0">
              Target:
            </span>
            {websites.map((site) => (
              <button
                key={site.website_id}
                type="button"
                onClick={() => {
                  setSelectedSiteId(site.website_id);
                  setErrorMsg('');
                }}
                className={`px-3 py-1 rounded-xl text-[11px] font-semibold border transition inline-flex items-center gap-1.5 shrink-0 ${
                  site.website_id === currentSite.website_id
                    ? 'bg-lavender/15 text-white border-lavender/40'
                    : 'bg-charcoal-900/75 text-charcoal-300 border-white/[0.06] hover:text-white'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    site.is_verified ? 'bg-cyber-green' : 'bg-cyber-amber'
                  }`}
                />
                <span className="font-mono">{site.domain}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-charcoal-300 shrink-0">
            <label className="inline-flex items-center gap-1.5">
              <span className="text-charcoal-400 font-semibold">Depth:</span>
              <select
                value={maxDepth}
                onChange={(e) => setMaxDepth(Number(e.target.value))}
                className="bg-charcoal-900 border border-white/[0.08] rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-lavender"
              >
                <option value={1}>1 Level</option>
                <option value={2}>2 Levels</option>
                <option value={3}>3 Levels</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5">
              <span className="text-charcoal-400 font-semibold">Page Cap:</span>
              <select
                value={maxPages}
                onChange={(e) => setMaxPages(Number(e.target.value))}
                className="bg-charcoal-900 border border-white/[0.08] rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-lavender"
              >
                <option value={10}>10 Pages</option>
                <option value={25}>25 Pages</option>
                <option value={50}>50 Pages</option>
              </select>
            </label>

            {surfaceMap?.last_mapped_at && (
              <span className="inline-flex items-center gap-1 text-charcoal-400">
                <Clock className="w-3 h-3" />
                Mapped {formatRelativeTime(surfaceMap.last_mapped_at)}
              </span>
            )}
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-cyber-red/10 border border-cyber-red/25 text-xs text-charcoal-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-cyber-red shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-white block">Reconnaissance Error</span>
            <span>{errorMsg}</span>
          </div>
        </div>
      )}

      {/* 4-Card Summary Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="linear-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Discovered Pages
            </span>
            <Globe className="w-3.5 h-3.5 text-lavender" />
          </div>
          <div className="text-2xl font-extrabold text-white metric-num">{summary.pages_count}</div>
          <p className="text-[11px] text-charcoal-400 mt-0.5">Internal scope-locked routes</p>
        </div>

        <div className="linear-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Endpoints &amp; Assets
            </span>
            <FileCode2 className="w-3.5 h-3.5 text-peach" />
          </div>
          <div className="text-2xl font-extrabold text-white metric-num">{summary.endpoints_count}</div>
          <p className="text-[11px] text-charcoal-400 mt-0.5">Routes, APIs &amp; static scripts</p>
        </div>

        <div className="linear-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Forms &amp; Inputs
            </span>
            <FormInput className="w-3.5 h-3.5 text-cyber-green" />
          </div>
          <div className="text-2xl font-extrabold text-white metric-num">
            {summary.forms_count}{' '}
            <span className="text-xs font-semibold text-charcoal-400">
              ({summary.inputs_count} fields)
            </span>
          </div>
          <p className="text-[11px] text-charcoal-400 mt-0.5">Login, contact &amp; search forms</p>
        </div>

        <div className="linear-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Tech Stack
            </span>
            <Cpu className="w-3.5 h-3.5 text-cyber-purple" />
          </div>
          <div className="text-2xl font-extrabold text-white metric-num">{summary.technologies_count}</div>
          <p className="text-[11px] text-charcoal-400 mt-0.5">Detected frameworks &amp; servers</p>
        </div>
      </div>

      {/* Main Attack Surface Explorer */}
      {!surfaceMap || !surfaceMap.last_mapped_at ? (
        <div className="linear-card p-10 text-center space-y-4 border-dashed border-white/[0.12]">
          <div className="w-12 h-12 rounded-2xl bg-lavender/10 border border-lavender/25 text-lavender flex items-center justify-center mx-auto">
            <Radar className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-bold text-white">No Attack Surface Map Recorded Yet</h3>
            <p className="text-xs text-charcoal-400 leading-relaxed">
              Click <span className="text-white font-semibold">Map Attack Surface</span> above to crawl internal pages, extract forms &amp; endpoints, fingerprint technologies, and profile baseline headers/DNS/TLS.
            </p>
          </div>
          {currentSite.is_verified && (
            <button
              type="button"
              onClick={handleRunRecon}
              disabled={running}
              className="px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow inline-flex items-center gap-1.5 transition"
            >
              <Play className="w-3.5 h-3.5 fill-charcoal-950" />
              {running ? 'Mapping...' : 'Start Reconnaissance'}
            </button>
          )}
        </div>
      ) : (
        <div className="linear-card p-5 space-y-4">
          {/* Tabs & Filter Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
            <div className="segmented-control overflow-x-auto max-w-full">
              {[
                { id: 'pages', label: `Pages (${pages.length})` },
                { id: 'forms', label: `Forms & Inputs (${forms.length})` },
                { id: 'endpoints', label: `Endpoints (${endpoints.length})` },
                { id: 'tech', label: `Tech & Baseline (${technologies.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-white/[0.09] text-white border border-white/[0.08] shadow-sm'
                      : 'text-charcoal-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab !== 'tech' && (
              <div className="flex items-center gap-2">
                {activeTab === 'endpoints' && (
                  <select
                    value={endpointFilter}
                    onChange={(e) => setEndpointFilter(e.target.value)}
                    className="bg-charcoal-900 border border-white/[0.08] rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-lavender"
                  >
                    <option value="ALL">All Types</option>
                    <option value="route">Routes</option>
                    <option value="xhr_api">XHR / Fetch APIs</option>
                    <option value="api_reference">API References</option>
                    <option value="script">Scripts</option>
                    <option value="stylesheet_or_asset">Stylesheets</option>
                  </select>
                )}

                <div className="relative w-full md:w-60">
                  <Search className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Filter results..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender"
                  />
                </div>
              </div>
            )}
          </div>

          {/* TAB 1: PAGES */}
          {activeTab === 'pages' && (
            <div className="overflow-x-auto">
              {filteredPages.length === 0 ? (
                <p className="text-xs text-charcoal-400 py-6 text-center">No pages match filter.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[10px] uppercase tracking-wider text-charcoal-400 font-semibold">
                      <th className="pb-2.5 pl-1">Path / URL</th>
                      <th className="pb-2.5">Title</th>
                      <th className="pb-2.5">Status</th>
                      <th className="pb-2.5">Depth</th>
                      <th className="pb-2.5 text-right pr-1">Forms / Links</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {filteredPages.map((p, idx) => (
                      <tr key={`${p.url}-${idx}`} className="hover:bg-white/[0.02] transition">
                        <td className="py-3 pl-1">
                          <div className="font-mono text-white font-semibold">{p.path || '/'}</div>
                          <div className="text-[10px] text-charcoal-400 font-mono truncate max-w-xs">
                            {p.url}
                          </div>
                        </td>
                        <td className="py-3 text-charcoal-200">{p.title || '—'}</td>
                        <td className="py-3">
                          <span className="spectra-pill bg-cyber-green/10 text-cyber-green border border-cyber-green/25 font-mono text-[10px]">
                            {p.status_code || 200}
                          </span>
                        </td>
                        <td className="py-3 font-mono text-charcoal-300">L{p.depth ?? 0}</td>
                        <td className="py-3 text-right pr-1 text-charcoal-300 font-mono">
                          {p.forms_found ?? 0} forms • {p.links_found ?? 0} links
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB 2: FORMS & INPUTS */}
          {activeTab === 'forms' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredForms.length === 0 ? (
                <div className="md:col-span-2 text-center py-8 text-xs text-charcoal-400">
                  No HTML forms discovered on the crawled pages.
                </div>
              ) : (
                filteredForms.map((form, idx) => (
                  <div
                    key={`${form.action}-${idx}`}
                    className="p-4 rounded-xl bg-charcoal-900/80 border border-white/[0.06] space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-lavender/15 text-lavender border border-lavender/25 font-mono text-[10px] font-bold">
                            {form.method || 'GET'}
                          </span>
                          <span className="font-mono text-xs font-bold text-white">
                            {form.action}
                          </span>
                        </div>
                        <p className="text-[10px] text-charcoal-400 mt-1 font-mono truncate">
                          Found on: {form.page_url}
                        </p>
                      </div>
                      <span className="spectra-pill bg-peach/10 text-peach border border-peach/25 text-[10px] capitalize">
                        {form.purpose || 'form'}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400 block">
                        Discovered Input Fields ({form.inputs?.length || 0})
                      </span>
                      {form.inputs && form.inputs.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {form.inputs.map((inp, iIdx) => (
                            <span
                              key={`${inp.name}-${iIdx}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-charcoal-950 border border-white/[0.07] text-[11px]"
                            >
                              <span className="font-mono font-semibold text-white">{inp.name}</span>
                              <span className="text-[10px] text-lavender">{inp.type}</span>
                              {inp.required && (
                                <span className="text-[9px] text-peach font-bold">*req</span>
                              )}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-charcoal-500">No named input fields</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: ENDPOINTS */}
          {activeTab === 'endpoints' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredEndpoints.length === 0 ? (
                <div className="md:col-span-2 text-center py-8 text-xs text-charcoal-400">
                  No endpoints matching filter.
                </div>
              ) : (
                filteredEndpoints.map((ep, idx) => (
                  <div
                    key={`${ep.method}-${ep.path}-${idx}`}
                    className="p-3 rounded-xl bg-charcoal-900/80 border border-white/[0.06] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-lavender/15 text-lavender font-mono text-[10px] font-bold shrink-0">
                        {ep.method || 'GET'}
                      </span>
                      <span className="font-mono text-xs text-white truncate">{ep.path}</span>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-charcoal-950 border border-white/[0.06] text-charcoal-300 shrink-0">
                      {ep.endpoint_type}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: TECHNOLOGIES & BASELINE PROFILE */}
          {activeTab === 'tech' && (
            <div className="space-y-5">
              {/* Detected Technologies */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-charcoal-400 mb-2.5 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-lavender" /> Fingerprinted Technologies ({technologies.length})
                </h4>
                {technologies.length === 0 ? (
                  <p className="text-xs text-charcoal-400">No explicit technology signatures detected.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {technologies.map((tech, idx) => (
                      <div
                        key={`${tech.name}-${idx}`}
                        className="p-3.5 rounded-xl bg-charcoal-900/80 border border-white/[0.06] space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">{tech.name}</span>
                          <span className="text-[10px] text-lavender bg-lavender/10 px-2 py-0.5 rounded-full border border-lavender/20">
                            {tech.category}
                          </span>
                        </div>
                        <p className="text-[10px] font-mono text-charcoal-400 break-all">
                          {tech.evidence}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* DNS & TLS Baseline */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-charcoal-900/80 border border-white/[0.06] space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Network className="w-4 h-4 text-peach" /> DNS Baseline Records
                  </div>
                  {dnsRecords.length === 0 ? (
                    <p className="text-xs text-charcoal-400">No DNS records returned.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {dnsRecords.map((rec, idx) => (
                        <div
                          key={`${rec.record_type}-${idx}`}
                          className="p-2.5 rounded-lg bg-charcoal-950 border border-white/[0.05] text-[11px]"
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-mono font-bold text-peach">{rec.record_type}</span>
                            <span className="font-mono text-charcoal-400">{rec.name}</span>
                          </div>
                          <div className="font-mono text-charcoal-200 break-all">
                            {(rec.values || []).join(', ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-charcoal-900/80 border border-white/[0.06] space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Lock className="w-4 h-4 text-cyber-green" /> TLS / SSL Baseline Metadata
                  </div>
                  <div className="p-3 rounded-lg bg-charcoal-950 border border-white/[0.05] text-xs space-y-1.5 font-mono">
                    <div className="flex justify-between">
                      <span className="text-charcoal-400">TLS Enabled:</span>
                      <span className={tlsMetadata.tls_enabled ? 'text-cyber-green' : 'text-cyber-amber'}>
                        {String(Boolean(tlsMetadata.tls_enabled))}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-charcoal-400">Scheme / Port:</span>
                      <span className="text-white">
                        {tlsMetadata.scheme || 'http'} : {tlsMetadata.port || 80}
                      </span>
                    </div>
                    {tlsMetadata.tls_version && (
                      <div className="flex justify-between">
                        <span className="text-charcoal-400">Protocol:</span>
                        <span className="text-white">{tlsMetadata.tls_version}</span>
                      </div>
                    )}
                    {tlsMetadata.issuer_cn && (
                      <div className="flex justify-between">
                        <span className="text-charcoal-400">Issuer:</span>
                        <span className="text-white">{tlsMetadata.issuer_cn}</span>
                      </div>
                    )}
                    {tlsMetadata.note && (
                      <p className="text-[11px] font-sans text-charcoal-400 pt-1">
                        {tlsMetadata.note}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Baseline HTTP Headers */}
              <div className="p-4 rounded-xl bg-charcoal-900/80 border border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Server className="w-4 h-4 text-lavender" /> Observed Baseline HTTP Response Headers
                  </div>
                  <span className="text-[10px] text-charcoal-400 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-lavender" /> Factual inventory (evaluated by Module 2)
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                  {Object.entries(baselineHeaders).map(([k, v]) => (
                    <div
                      key={k}
                      className="p-2 rounded-lg bg-charcoal-950 border border-white/[0.05] text-[11px] font-mono break-all"
                    >
                      <span className="text-lavender font-semibold">{k}:</span>{' '}
                      <span className="text-charcoal-200">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
