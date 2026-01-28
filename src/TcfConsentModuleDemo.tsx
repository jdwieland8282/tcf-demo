import React, { useMemo, useState } from "react";
import { Card, CardContent } from "./components/ui/card";
//import { Button } from "./components/ui/button";
import { AlertCircle, Check, X } from "lucide-react";
import { TCString } from "@iabtcf/core";

/**
 * NOTE ABOUT THE FIX
 * Previous errors came from malformed JSX (e.g., missing closing tags) and escaped characters.
 * This version ensures every opening tag has a matching closing tag (notably <span>),
 * and escapes literal `${...}` in code samples when needed.
 */

// ——— Small UI helpers ———
const PURPOSE_LABELS: Record<number, string> = {
  1: 'storage',
  2: 'basicAds',
  3: 'adsProfile',
  4: 'personalizedAds',
  5: 'contentProfile',
  6: 'personalizedContent',
  7: 'measurement',
  8: 'marketResearch',
  9: 'improveProducts',
  10: 'security',
};
const PURPOSE_TITLES: Record<number, string> = {
  1: 'Store and/or access information on a device',
  2: 'Select basic ads',
  3: 'Create a personalised ads profile',
  4: 'Select personalised ads',
  5: 'Create a personalised content profile',
  6: 'Select personalised content',
  7: 'Measure ad and content performance',
  8: 'Apply market research to generate audience insights',
  9: 'Develop and improve products',
  10: 'Ensure security, prevent fraud, and debug',
};
const BoolChip: React.FC<{ value: boolean }> = ({ value }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
      value ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
    }`}
  >
    {value ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />} {value ? "Yes" : "No"}
  </span>
);

const PurposeGrid: React.FC<{ purposes: Record<number, boolean> }> = ({ purposes }) => (
  <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
    {Array.from({ length: 10 }, (_, i) => i + 1).map((pid) => {
      const allowed = !!purposes[pid];
      return (
        <div
          key={pid}
          className={`flex items-center rounded-xl px-3 py-2 shadow-sm border transition-colors ${
            allowed ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold shrink-0">P{pid}</span>
            {PURPOSE_LABELS[pid] && (
              <span
                className="text-[11px] text-slate-600 truncate"
                title={PURPOSE_TITLES[pid] || PURPOSE_LABELS[pid]}
              >
                {PURPOSE_LABELS[pid]}
              </span>
            )}
          </div>
        </div>
      );
    })}
  </div>
);

// ——— Decode a TC string ———
function decodeTC(tc: string) {
  try {
    const m = TCString.decode(tc.trim());
    const purposes: Record<number, boolean> = {};
    for (let pid = 1; pid <= 10; pid++) purposes[pid] = !!m.purposeConsents?.has?.(pid);
    const vendor52 = !!m.vendorConsents?.has?.(52);
    return { ok: true as const, purposes, vendor52 };
  } catch (err: any) {
    return { ok: false as const, error: err?.message || "Unable to decode TC string." };
  }
}

// ——— Simple tcfControl-like parser ———
// Supports: storage(P1), basicAds(P2), personalizedAds(P4), measurement(P7)
function parseSimpleConfig(text: string) {
  const lower = text.toLowerCase();
  const requiredPids: number[] = [];
  const has = (needle: string, alt?: string) => lower.includes(needle) || (alt ? lower.includes(alt) : false);
  const requiresPurpose = (purposeKey: string) =>
    (has(`purpose: "${purposeKey}"`, `purpose: '${purposeKey}'`) && has("enforcepurpose: true"));

  if (requiresPurpose("storage")) requiredPids.push(1);
  if (requiresPurpose("basicads")) requiredPids.push(2);
  if (requiresPurpose("personalizedads")) requiredPids.push(4);
  if (requiresPurpose("measurement")) requiredPids.push(7);

  const needVendor = has("enforcevendor: true");
  return { requiredPids, needVendor };
}

export default function TcfConsentModuleDemo() {
  // ——— Step 1 examples ———
  const [tcA, setTcA] = useState(
    "CQXRZAAQXRZAAPoABABGB6EAAIAAAAAAAAYgAaQAQAaAAAAA.QAAA.IAAA"
  );
  const [tcB, setTcB] = useState(
    "CQXRZAAQXRZAAPoABABGB6EAAAAAAAAAAAYgAAAAAAAA.QAAA.IAAA"
  );
  const parsedA = useMemo(() => (tcA ? decodeTC(tcA) : null), [tcA]);
  const parsedB = useMemo(() => (tcB ? decodeTC(tcB) : null), [tcB]);
  const shorten = (s: string) => `${s.slice(0, 10)}…${s.slice(-6)}`;

  // ——— Step 2 config (simplified: purpose(s) + vendor 52) ———
  const [configText, setConfigText] = useState(`pbjs.setConfig({
  consentManagement: {
    gdpr: {
      cmpApi: 'iab',
      timeout: 8000,
      defaultGdprScope: true,
      rules: [ { purpose: "storage", enforcePurpose: true, enforceVendor: true } ]
    }
  }
});`);
  const cfg = useMemo(() => parseSimpleConfig(configText), [configText]);

  // Selection for A/B in Step 2
  const [selected, setSelected] = useState<'A' | 'B'>('A');
  const chosen = selected === 'A' ? parsedA : parsedB;

  // Evaluate chosen TC against configured purposes/vendor
  const evalDecision = useMemo(() => {
    if (!chosen || !chosen.ok) return null;
    const vendorOK = !!chosen.vendor52; // Rubicon = 52

    const required = (cfg.requiredPids || []).map((pid: number) => ({ pid, ok: !!chosen.purposes[pid] }));
    const requiresP1 = (cfg.requiredPids || []).includes(1);
    const requiresP2 = (cfg.requiredPids || []).includes(2);

    // Bidders are only gated by basicAds (P2); storage (P1) should not block bidders
    let bidsAllowed = true;
    if (requiresP2) {
      bidsAllowed = !!chosen.purposes[2] && (!cfg.needVendor || vendorOK);
    }

    // User IDs require storage consent (if configured)
    const userIdsEnabled = !requiresP1 || !!chosen.purposes[1];

    // User sync pixels require storage and, if enforceVendor is true, the vendor consent
    const userSyncRubiconAllowed = userIdsEnabled && (!cfg.needVendor || vendorOK);

    return { vendorOK, bidsAllowed, userIdsEnabled, userSyncRubiconAllowed, required };
  }, [chosen, cfg]);

  return (
    <div className="min-h-screen w-full bg-gradient-to-b from-slate-50 to-slate-100 text-slate-900 p-6 md:p-10">
      <div className="mx-auto max-w-6xl space-y-10">
        {/* Step 1 */}
        <header>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
            tcfConsent Module · Step 1 — Transparency and Consent Framework
          </h1>
          <p className="text-slate-600 mt-1">
            Paste a TCF string for two examples. We show P1–P10 and Vendor 52 (Rubicon) consent.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Example A */}
          <Card className="rounded-2xl shadow-sm border bg-white/70">
            <CardContent className="p-5 space-y-4">
              <h2 className="font-semibold text-lg">Example A</h2>
              <p className="text-xs text-slate-500">
                Default: <code className="font-mono">{shorten(tcA)}</code>
              </p>
              <textarea
                value={tcA}
                onChange={(e) => setTcA(e.target.value)}
                className="w-full h-28 md:h-32 rounded-xl border px-3 py-2 text-sm font-mono bg-white/80 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {parsedA && (parsedA.ok ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Vendor 52 consent</span>
                    <BoolChip value={parsedA.vendor52} />
                  </div>
                  <PurposeGrid purposes={parsedA.purposes} />
                </div>
              ) : (
                <div className="flex items-start gap-2 text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                  <AlertCircle className="h-5 w-5 mt-0.5" />
                  <div className="text-sm">
                    <div className="font-semibold">Decode error</div>
                    <div>{parsedA.error}</div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Example B */}
          <Card className="rounded-2xl shadow-sm border bg-white/70">
            <CardContent className="p-5 space-y-4">
              <h2 className="font-semibold text-lg">Example B</h2>
              <p className="text-xs text-slate-500">
                Default: <code className="font-mono">{shorten(tcB)}</code>
              </p>
              <textarea
                value={tcB}
                onChange={(e) => setTcB(e.target.value)}
                className="w-full h-28 md:h-32 rounded-xl border px-3 py-2 text-sm font-mono bg-white/80 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {parsedB && (parsedB.ok ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Vendor 52 consent</span>
                    <BoolChip value={parsedB.vendor52} />
                  </div>
                  <PurposeGrid purposes={parsedB.purposes} />
                </div>
              ) : (
                <div className="flex items-start gap-2 text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
                  <AlertCircle className="h-5 w-5 mt-0.5" />
                  <div className="text-sm">
                    <div className="font-semibold">Decode error</div>
                    <div>{parsedB.error}</div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Step 2 — tcfControl Rules */}
        <section className="space-y-4">
          <h2 className="text-xl md:text-2xl font-bold tracking-tight">Step 2 — tcfControl Rules (simple)</h2>
          <p className="text-slate-600 text-sm">
            By default this config requires <strong>Purpose 1 (storage)</strong> and <strong>Vendor 52 (Rubicon)</strong> consent.
            Edit the purpose (e.g., <code className="font-mono">"basicAds"</code> or <code className="font-mono">"personalizedAds"</code>) to see the decision change.
          </p>

          <Card className="rounded-2xl shadow-sm border bg-white/70">
            <CardContent className="p-5 space-y-3">
              <textarea
                value={configText}
                onChange={(e) => setConfigText(e.target.value)}
                className="w-full h-40 rounded-xl border px-3 py-2 text-xs font-mono bg-white/80 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="text-xs text-slate-600">
                Required purposes (IDs): [
                {cfg.requiredPids && cfg.requiredPids.length ? cfg.requiredPids.join(', ') : 'none'}] · Vendor 52 required ={' '}
                <BoolChip value={cfg.needVendor} />
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-sm border bg-white/70">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Evaluate Examples</h3>
                <div className="inline-flex rounded-xl border overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setSelected('A')}
                    className={`px-3 py-1.5 text-sm ${selected === 'A' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'}`}
                  >
                    Example A
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelected('B')}
                    className={`px-3 py-1.5 text-sm border-l ${selected === 'B' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'}`}
                  >
                    Example B
                  </button>
                </div>
              </div>
              {!evalDecision ? (
                <div className="text-sm text-slate-600">Provide a valid TC string and config to evaluate.</div>
              ) : (
                <div className="space-y-3">
                  <div
                    className={`${
                      evalDecision.bidsAllowed ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'
                    } rounded-2xl border p-4`}
                  >
                    <div className="text-sm text-slate-600 mb-1">Bids to Rubicon (vendor:52)</div>
                    </div>

                  <div className="grid md:grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <div className="text-sm font-medium">Required purposes</div>
                      {evalDecision.required && evalDecision.required.length ? (
                        evalDecision.required.map((r) => (
                          <div
                            key={r.pid}
                            className="flex items-center justify-between bg-white rounded-xl border p-3"
                          >
                            <span
                              className="text-sm block truncate flex-1 min-w-0"
                              title={`P${r.pid}${PURPOSE_TITLES[r.pid] ? ' · ' + PURPOSE_TITLES[r.pid] : ''}`}
                            >
                              P{r.pid}{PURPOSE_LABELS[r.pid] ? ` · ${PURPOSE_LABELS[r.pid]}` : ''}
                            </span>
                            <BoolChip value={r.ok} />
                          </div>
                        ))
                      ) : (
                        <div className="text-xs text-slate-600">No purposes required by config.</div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between bg-white rounded-xl border p-3">
                        <span className="text-sm font-medium">Vendor 52 consent</span>
                        <BoolChip value={evalDecision.vendorOK} />
                      </div>
                      <div className="flex items-center justify-between bg-white rounded-xl border p-3">
                        <span className="text-sm font-medium">Rubicon user sync allowed</span>
                        <BoolChip value={evalDecision.userSyncRubiconAllowed} />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          </section>

        {/* Step 3 — Prebid Application (example code) */}
        <section className="space-y-4">
          <h2 className="text-xl md:text-2xl font-bold tracking-tight">Step 3 — Prebid Application</h2>
          <Card className="rounded-2xl shadow-sm border bg-white/70">
            <CardContent className="p-5 space-y-3 text-sm font-mono">
              {evalDecision ? (
                evalDecision.bidsAllowed ? (
                  <pre>{`// Bids allowed (e.g., P2 satisfied). User IDs: ${evalDecision.userIdsEnabled ? 'on' : 'off'}; User sync for Rubicon: ${evalDecision.userSyncRubiconAllowed ? 'on' : 'off'}
pbjs.requestBids({
  adUnits: [{
    code: 'div-1',
    mediaTypes: { banner: { sizes: [[300,250]] } },
    bids: [ { bidder: 'rubicon', params: { accountId: 123, siteId: 456 } } ]
  }]
});`}</pre>
                ) : (
                  <pre>{`// Bids blocked (e.g., P2 missing or vendor consent required for P2). User IDs: ${evalDecision.userIdsEnabled ? 'on' : 'off'}; User sync for Rubicon: ${evalDecision.userSyncRubiconAllowed ? 'on' : 'off'}
pbjs.requestBids({
  adUnits: [{
    code: 'div-1',
    mediaTypes: { banner: { sizes: [[300,250]] } },
    bids: [] // Rubicon blocked by tcfControl (P2 requirement)
  }]
});`}</pre>
                )
              ) : (
                <div className="text-slate-600">Evaluate an example first to see Prebid code.</div>
              )}
            </CardContent>
          </Card></section>

        {/* Step 3 — Creative Render Demo */}
        <section className="space-y-4">
          <h2 className="text-xl md:text-2xl font-bold tracking-tight">Step 3 — Creative Render Demo</h2>
          <Card className="rounded-2xl shadow-sm border bg-white/70">
            <CardContent className="p-5 space-y-4">
              {!evalDecision ? (
                <div className="text-slate-600 text-sm">Evaluate an example in Step 2 to preview the creative.</div>
              ) : (
                <div className="flex flex-col md:flex-row gap-6">
                  <div className={`${evalDecision.bidsAllowed ? 'bg-gradient-to-br from-indigo-100 to-indigo-200 border-indigo-300' : 'bg-slate-50 border-slate-200'} w-[300px] h-[250px] rounded-xl border flex items-center justify-center`}>
                    {evalDecision.bidsAllowed ? (
                      <div className="text-center">
                        <div className="text-xs uppercase tracking-wide text-slate-600">Mock Creative</div>
                        <div className="text-lg font-semibold">Rubicon Ad 300×250</div>
                        <div className="mt-1 text-[11px] text-slate-500">Rendered (P2 satisfied{cfg.needVendor ? (evalDecision.vendorOK ? ', vendor ok' : ', vendor missing') : ''})</div>
                      </div>
                    ) : (
                      <div className="text-center text-slate-500">
                        <div className="text-xs uppercase tracking-wide">No Ad</div>
                        <div className="mt-1 text-[11px]">Blocked by tcfControl</div>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 text-sm text-slate-700">
                    <div className="mb-2">Render status: <BoolChip value={!!evalDecision.bidsAllowed} /></div>
                    <ul className="list-disc pl-5 space-y-1">
                      {(() => {
                        const reasons: string[] = [];
                        const reqP2 = (evalDecision.required || []).find((r: any) => r.pid === 2);
                        if (reqP2 && !reqP2.ok) reasons.push('basicAds (P2) consent missing');
                        if (cfg.needVendor && !evalDecision.vendorOK) reasons.push('Vendor 52 consent missing');
                        if (!reasons.length) reasons.push('All requirements satisfied for bidding');
                        return reasons.map((r, i) => <li key={i}>{r}</li>);
                      })()}
                    </ul>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </section>

      </div>
    </div>
  );
}
