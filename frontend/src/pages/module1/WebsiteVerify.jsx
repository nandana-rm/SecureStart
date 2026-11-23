import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, ArrowLeft, Download, CheckCircle2, FileText, Globe } from 'lucide-react';
import { websiteApi } from '../../services/api';
import Navbar from '../../components/Navbar';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorBanner from '../../components/ErrorBanner';

export default function WebsiteVerify() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [site, setSite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dns_txt');
  const [verifying, setVerifying] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadSite() {
      try {
        const data = await websiteApi.get(id);
        setSite(data);
      } catch (err) {
        setError(err.message || 'Failed to load website details');
      } finally {
        setLoading(false);
      }
    }
    loadSite();
  }, [id]);

  const handleVerify = async () => {
    setError('');
    setMessage('');
    setVerifying(true);

    try {
      const res = await websiteApi.verify(id, activeTab);
      if (res.is_verified) {
        setMessage(res.message);
        setTimeout(() => navigate('/dashboard'), 2000);
      } else {
        setError(res.message);
      }
    } catch (err) {
      setError(err.message || 'Verification attempt failed');
    } finally {
      setVerifying(false);
    }
  };

  if (loading) return <LoadingSpinner message="Loading verification instructions..." />;
  if (!site) return <div className="p-8 text-center text-slate-600">Website not found</div>;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-indigo-600 mb-6">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h1 className="text-xl font-bold text-slate-900">Verify Ownership of {site.domain}</h1>
            <p className="mt-1 text-sm text-slate-500">
              Scanning a website without verified ownership is unethical and prohibited. Prove you own or administer this domain to unlock scans.
            </p>
          </div>

          <ErrorBanner message={error} onDismiss={() => setError('')} />
          {message && (
            <div className="m-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span className="text-sm font-medium">{message}</span>
            </div>
          )}

          {/* Verification Method Tabs */}
          <div className="flex border-b border-slate-200 bg-slate-50/50">
            <button
              onClick={() => setActiveTab('dns_txt')}
              className={`flex-1 py-3.5 px-4 text-center text-sm font-semibold border-b-2 transition flex items-center justify-center gap-2 ${
                activeTab === 'dns_txt'
                  ? 'border-indigo-600 text-indigo-600 bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Globe className="w-4 h-4" /> Option A: DNS TXT Record (Recommended)
            </button>
            <button
              onClick={() => setActiveTab('html_file')}
              className={`flex-1 py-3.5 px-4 text-center text-sm font-semibold border-b-2 transition flex items-center justify-center gap-2 ${
                activeTab === 'html_file'
                  ? 'border-indigo-600 text-indigo-600 bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <FileText className="w-4 h-4" /> Option B: Hosted Verification File
            </button>
          </div>

          <div className="p-6">
            {activeTab === 'dns_txt' ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-600">
                  Add a new <strong>TXT</strong> record to your domain's DNS settings (in Cloudflare, GoDaddy, Namecheap, etc.):
                </p>
                <div className="bg-slate-900 text-slate-100 rounded-xl p-4 font-mono text-xs space-y-2">
                  <div><span className="text-slate-400">Record Type:</span> TXT</div>
                  <div><span className="text-slate-400">Host / Name:</span> @ (or {site.domain})</div>
                  <div><span className="text-slate-400">Value:</span> securestart-verify={site.verification_token}</div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-slate-600">
                  Upload a verification file named <code>securestart-verify.txt</code> to your web server:
                </p>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <p className="text-xs font-semibold text-slate-700 mb-2">Required URL:</p>
                  <code className="text-xs text-indigo-600 font-mono">
                    https://{site.domain}/.well-known/securestart-verify.txt
                  </code>
                </div>
                <a
                  href={`/api/v1/websites/${id}/verification-file`}
                  download="securestart-verify.txt"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
                >
                  <Download className="w-4 h-4" /> Download securestart-verify.txt
                </a>
              </div>
            )}

            <div className="mt-8 pt-6 border-t border-slate-100 flex justify-end">
              <button
                onClick={handleVerify}
                disabled={verifying}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm shadow-sm transition disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" />
                {verifying ? 'Verifying...' : 'Check Verification Now'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
