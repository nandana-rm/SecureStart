import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import { formatRelativeTime } from '../utils/urlValidator';
import {
  Globe,
  Plus,
  Play,
  ShieldCheck,
  Trash2,
  ExternalLink,
  Search,
  Pencil,
  LayoutGrid,
  List,
  Clock,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  ArrowUpRight,
  Radar,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import AddWebsiteModal from '../components/AddWebsiteModal';
import EditWebsiteModal from '../components/EditWebsiteModal';
import DeleteWebsiteModal from '../components/DeleteWebsiteModal';

export default function Websites() {
  const navigate = useNavigate();
  const { websites, setActiveWebsiteId } = useSecurity();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState('grid');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingSite, setEditingSite] = useState(null);
  const [deletingSite, setDeletingSite] = useState(null);

  const totalCount = websites.length;
  const verifiedCount = websites.filter((w) => w.is_verified).length;
  const unverifiedCount = totalCount - verifiedCount;

  const scoredSites = websites.filter((w) => w.latest_score !== null && w.latest_score !== undefined);
  const avgScore =
    scoredSites.length > 0
      ? Math.round(scoredSites.reduce((acc, s) => acc + s.latest_score, 0) / scoredSites.length)
      : null;

  const filteredWebsites = websites.filter((site) => {
    const q = search.toLowerCase();
    const matchesSearch =
      site.domain.toLowerCase().includes(q) || site.url.toLowerCase().includes(q);
    if (filter === 'VERIFIED') return matchesSearch && site.is_verified;
    if (filter === 'UNVERIFIED') return matchesSearch && !site.is_verified;
    return matchesSearch;
  });

  const getScoreColor = (score) => {
    if (score === null || score === undefined) return 'text-charcoal-400';
    if (score >= 80) return 'text-cyber-green';
    if (score >= 50) return 'text-cyber-amber';
    return 'text-cyber-red';
  };

  const getScoreBarColor = (score) => {
    if (score === null || score === undefined) return 'bg-charcoal-700';
    if (score >= 80) return 'bg-cyber-green';
    if (score >= 50) return 'bg-cyber-amber';
    return 'bg-cyber-red';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero Header */}
      <div className="linear-card p-5 sm:p-6 bg-gradient-to-r from-charcoal-850 via-charcoal-850 to-lavender/[0.06] cyber-grid-bg relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-lavender/10 border border-lavender/25 text-[10px] font-bold text-lavender uppercase tracking-wider mb-2">
              <Sparkles className="w-3 h-3" /> Website Inventory &amp; Allowlist Gatekeeper
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              My Registered Websites
            </h2>
            <p className="text-xs text-charcoal-300 mt-1 max-w-2xl">
              Register, edit, and verify websites before running attack surface mapping and non-destructive security assessments.
            </p>
          </div>
          <button
            onClick={() => setIsAddOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow transition flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Website
          </button>
        </div>
      </div>

      {/* Responsive KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="linear-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Total Websites
            </span>
            <Globe className="w-3.5 h-3.5 text-lavender" />
          </div>
          <div className="text-2xl font-extrabold text-white metric-num">{totalCount}</div>
          <p className="text-[11px] text-charcoal-400 mt-0.5">Registered under your profile</p>
        </div>

        <div className="linear-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Verified &amp; Ready
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-cyber-green" />
          </div>
          <div className="text-2xl font-extrabold text-cyber-green metric-num">{verifiedCount}</div>
          <p className="text-[11px] text-charcoal-400 mt-0.5">Cleared for recon &amp; scanning</p>
        </div>

        <div className="linear-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Pending Verify
            </span>
            <ShieldAlert className="w-3.5 h-3.5 text-cyber-amber" />
          </div>
          <div className="text-2xl font-extrabold text-cyber-amber metric-num">{unverifiedCount}</div>
          <p className="text-[11px] text-charcoal-400 mt-0.5">Awaiting allowlist verification</p>
        </div>

        <div className="linear-card p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-charcoal-400">
              Avg Security Score
            </span>
            <ShieldCheck className="w-3.5 h-3.5 text-peach" />
          </div>
          <div className={`text-2xl font-extrabold metric-num ${getScoreColor(avgScore)}`}>
            {avgScore !== null ? `${avgScore}/100` : '—'}
          </div>
          <p className="text-[11px] text-charcoal-400 mt-0.5">
            Across {scoredSites.length} scanned {scoredSites.length === 1 ? 'site' : 'sites'}
          </p>
        </div>
      </div>

      {/* Filter, Search & View Mode Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 linear-card p-3">
        <div className="relative w-full md:w-72">
          <Search className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Filter by domain or URL..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender/70 transition"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5">
          <div className="segmented-control overflow-x-auto max-w-full">
            {[
              { id: 'ALL', label: `All (${totalCount})` },
              { id: 'VERIFIED', label: `Verified (${verifiedCount})` },
              { id: 'UNVERIFIED', label: `Unverified (${unverifiedCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white/[0.09] text-white shadow-sm border border-white/[0.08]'
                    : 'text-charcoal-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="hidden sm:inline-flex items-center p-1 rounded-xl bg-charcoal-900/90 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Card Grid View"
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'grid'
                  ? 'bg-white/[0.09] text-white'
                  : 'text-charcoal-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="Compact Table View"
              className={`p-1.5 rounded-lg transition ${
                viewMode === 'list'
                  ? 'bg-white/[0.09] text-white'
                  : 'text-charcoal-400 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Empty States */}
      {totalCount === 0 ? (
        <div className="linear-card p-10 text-center space-y-4 border-dashed border-white/[0.12]">
          <div className="w-12 h-12 rounded-2xl bg-lavender/10 border border-lavender/25 text-lavender flex items-center justify-center mx-auto">
            <Globe className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base font-bold text-white">No websites registered yet</h3>
            <p className="text-xs text-charcoal-400 leading-relaxed">
              Add your first website URL to verify it against the allowlist, map its attack surface, and run automated security checks.
            </p>
          </div>
          <button
            onClick={() => setIsAddOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow inline-flex items-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4" /> Register First Website
          </button>
        </div>
      ) : filteredWebsites.length === 0 ? (
        <div className="linear-card p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-white">No websites match your filter</p>
          <p className="text-xs text-charcoal-400">
            Try clearing your search query or switching verification tabs.
          </p>
        </div>
      ) : viewMode === 'list' ? (
        /* Compact Responsive Table View */
        <div className="linear-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-charcoal-400 font-semibold uppercase tracking-wider text-[10px] bg-charcoal-900/50">
                  <th className="py-3 px-4">Website &amp; URL</th>
                  <th className="py-3 px-4">Verification</th>
                  <th className="py-3 px-4">Latest Score</th>
                  <th className="py-3 px-4">Last Scanned</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filteredWebsites.map((site) => (
                  <tr key={site.website_id} className="hover:bg-white/[0.02] transition">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-charcoal-900 border border-white/[0.08] flex items-center justify-center text-lavender shrink-0">
                          <Globe className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-white truncate">{site.domain}</div>
                          <a
                            href={site.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-charcoal-400 hover:text-lavender font-mono inline-flex items-center gap-1"
                          >
                            {site.url} <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={site.is_verified} type="verification" />
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`font-extrabold text-sm metric-num ${getScoreColor(site.latest_score)}`}>
                        {site.latest_score !== null ? `${site.latest_score}/100` : '—'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-charcoal-300">
                      <span className="inline-flex items-center gap-1 text-[11px]">
                        <Clock className="w-3 h-3 text-charcoal-400" />
                        {formatRelativeTime(site.last_scanned_at)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {site.is_verified ? (
                          <button
                            onClick={() => {
                              setActiveWebsiteId(site.website_id);
                              navigate('/scans');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-[11px] inline-flex items-center gap-1 transition"
                          >
                            <Play className="w-3 h-3 fill-charcoal-950" /> Scan
                          </button>
                        ) : (
                          <Link
                            to={`/websites/${site.website_id}/verify`}
                            className="px-2.5 py-1.5 rounded-lg bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-[11px] inline-flex items-center gap-1 transition"
                          >
                            <ShieldCheck className="w-3 h-3" /> Verify
                          </Link>
                        )}
                        <button
                          onClick={() => setEditingSite(site)}
                          className="p-1.5 rounded-lg text-charcoal-400 hover:text-white hover:bg-white/[0.06] transition"
                          title="Edit Website URL"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingSite(site)}
                          className="p-1.5 rounded-lg text-charcoal-400 hover:text-cyber-red hover:bg-cyber-red/10 transition"
                          title="Delete Website"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Catchy Responsive Card Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredWebsites.map((site) => (
            <div
              key={site.website_id}
              className="linear-card p-5 flex flex-col justify-between group relative overflow-hidden"
            >
              <div>
                {/* Top Status & Quick CRUD Buttons */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <StatusBadge status={site.is_verified} type="verification" />
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setEditingSite(site)}
                      className="text-charcoal-400 hover:text-white p-1.5 rounded-lg hover:bg-white/[0.06] transition"
                      title="Edit website URL"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeletingSite(site)}
                      className="text-charcoal-400 hover:text-cyber-red p-1.5 rounded-lg hover:bg-cyber-red/10 transition"
                      title="Delete website"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Domain & URL */}
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-charcoal-900 border border-white/[0.08] flex items-center justify-center text-lavender shrink-0 mt-0.5 group-hover:border-lavender/40 transition">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-white truncate" title={site.domain}>
                      {site.domain}
                    </h3>
                    <a
                      href={site.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-charcoal-400 hover:text-lavender inline-flex items-center gap-1 mt-0.5 truncate max-w-full font-mono"
                    >
                      {site.url} <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                </div>

                {/* Score & Last Scanned Metric Box */}
                <div className="mt-4 bg-charcoal-900/80 rounded-xl p-3 border border-white/[0.05] space-y-2.5">
                  <div className="flex justify-between items-center text-xs">
                    <div>
                      <span className="text-[9px] text-charcoal-400 block uppercase font-bold">
                        Latest Score
                      </span>
                      <span className={`text-base font-extrabold metric-num ${getScoreColor(site.latest_score)}`}>
                        {site.latest_score !== null ? `${site.latest_score}/100` : 'Not Scanned'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] text-charcoal-400 block uppercase font-bold">
                        Last Scanned
                      </span>
                      <span className="text-[11px] font-semibold text-charcoal-300 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-charcoal-400" />
                        {formatRelativeTime(site.last_scanned_at)}
                      </span>
                    </div>
                  </div>

                  {/* Visual Score Meter */}
                  <div className="w-full h-1.5 rounded-full bg-charcoal-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getScoreBarColor(site.latest_score)}`}
                      style={{ width: `${site.latest_score !== null ? site.latest_score : 0}%` }}
                    />
                  </div>
                </div>

                {site.is_verified && site.vuln_count && site.latest_score !== null && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="text-charcoal-400 font-medium">Findings:</span>
                    <span className="px-1.5 py-0.5 rounded bg-cyber-red/10 text-cyber-red font-bold">
                      {site.vuln_count.critical} Crit
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-peach/10 text-peach font-bold">
                      {site.vuln_count.high} High
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-cyber-amber/10 text-cyber-amber font-bold">
                      {site.vuln_count.medium} Med
                    </span>
                  </div>
                )}
              </div>

              {/* Card Action Footer */}
              <div className="pt-3.5 mt-4 border-t border-white/[0.06] flex items-center gap-2">
                {site.is_verified ? (
                  <>
                    <button
                      onClick={() => {
                        setActiveWebsiteId(site.website_id);
                        navigate('/scans');
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3 h-3 fill-charcoal-950" /> Run Scan
                    </button>
                    <Link
                      to={`/websites/${site.website_id}/attack-surface`}
                      className="py-2 px-3 rounded-xl border border-white/[0.08] hover:border-lavender/40 hover:bg-white/[0.04] text-charcoal-200 hover:text-white text-xs font-semibold transition inline-flex items-center gap-1"
                      title="Map Attack Surface"
                    >
                      <Radar className="w-3.5 h-3.5 text-lavender" /> Surface
                    </Link>
                    <Link
                      to={`/websites/${site.website_id}/history`}
                      className="py-2 px-2.5 rounded-xl border border-white/[0.08] hover:bg-white/[0.04] text-charcoal-300 hover:text-white text-xs font-semibold transition inline-flex items-center"
                      title="View Scan History"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </>
                ) : (
                  <Link
                    to={`/websites/${site.website_id}/verify`}
                    className="w-full py-2 px-3 rounded-xl bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-xs shadow-peach-glow transition flex items-center justify-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> Verify Website
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CRUD Modals */}
      <AddWebsiteModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
      <EditWebsiteModal
        isOpen={Boolean(editingSite)}
        onClose={() => setEditingSite(null)}
        website={editingSite}
      />
      <DeleteWebsiteModal
        isOpen={Boolean(deletingSite)}
        onClose={() => setDeletingSite(null)}
        website={deletingSite}
      />
    </div>
  );
}
