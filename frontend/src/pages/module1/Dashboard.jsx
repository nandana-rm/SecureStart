import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, Plus, ShieldCheck, Play, Trash2, ExternalLink } from 'lucide-react';
import { websiteApi, scanApi } from '../../services/api';
import Navbar from '../../components/Navbar';
import StatusBadge from '../../components/StatusBadge';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';

export default function Dashboard() {
  const navigate = useNavigate();
  const [websites, setWebsites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newUrl, setNewUrl] = useState('');
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const fetchWebsites = async () => {
    try {
      const data = await websiteApi.list();
      setWebsites(data);
    } catch (err) {
      setError(err.message || 'Failed to load websites');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWebsites();
  }, []);

  const handleAddWebsite = async (e) => {
    e.preventDefault();
    setError('');
    setActionLoading(true);
    try {
      await websiteApi.create(newUrl.trim());
      setNewUrl('');
      await fetchWebsites();
    } catch (err) {
      setError(err.message || 'Failed to register website');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteWebsite = async (id, domain) => {
    if (!window.confirm(`Permanently delete ${domain} and all its scan history?`)) return;
    try {
      await websiteApi.delete(id);
      await fetchWebsites();
    } catch (err) {
      setError(err.message || 'Failed to delete website');
    }
  };

  const handleStartScan = async (siteId) => {
    try {
      const scan = await scanApi.trigger(siteId);
      navigate(`/scans/${scan.scan_id}`);
    } catch (err) {
      setError(err.message || 'Failed to start scan');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="sm:flex sm:items-center sm:justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Registered Websites</h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage your business domains, verify ownership, and run baseline security assessments.
            </p>
          </div>
        </div>

        <ErrorBanner message={error} onDismiss={() => setError('')} />

        {/* Add Website Input Form */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-8">
          <form onSubmit={handleAddWebsite} className="sm:flex sm:items-center gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                required
                placeholder="https://example-business.com (or http://localhost:3000 in dev)"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={actionLoading}
              className="mt-3 sm:mt-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm transition disabled:opacity-50"
            >
              <Plus className="w-4 h-4" /> Add Website
            </button>
          </form>
        </div>

        {/* Websites Grid */}
        {loading ? (
          <LoadingSpinner message="Loading registered websites..." />
        ) : websites.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-slate-300">
            <Globe className="mx-auto h-12 w-12 text-slate-400" />
            <h3 className="mt-2 text-sm font-semibold text-slate-900">No websites added yet</h3>
            <p className="mt-1 text-sm text-slate-500">Get started by adding your company website above.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {websites.map((site) => (
              <div
                key={site.website_id}
                className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 flex flex-col justify-between hover:shadow-md transition"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <StatusBadge status={site.is_verified} type="verification" />
                    <button
                      onClick={() => handleDeleteWebsite(site.website_id, site.domain)}
                      className="text-slate-400 hover:text-rose-600 transition"
                      title="Delete website"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 truncate" title={site.domain}>
                    {site.domain}
                  </h3>
                  <a
                    href={site.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-indigo-600 hover:underline inline-flex items-center gap-1 mt-0.5 mb-4"
                  >
                    {site.url} <ExternalLink className="w-3 h-3" />
                  </a>

                  <div className="bg-slate-50 rounded-xl p-3 mb-4 border border-slate-100 flex justify-between items-center">
                    <div>
                      <span className="text-xs text-slate-500 block">Security Score</span>
                      <span className="text-xl font-extrabold text-slate-800">
                        {site.latest_score !== null ? `${site.latest_score}/100` : '—'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-slate-500 block">Last Scanned</span>
                      <span className="text-xs font-medium text-slate-700">
                        {site.last_scanned_at ? new Date(site.last_scanned_at).toLocaleDateString() : 'Never'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  {site.is_verified ? (
                    <>
                      <button
                        onClick={() => handleStartScan(site.website_id)}
                        className="flex-1 inline-flex justify-center items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition"
                      >
                        <Play className="w-3.5 h-3.5" /> Run Scan
                      </button>
                      <Link
                        to={`/websites/${site.website_id}/history`}
                        className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition"
                      >
                        History
                      </Link>
                    </>
                  ) : (
                    <Link
                      to={`/websites/${site.website_id}/verify`}
                      className="w-full inline-flex justify-center items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition"
                    >
                      <ShieldCheck className="w-4 h-4" /> Verify Ownership
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
