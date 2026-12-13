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
  Search,
  Lock,
  Server,
  Network,
  AlertCircle,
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
  const [activeTab, setActiveTab] = useState('pages');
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
      <div className="linear-card p-10 text-center space-y-3 animate-fade-in">
        <div className="w-11 h-11 rounded-2xl bg-lavender/12 text-lavender flex items-center justify-center mx-auto">
          <Radar className="w-5 h-5" />
        </div>
        <h2 className="text-sm font-semibold text-white">No website registered</h2>
        <p className="text-xs text-charcoal-400 max-w-md mx-auto">
          Add and verify a website first to discover its pages, forms, endpoints, and technologies.
        </p>
        <Link
          to="/websites"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs transition"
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
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Attack Surface</h1>
          <p className="text-xs text-charcoal-400 mt-1">
            Discovered pages, forms, endpoints, and technologies for your verified websites.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentSite.is_verified ? (
            <>
              <button
                type="button"
                onClick={handleRunRecon}
                disabled={running}
                className="px-4 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs inline-flex items-center gap-1.5 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
                {running ? 'Mapping...' : surfaceMap?.last_mapped_at ? 'Re-Map Surface' : 'Map Surface'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveWebsiteId(currentSite.website_id);
                  navigate('/scans');
                }}
                className="px-4 py-2.5 rounded-xl bg-[#1d1f27] border border-white/[0.08] hover:border-lavender/40 text-white font-medium text-xs inline-flex items-center gap-1.5 transition"
              >
                Run Scan <ArrowRight className="w-3.5 h-3.5 text-lavender" />
              </button>
            </>
          ) : (
            <Link
              to={`/websites/${currentSite.website_id}/verify`}
              className="px-4 py-2.5 rounded-xl bg-peach hover:bg-peach-hover text-[#13141a] font-semibold text-xs inline-flex items-center gap-1.5 transition"
            >
              <ShieldCheck className="w-4 h-4" /> Verify Website First
            </Link>
          )}
        </div>
      </div>

      {/* Website Selector & Crawl Scope */}
      <div className="linear-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <select
            value={currentSite.website_id}
            onChange={(e) => {
              setSelectedSiteId(e.target.value);
              setErrorMsg('');
            }}
            className="bg-[#15161d] border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs font-medium text-white focus:outline-none focus:border-lavender/60"
          >
            {websites.map((site) => (
              <option key={site.website_id} value={site.website_id}>
                {site.domain} ({site.is_verified ? 'Verified' : 'Unverified'})
              </option>
            ))}
          </select>
          <StatusBadge status={currentSite.is_verified} type="verification" />
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-charcoal-300">
          <label className="inline-flex items-center gap-1.5">
            <span className="text-charcoal-400">Depth:</span>
            <select
              value={maxDepth}
              onChange={(e) => setMaxDepth(Number(e.target.value))}
              className="bg-[#15161d] border border-white/[0.08] rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
            >
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5">
            <span className="text-charcoal-400">Max pages:</span>
            <select
              value={maxPages}
              onChange={(e) => setMaxPages(Number(e.target.value))}
              className="bg-[#15161d] border border-white/[0.08] rounded-lg px-2 py-1 text-xs text-white focus:outline-none"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </label>

          {surfaceMap?.last_mapped_at && (
            <span className="inline-flex items-center gap-1 text-charcoal-400">
              <Clock className="w-3 h-3" />
              Updated {formatRelativeTime(surfaceMap.last_mapped_at)}
            </span>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-cyber-red/10 border border-cyber-red/25 text-xs text-charcoal-200 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-cyber-red shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 4 Clean Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Pages', value: summary.pages_count, icon: Globe, color: 'text-lavender' },
          { label: 'Endpoints', value: summary.endpoints_count, icon: FileCode2, color: 'text-peach' },
          { label: 'Forms', value: summary.forms_count, icon: FormInput, color: 'text-cyber-green' },
          { label: 'Technologies', value: summary.technologies_count, icon: Cpu, color: 'text-lavender' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="linear-card p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-charcoal-400">{card.label}</p>
                <p className="text-2xl font-bold text-white mt-1 metric-num">{card.value}</p>
              </div>
              <Icon className={`w-5 h-5 ${card.color}`} />
            </div>
          );
        })}
      </div>

      {/* Main Content */}
      {!surfaceMap || !surfaceMap.last_mapped_at ? (
        <div className="linear-card p-10 text-center space-y-3">
          <Radar className="w-7 h-7 text-lavender mx-auto" />
          <h2 className="text-sm font-semibold text-white">No attack surface mapped yet</h2>
          <p className="text-xs text-charcoal-400 max-w-md mx-auto">
            Run reconnaissance to inventory accessible pages, HTML forms, endpoints, and detected technologies.
          </p>
          {currentSite.is_verified && (
            <button
              type="button"
              onClick={handleRunRecon}
              disabled={running}
              className="px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs inline-flex items-center gap-1.5 transition"
            >
              <Play className="w-3.5 h-3.5 fill-[#13141a]" />
              {running ? 'Mapping...' : 'Map Attack Surface'}
            </button>
          )}
        </div>
      ) : (
        <div className="linear-card p-5 space-y-4">
          {/* Tabs & Filter */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
            <div className="segmented-control overflow-x-auto max-w-full">
              {[
                { id: 'pages', label: `Pages (${pages.length})` },
                { id: 'forms', label: `Forms (${forms.length})` },
                { id: 'endpoints', label: `Endpoints (${endpoints.length})` },
                { id: 'tech', label: `Technologies (${technologies.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-white/[0.09] text-white'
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
                    className="bg-[#15161d] border border-white/[0.08] rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none"
                  >
                    <option value="ALL">All Types</option>
                    <option value="route">Routes</option>
                    <option value="xhr_api">XHR / APIs</option>
                    <option value="script">Scripts</option>
                    <option value="stylesheet_or_asset">Assets</option>
                  </select>
                )}

                <div className="relative w-full md:w-56">
                  <Search className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-2.5 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Filter..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-[#15161d] border border-white/[0.07] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender/60"
                  />
                </div>
              </div>
            )}
          </div>

          {activeTab === 'pages' && (
            <div className="overflow-x-auto">
              {filteredPages.length === 0 ? (
                <p className="text-xs text-charcoal-400 py-6 text-center">No pages match filter.</p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11px] font-medium text-charcoal-400">
                      <th className="pb-2.5">Path</th>
                      <th className="pb-2.5">Title</th>
                      <th className="pb-2.5">Status</th>
                      <th className="pb-2.5 text-right">Forms</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {filteredPages.map((p, idx) => (
                      <tr key={`${p.url}-${idx}`} className="hover:bg-white/[0.02]">
                        <td className="py-3 font-mono text-white font-medium">{p.path || p.url}</td>
                        <td className="py-3 text-charcoal-300">{p.title || '—'}</td>
                        <td className="py-3 font-mono text-cyber-green">{p.status_code || 200}</td>
                        <td className="py-3 text-right font-mono text-charcoal-300">{p.forms_found ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === 'forms' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredForms.length === 0 ? (
                <div className="md:col-span-2 text-center py-8 text-xs text-charcoal-400">
                  No forms discovered on crawled pages.
                </div>
              ) : (
                filteredForms.map((form, idx) => (
                  <div
                    key={`${form.action}-${idx}`}
                    className="p-4 rounded-xl bg-[#15161d] border border-white/[0.06] space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded bg-lavender/15 text-lavender font-mono text-[10px] font-semibold">
                          {form.method || 'GET'}
                        </span>
                        <span className="font-mono text-xs font-medium text-white truncate">
                          {form.action}
                        </span>
                      </div>
                      <span className="text-[11px] text-charcoal-400 capitalize">{form.purpose || 'form'}</span>
                    </div>
                    {form.inputs?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {form.inputs.map((inp, iIdx) => (
                          <span
                            key={`${inp.name}-${iIdx}`}
                            className="px-2 py-0.5 rounded-md bg-[#1d1f27] border border-white/[0.06] text-[11px] font-mono text-charcoal-200"
                          >
                            {inp.name} ({inp.type})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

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
                    className="p-3 rounded-xl bg-[#15161d] border border-white/[0.06] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded bg-lavender/15 text-lavender font-mono text-[10px] font-semibold shrink-0">
                        {ep.method || 'GET'}
                      </span>
                      <span className="font-mono text-xs text-white truncate">{ep.path}</span>
                    </div>
                    <span className="text-[10px] font-mono text-charcoal-400 shrink-0">
                      {ep.endpoint_type}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'tech' && (
            <div className="space-y-4">
              {technologies.length === 0 ? (
                <p className="text-xs text-charcoal-400">No technology signatures detected.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {technologies.map((tech, idx) => (
                    <div
                      key={`${tech.name}-${idx}`}
                      className="p-3.5 rounded-xl bg-[#15161d] border border-white/[0.06] space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">{tech.name}</span>
                        <span className="text-[10px] text-lavender">{tech.category}</span>
                      </div>
                      <p className="text-[11px] font-mono text-charcoal-400 break-all">{tech.evidence}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-[#15161d] border border-white/[0.06] space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Network className="w-3.5 h-3.5 text-peach" /> DNS Records
                  </div>
                  {dnsRecords.length === 0 ? (
                    <p className="text-xs text-charcoal-400">None returned.</p>
                  ) : (
                    dnsRecords.map((rec, idx) => (
                      <div key={`${rec.record_type}-${idx}`} className="text-[11px] font-mono text-charcoal-300">
                        <span className="text-peach font-semibold">{rec.record_type}:</span>{' '}
                        {(rec.values || []).join(', ')}
                      </div>
                    ))
                  )}
                </div>

                <div className="p-4 rounded-xl bg-[#15161d] border border-white/[0.06] space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Lock className="w-3.5 h-3.5 text-cyber-green" /> Connection Security
                  </div>
                  <div className="text-[11px] font-mono text-charcoal-300 space-y-1">
                    <div>HTTPS Enabled: {tlsMetadata.tls_enabled ? 'Yes' : 'No'}</div>
                    <div>Scheme / Port: {tlsMetadata.scheme || 'http'} : {tlsMetadata.port || 80}</div>
                  </div>
                </div>
              </div>

              {Object.keys(baselineHeaders).length > 0 && (
                <div className="p-4 rounded-xl bg-[#15161d] border border-white/[0.06] space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-white">
                    <Server className="w-3.5 h-3.5 text-lavender" /> Observed HTTP Headers
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-52 overflow-y-auto">
                    {Object.entries(baselineHeaders).map(([k, v]) => (
                      <div key={k} className="text-[11px] font-mono text-charcoal-300 break-all">
                        <span className="text-lavender">{k}:</span> {v}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
