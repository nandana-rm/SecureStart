import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSecurity } from '../context/SecurityContext';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import {
  Globe,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  Play,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';

export default function Dashboard() {
  const navigate = useNavigate();
  const { websites, scans, vulnerabilities, apiLoading, apiError } = useSecurity();

  const completedScans = scans.filter(
    (s) => String(s.status || '').toUpperCase() === 'COMPLETED'
  );

  // Deduplicate to latest completed scan per website in case of any unhydrated edges
  const totalCritical = vulnerabilities.filter((v) => v.severity === 'Critical').length;
  const totalHigh = vulnerabilities.filter((v) => v.severity === 'High').length;
  const totalMedium = vulnerabilities.filter((v) => v.severity === 'Medium').length;
  const totalLow = vulnerabilities.filter((v) => v.severity === 'Low').length;
  const totalInfo = vulnerabilities.filter((v) => v.severity === 'Informational').length;

  const totalVulnerabilities = vulnerabilities.length;
  const highCriticalCount = totalCritical + totalHigh;

  const severityData = [
    { name: 'Critical', count: totalCritical, color: '#F43F5E' },
    { name: 'High', count: totalHigh, color: '#FF9B70' },
    { name: 'Medium', count: totalMedium, color: '#F59E0B' },
    { name: 'Low', count: totalLow, color: '#A5A8FF' },
    { name: 'Info', count: totalInfo, color: '#525466' },
  ];

  const recentScans = scans.slice(0, 6);

  const overviewCards = [
    {
      label: 'Total Websites',
      value: apiError ? '—' : websites.length,
      icon: Globe,
      iconColor: 'text-lavender',
      iconBg: 'bg-lavender/12',
    },
    {
      label: 'Completed Scans',
      value: apiError ? '—' : completedScans.length,
      icon: ShieldCheck,
      iconColor: 'text-cyber-green',
      iconBg: 'bg-cyber-green/12',
    },
    {
      label: 'Total Vulnerabilities',
      value: apiError ? '—' : totalVulnerabilities,
      icon: ShieldAlert,
      iconColor: 'text-lavender',
      iconBg: 'bg-lavender/12',
    },
    {
      label: 'High / Critical Vulnerabilities',
      value: apiError ? '—' : highCriticalCount,
      icon: AlertTriangle,
      iconColor: highCriticalCount > 0 ? 'text-peach' : 'text-charcoal-400',
      iconBg: highCriticalCount > 0 ? 'bg-peach/12' : 'bg-white/[0.05]',
    },
  ];

  const formatDate = (value) => {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Backend Unavailable Error */}
      {apiError && (
        <div className="rounded-2xl bg-cyber-red/10 border border-cyber-red/25 p-4 flex items-start gap-3 text-xs">
          <AlertCircle className="w-4 h-4 text-cyber-red shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-white">Unable to connect to the SecureStart backend</p>
            <p className="text-charcoal-300 mt-0.5">{apiError}</p>
          </div>
        </div>
      )}

      {/* Top Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Security Overview</h1>
          <p className="text-xs text-charcoal-400 mt-1">
            Monitor your websites, run scans, and review recent security findings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/scans')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-lavender hover:bg-lavender-hover text-[#13141a] font-semibold text-xs transition shrink-0"
        >
          <Play className="w-3.5 h-3.5 fill-[#13141a]" />
          Start Security Scan
        </button>
      </div>

      {/* 4 Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {overviewCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="linear-card p-5 flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-charcoal-400">{card.label}</p>
                <p className="text-3xl font-bold text-white mt-2 metric-num">
                  {apiLoading && card.value === 0 ? '…' : card.value}
                </p>
              </div>
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.iconBg} ${card.iconColor}`}
              >
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Content: Severity Breakdown + Recent Scans */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Compact Vulnerability Severity Breakdown */}
        <div className="lg:col-span-5 linear-card p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Vulnerability Severity</h2>
            <p className="text-xs text-charcoal-400 mt-0.5">
              Distribution across your latest website scans
            </p>
          </div>

          {apiError ? (
            <div className="py-12 text-center text-xs text-charcoal-400">
              Severity data is unavailable while the backend is disconnected.
            </div>
          ) : completedScans.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-xs text-charcoal-400">No completed scans yet.</p>
              <Link
                to="/scans"
                className="inline-block text-xs font-medium text-lavender hover:underline"
              >
                Run your first scan
              </Link>
            </div>
          ) : totalVulnerabilities === 0 ? (
            <div className="py-12 text-center text-xs text-cyber-green font-medium">
              No vulnerabilities detected across your latest scans.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={severityData}
                    margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
                    barSize={26}
                  >
                    <XAxis
                      dataKey="name"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#7e8299', fontSize: 11 }}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#7e8299', fontSize: 11 }}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                      contentStyle={{
                        backgroundColor: '#15161d',
                        border: '1px solid rgba(255,255,255,0.08)',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#fff',
                      }}
                    />
                    <Bar dataKey="count" radius={[8, 8, 8, 8]}>
                      {severityData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-3 border-t border-white/[0.06] text-xs">
                {severityData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-charcoal-300">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-semibold text-white metric-num">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent Scans Table */}
        <div className="lg:col-span-7 linear-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Recent Scans</h2>
                <p className="text-xs text-charcoal-400 mt-0.5">
                  Latest automated security checks
                </p>
              </div>
              <Link
                to="/history"
                className="inline-flex items-center gap-1 text-xs font-medium text-lavender hover:underline"
              >
                View scan history
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {apiError ? (
              <div className="py-12 text-center text-xs text-charcoal-400">
                Scan records are unavailable while the backend is disconnected.
              </div>
            ) : recentScans.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-xs text-charcoal-400">No scans have been run yet.</p>
                <Link
                  to="/scans"
                  className="inline-block text-xs font-medium text-lavender hover:underline"
                >
                  Start a security scan
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11px] font-medium text-charcoal-400">
                      <th className="pb-2.5">Website</th>
                      <th className="pb-2.5">Scan Date</th>
                      <th className="pb-2.5">Status</th>
                      <th className="pb-2.5 text-right">Findings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {recentScans.map((scan) => (
                      <tr
                        key={scan.scan_id}
                        onClick={() => navigate(`/scans/${scan.scan_id}`)}
                        className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 font-medium text-white">{scan.domain}</td>
                        <td className="py-3.5 text-charcoal-400">
                          {formatDate(scan.completed_at || scan.started_at)}
                        </td>
                        <td className="py-3.5">
                          <StatusBadge status={scan.status} type="status" />
                        </td>
                        <td className="py-3.5 text-right font-semibold text-white metric-num">
                          {scan.total_vulnerability_count ?? scan.total_vulns ?? 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
