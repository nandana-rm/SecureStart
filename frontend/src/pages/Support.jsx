import React, { useState } from 'react';
import { useSecurity } from '../context/SecurityContext';
import {
  MessageSquare,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export default function Support() {
  const { showToast } = useSecurity();
  const [openFaq, setOpenFaq] = useState(0);

  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');

  const faqs = [
    {
      q: 'Will running a SecureStart assessment affect my live website or checkout traffic?',
      a: 'No. SecureStart performs strictly non-destructive baseline checks. It probes HTTP redirection, validates public TLS certificates, evaluates response headers, inspects cookie flags, and runs a passive OWASP ZAP crawler. It does not perform invasive fuzzing, stress attacks, or database write injections.',
    },
    {
      q: 'How is the 0–100 Security Health Score calculated?',
      a: 'Every assessment starts from a base score of 100 points. Points are deducted based on detected vulnerability severity: Critical: −20 pts, High: −10 pts, Medium: −5 pts, Low: −2 pts, Informational: 0 pts. The score floor is zero: max(0, 100 − total deductions). Scores 80–100 are rated "Good", 50–79 "Needs Attention", and 0–49 "At Risk".',
    },
    {
      q: 'Why do I need to verify website ownership before running scans?',
      a: 'To guarantee responsible and ethical cybersecurity practices. We prevent automated scans against targets unless you prove administrative control over the domain via a DNS TXT record or an HTML token file.',
    },
    {
      q: 'How does the AI Remediation Engine work?',
      a: 'Our remediation engine uses Gemini 1.5 Flash to translate technical vulnerability jargon into plain-English business impacts and clear, step-by-step remediation commands tailored for small business owners.',
    },
  ];

  const handleContactSubmit = (e) => {
    e.preventDefault();
    if (!contactSubject || !contactMessage) {
      showToast('Please fill out both subject and message', 'error');
      return;
    }
    setContactSubject('');
    setContactMessage('');
    showToast('Inquiry dispatched to our cybersecurity team', 'success');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <div className="pb-2 border-b border-white/[0.06]">
        <h2 className="text-xl font-bold text-white tracking-tight">Help & Documentation</h2>
        <p className="text-xs text-charcoal-400 mt-0.5">
          Methodology documentation, audit guidelines, and technical inquiries.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* FAQs */}
        <div className="md:col-span-2 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-charcoal-400">Frequently Asked Questions</h3>
          <div className="space-y-2.5">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="linear-card p-3.5 transition cursor-pointer"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                >
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-xs font-semibold text-white leading-relaxed">{faq.q}</h4>
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5 text-lavender shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-charcoal-400 shrink-0" />}
                  </div>
                  {isOpen && (
                    <p className="mt-2.5 pt-2.5 border-t border-white/[0.06] text-[11px] text-charcoal-300 leading-relaxed animate-fade-in">
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Contact Form */}
        <div className="linear-card p-5 space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-white font-bold text-xs mb-1">
              <MessageSquare className="w-3.5 h-3.5 text-lavender" />
              <span>Contact Security Specialist</span>
            </div>
            <p className="text-[11px] text-charcoal-400 mb-3">
              Need assistance reviewing a high-severity finding?
            </p>

            <form onSubmit={handleContactSubmit} className="space-y-2.5">
              <div>
                <input
                  type="text"
                  placeholder="Subject (e.g. DNS TXT help)"
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl px-3 py-1.5 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender"
                />
              </div>
              <div>
                <textarea
                  rows={4}
                  placeholder="Describe your question or domain..."
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  className="w-full bg-charcoal-900 border border-white/[0.07] rounded-xl px-3 py-1.5 text-xs text-white placeholder-charcoal-500 focus:outline-none focus:border-lavender resize-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-lavender hover:bg-lavender-hover text-charcoal-950 font-bold text-xs shadow-card-glow transition"
              >
                Send Inquiry
              </button>
            </form>
          </div>

          <div className="pt-2.5 border-t border-white/[0.06] text-[10px] text-charcoal-400">
            Average response time: &lt; 2 business hours
          </div>
        </div>
      </div>
    </div>
  );
}
