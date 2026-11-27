import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  Globe,
  Plus,
  Play,
  ShieldCheck,
  Trash2,
  ExternalLink,
  Search,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import AddWebsiteModal from '../components/AddWebsiteModal';
import DeleteWebsiteModal from '../components/DeleteWebsiteModal';

export default function Websites() {
  const navigate = useNavigate();
  const { websites } = useSecurity();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [deletingSite, setDeletingSite] = useState(null);

  const filteredWebsites = websites.filter((site) => {
    const matchesSearch = site.domain.toLowerCase().includes(search.toLowerCase());
    if (filter === 'VERIFIED') return matchesSearch && site.is_verified;
    if (filter === 'UNVERIFIED') return matchesSearch && !site.is_verified;
    return matchesSearch;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-white/[0.06]">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">My Online Stores & Websites</h2>
          <p className="text-xs text-charcoal-400 mt-0.5">
            Manage your verified store domains, confirm ownership, and run automated security checkups.
          </p>
        </div>
        <button
          onClick={() => setIsAddOpen(true)}
          className="px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow transition flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Add Website or Store
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 linear-card p-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Filter domains..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender/70 transition"
          />
        </div>

        <div className="segmented-control self-start sm:self-auto">
          {['ALL', 'VERIFIED', 'UNVERIFIED'].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition ${
                filter === tab
                  ? 'bg-white/[0.09] text-white shadow-sm border border-white/[0.08]'
                  : 'text-charcoal-400 hover:text-white'
              }`}
            >
              {tab === 'ALL' ? 'All Domains' : tab === 'VERIFIED' ? 'Verified (2)' : 'Unverified (1)'}
            </button>
          ))}
        </div>
      </div>

      {/* Websites Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredWebsites.map((site) => (
          <div
            key={site.website_id}
            className="linear-card p-5 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <StatusBadge status={site.is_verified} type="verification" />
                <button
                  onClick={() => setDeletingSite(site)}
                  className="text-charcoal-500 hover:text-cyber-red p-1 rounded-lg transition"
                  title="Delete website"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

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

              <div className="mt-3.5 bg-charcoal-900/80 rounded-xl p-2.5 border border-white/[0.05] flex justify-between items-center text-xs">
                <div>
                  <span className="text-[9px] text-charcoal-400 block uppercase font-bold">Latest Score</span>
                  <span className="text-sm font-extrabold text-white metric-num">
                    {site.latest_score !== null ? `${site.latest_score}/100` : '—'}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[9px] text-charcoal-400 block uppercase font-bold">Last Scanned</span>
                  <span className="text-[11px] font-semibold text-charcoal-300">
                    {site.last_scanned_at ? '2 hours ago' : 'Never'}
                  </span>
                </div>
              </div>

              {site.is_verified && site.vuln_count && (
                <div className="mt-2.5 flex items-center gap-1.5 text-[10px]">
                  <span className="text-charcoal-400 font-medium">Findings:</span>
                  <span className="px-1.5 py-0.2 rounded bg-cyber-red/10 text-cyber-red font-bold">
                    {site.vuln_count.critical} Crit
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-peach/10 text-peach font-bold">
                    {site.vuln_count.high} High
                  </span>
                  <span className="px-1.5 py-0.2 rounded bg-cyber-amber/10 text-cyber-amber font-bold">
                    {site.vuln_count.medium} Med
                  </span>
                </div>
              )}
            </div>

            <div className="pt-3.5 mt-4 border-t border-white/[0.06] flex items-center gap-2">
              {site.is_verified ? (
                <>
                  <button
                    onClick={() => navigate('/scans')}
                    className="flex-1 py-1.5 px-3 rounded-lg bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3 h-3 fill-charcoal-950" /> Run Scan
                  </button>
                  <Link
                    to="/scans/scan-shopnova-latest"
                    className="py-1.5 px-3 rounded-lg border border-white/[0.08] hover:bg-white/[0.04] text-charcoal-300 hover:text-white text-xs font-semibold transition"
                  >
                    Audit
                  </Link>
                </>
              ) : (
                <Link
                  to={`/websites/${site.website_id}/verify`}
                  className="w-full py-2 px-3 rounded-lg bg-peach hover:bg-peach-hover text-charcoal-950 font-bold text-xs shadow-sm transition flex items-center justify-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Verify Ownership
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      <AddWebsiteModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
      <DeleteWebsiteModal
        isOpen={Boolean(deletingSite)}
        onClose={() => setDeletingSite(null)}
        website={deletingSite}
      />
    </div>
  );
}
