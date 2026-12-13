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
  Radar,
  History,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import AddWebsiteModal from '../components/AddWebsiteModal';
import EditWebsiteModal from '../components/EditWebsiteModal';
import DeleteWebsiteModal from '../components/DeleteWebsiteModal';

export default function Websites() {
  const navigate = useNavigate();
  const { websites, setActiveWebsiteId, apiError } = useSecurity();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingSite, setEditingSite] = useState(null);
  const [deletingSite, setDeletingSite] = useState(null);

  const totalCount = websites.length;
  const verifiedCount = websites.filter((w) => w.is_verified).length;
  const unverifiedCount = totalCount - verifiedCount;

  const filteredWebsites = websites.filter((site) => {
    const q = search.toLowerCase();
    const matchesSearch =
      site.domain.toLowerCase().includes(q) || site.url.toLowerCase().includes(q);
    if (filter === 'VERIFIED') return matchesSearch && site.is_verified;
    if (filter === 'UNVERIFIED') return matchesSearch && !site.is_verified;
    return matchesSearch;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">My Websites</h1>
          <p className="text-xs text-charcoal-400 mt-1">
            Add, verify, and manage websites before running scans.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs transition shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Website
        </button>
      </div>

      {apiError && (
        <div className="rounded-2xl bg-cyber-red/10 border border-cyber-red/25 p-4 text-xs text-charcoal-200">
          {apiError}
        </div>
      )}

      {/* Search & Filter */}
      <div className="linear-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-charcoal-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Search websites..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[#15161d] border border-white/[0.07] rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-charcoal-400 focus:outline-none focus:border-lavender/60 transition"
          />
        </div>

        <div className="segmented-control">
          {[
            { id: 'ALL', label: `All (${totalCount})` },
            { id: 'VERIFIED', label: `Verified (${verifiedCount})` },
            { id: 'UNVERIFIED', label: `Unverified (${unverifiedCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1 rounded-lg text-[11px] font-medium transition whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-white/[0.09] text-white'
                  : 'text-charcoal-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Websites Table or Empty State */}
      {totalCount === 0 ? (
        <div className="linear-card p-10 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-lavender/12 text-lavender flex items-center justify-center mx-auto">
            <Globe className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-semibold text-white">No websites added yet</h2>
          <p className="text-xs text-charcoal-400 max-w-md mx-auto">
            Register an approved website URL to verify ownership and start scanning.
          </p>
          <button
            type="button"
            onClick={() => setIsAddOpen(true)}
            className="px-4 py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs inline-flex items-center gap-1.5 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Website
          </button>
        </div>
      ) : filteredWebsites.length === 0 ? (
        <div className="linear-card p-8 text-center text-xs text-charcoal-400">
          No websites match your current filter.
        </div>
      ) : (
        <div className="linear-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[11px] font-medium text-charcoal-400 bg-[#181a22]">
                  <th className="py-3 px-5">Website</th>
                  <th className="py-3 px-4">Verification Status</th>
                  <th className="py-3 px-4">Last Scan</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filteredWebsites.map((site) => (
                  <tr key={site.website_id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-4 px-5">
                      <div className="font-semibold text-white">{site.domain}</div>
                      <a
                        href={site.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-charcoal-400 hover:text-lavender font-mono inline-flex items-center gap-1 mt-0.5"
                      >
                        {site.url}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="py-4 px-4">
                      <StatusBadge status={site.is_verified} type="verification" />
                    </td>
                    <td className="py-4 px-4 text-charcoal-300">
                      {site.last_scanned_at ? formatRelativeTime(site.last_scanned_at) : 'Not scanned'}
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex items-center justify-end gap-2">
                        {site.is_verified ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveWebsiteId(site.website_id);
                                navigate('/scans');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-[11px] inline-flex items-center gap-1.5 transition"
                            >
                              <Play className="w-3 h-3 fill-[#13141a]" /> Scan
                            </button>
                            <Link
                              to={`/websites/${site.website_id}/attack-surface`}
                              className="p-1.5 rounded-lg text-charcoal-400 hover:text-white hover:bg-white/[0.05] transition"
                              title="View Attack Surface"
                            >
                              <Radar className="w-3.5 h-3.5" />
                            </Link>
                            <Link
                              to={`/websites/${site.website_id}/history`}
                              className="p-1.5 rounded-lg text-charcoal-400 hover:text-white hover:bg-white/[0.05] transition"
                              title="Scan History"
                            >
                              <History className="w-3.5 h-3.5" />
                            </Link>
                          </>
                        ) : (
                          <Link
                            to={`/websites/${site.website_id}/verify`}
                            className="px-3 py-1.5 rounded-lg bg-peach hover:bg-peach-hover text-[#13141a] font-semibold text-[11px] inline-flex items-center gap-1.5 transition"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" /> Verify
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingSite(site)}
                          className="p-1.5 rounded-lg text-charcoal-400 hover:text-white hover:bg-white/[0.05] transition"
                          title="Edit Website"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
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
      )}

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
