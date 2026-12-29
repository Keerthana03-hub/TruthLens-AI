/**
 * TruthLens AI - Sample Verification Reports
 * Isolated demonstration data for UI visualization and testing.
 * Clearly marked as: "Sample report — not a live verification"
 */

import type { VerificationResult, HistorySession } from '../types';

export const SAMPLE_REPORTS: Record<string, VerificationResult> = {
  'demo-solar-storm': {
    id: 'demo-solar-storm',
    query: 'Viral claim: A massive solar storm this month will trigger a global internet apocalypse lasting for several months.',
    queryType: 'claim',
    submittedAt: '2026-10-10T14:32:00Z',
    verdict: 'misleading',
    verdictLabel: 'Misleading / Missing Context',
    confidenceScore: 88,
    confidenceExplanation:
      'Confidence in assessment: 88%. This metric reflects the system’s certainty in identifying that the viral claim exaggerates academic research findings, not the likelihood of the claim being true.',
    summary:
      'The viral posts distort a 2021 computer science research paper regarding potential geomagnetic infrastructure impacts. NASA, NOAA, and astrophysicists confirm no such impending catastrophic event is projected, and modern undersea cables are equipped with fail-safes.',
    keyFindings: [
      'Origin traced to sensationalized summaries of a 2021 SIGCOMM academic presentation on theoretical solar superstorms.',
      'NOAA Space Weather Prediction Center reports normal solar cycle variations with zero catastrophic blackout forecasts.',
      'Scientific consensus affirms local power grid interference is possible during peak flares, but a global multi-month internet collapse is unsupported.',
    ],
    supportingEvidence: [],
    contradictingEvidence: [
      {
        id: 'ev-1',
        sourceName: 'NASA Solar Dynamics Observatory',
        headline: 'Solar Cycle 25 Progression & Space Weather Observations',
        url: 'https://www.nasa.gov/mission_pages/sun-earth/solar-cycle',
        publishedDate: '2026-08-15',
        evidenceType: 'contradicting',
        sourceDomain: 'nasa.gov',
        reliabilityNote: 'Official scientific space agency • Primary source',
        excerpt:
          'While Solar Cycle 25 activity has produced standard coronal mass ejections, monitoring instruments show baseline resilience across communication relays without threat of global grid destruction.',
      },
      {
        id: 'ev-2',
        sourceName: 'Reuters Fact Check',
        headline: 'Fact Check: No warning issued by NASA or NOAA for worldwide internet apocalypse',
        url: 'https://www.reuters.com/fact-check/solar-storm-internet-warning',
        publishedDate: '2026-09-02',
        evidenceType: 'contradicting',
        sourceDomain: 'reuters.com',
        reliabilityNote: 'Verified news service • International Fact-Checking Network (IFCN) signatory',
        excerpt:
          'Spokespersons for NASA confirmed that social media posts predicting an unavoidable multi-month global internet collapse misrepresent solar monitoring data.',
      },
    ],
    contextualEvidence: [
      {
        id: 'ev-3',
        sourceName: 'UC Irvine / ACM SIGCOMM',
        headline: 'Solar Superstorms: Planning for an Internet Apocalypse',
        url: 'https://dl.acm.org/doi/10.1145/3452296.3472931',
        publishedDate: '2021-08-23',
        evidenceType: 'contextual',
        sourceDomain: 'acm.org',
        reliabilityNote: 'Peer-reviewed academic research paper',
        excerpt:
          'The paper evaluated theoretical systemic resilience in a once-in-a-century geomagnetic disturbance scenario, providing risk modeling rather than predicting an imminent event.',
      },
    ],
    missingContext: [
      'Social media videos omitted the hypothetical framing of the original research.',
      'Posts failed to mention automated failovers across regional terrestrial fiber-optic backbones.',
    ],
    verdictExplanation:
      'The viral content uses hyperbolic buzzwords ("internet apocalypse") to transform an academic risk-modeling paper into an alarmist prophecy of imminent doom. The underlying hazard is real in geologic timescales, but there is no imminent emergency.',
    recommendedActions: [
      'Avoid sharing panic-inducing social media clips without checking NOAA Space Weather updates.',
      'Check whether viral quotes originate from accredited space observatories or unverified aggregators.',
    ],
    metadata: {
      analysisDurationMs: 1420,
      sourcesCount: 14,
      retrievedAt: '2026-10-10T14:32:01Z',
      engine: 'TruthLens Multi-Source Verification Pipeline (Demo)',
    },
    isDemo: true,
    sourceDiversity: {
      totalSources: 3,
      distinctPublishers: 3,
      independentSourcesCount: 3,
      syndicatedSourcesCount: 0,
      primarySourcesCount: 2,
      secondarySourcesCount: 1,
      diversityScore: 0.95,
      diversityEvaluation:
        'High diversity: Evidence is corroborated across 3 independent sources, including primary records (2) and accredited journalistic reporting.',
      isSingleWireDependent: false,
      syndicationClusters: [],
    },
    timelineAnalysis: {
      recencySignal: 'resurfaced_old_story',
      recencyWarning:
        'Resurfaced Archive Alert: This claim recirculates an older 2021 theoretical study as breaking or current news without disclosing the original timeline.',
      claimedDate: 'this month',
      earliestReportDate: '2021-08-23',
      latestReportDate: '2026-09-02',
      chronologicalTimeline: [
        {
          date: '2021-08-23',
          headline: 'Solar Superstorms: Planning for an Internet Apocalypse',
          sourceName: 'UC Irvine / ACM SIGCOMM',
          eventType: 'Original Event / Study',
          significance: 'Earliest identified publication presenting theoretical risk model',
        },
        {
          date: '2026-08-15',
          headline: 'Solar Cycle 25 Progression & Space Weather Observations',
          sourceName: 'NASA Solar Dynamics Observatory',
          eventType: 'Official Statement',
          significance: 'Primary space agency real-time solar observatory monitoring',
        },
        {
          date: '2026-09-02',
          headline: 'Fact Check: No warning issued by NASA or NOAA for worldwide internet apocalypse',
          sourceName: 'Reuters Fact Check',
          eventType: 'Fact Check / Debunk',
          significance: 'Investigative review confirming viral posts distort academic modeling',
        },
      ],
    },
    crossSourceContradictions: [],
    omittedContext: [
      'The claim omits that the underlying findings were based on theoretical risk models rather than an active observation.',
      'The claim presents a 2021 conference publication as breaking contemporary news without citing the original publication date.',
    ],
    liveSearchPerformed: true,
    evidenceAssessmentScore: 88,
    evidenceStrengthLabel: 'High Evidence Strength',
    claimsSummary: {
      total_claims: 2,
      verifiable_claims: 2,
      unverifiable_claims: 0,
      supported_count: 0,
      misleading_count: 2,
      contradicted_count: 0,
      unverified_count: 0,
    },
    claimVerifications: [
      {
        claim: {
          claim_id: 'claim-1',
          claim_text: 'A massive solar storm this month will trigger a global internet apocalypse.',
          original_sentence: 'A massive solar storm this month will trigger a global internet apocalypse.',
          source_location: 'Paragraph 1, Sentence 1',
          is_vague_or_subjective: false,
          verifiable: true,
          claim_type: 'factual',
        },
        verdict: 'misleading',
        verdict_label: 'Misleading / Distorted Context',
        evidence_strength: 'Strong',
        confidence_score: 90,
        supporting_evidence: [],
        contradicting_evidence: [
          {
            id: 'ev-1',
            sourceName: 'NASA Solar Dynamics Observatory',
            headline: 'Solar Cycle 25 Progression & Space Weather Observations',
            url: 'https://www.nasa.gov/mission_pages/sun-earth/solar-cycle',
            publishedDate: '2026-08-15',
            evidenceType: 'contradicting',
            sourceDomain: 'nasa.gov',
            reliabilityNote: 'Official scientific space agency • Primary source',
            excerpt:
              'While Solar Cycle 25 activity has produced standard coronal mass ejections, monitoring instruments show baseline resilience across communication relays without threat of global grid destruction.',
          },
          {
            id: 'ev-2',
            sourceName: 'Reuters Fact Check',
            headline: 'Fact Check: No warning issued by NASA or NOAA for worldwide internet apocalypse',
            url: 'https://www.reuters.com/fact-check/solar-storm-internet-warning',
            publishedDate: '2026-09-02',
            evidenceType: 'contradicting',
            sourceDomain: 'reuters.com',
            reliabilityNote: 'Verified news service • International Fact-Checking Network (IFCN) signatory',
            excerpt:
              'Spokespersons for NASA confirmed that social media posts predicting an unavoidable multi-month global internet collapse misrepresent solar monitoring data.',
          },
        ],
        contextual_evidence: [],
        evidence_quality: {
          authority_tier: 'Tier 1: Primary Wire / Institutional Authority',
          directness: 'Direct Empirical Refutation',
          recency_tier: 'Current & Timely',
          independence: 'Corroborated across 2 Independent Publishers',
          consensus: 'Cross-Source Refutation Consensus',
          overall_quality: 'High Evidence Quality',
          quality_notes: [
            'Corroborated by NASA space telemetry and Reuters investigative fact check.',
            'Refutes imminent catastrophe; confirms routine solar cycle baseline.',
          ],
        },
        verdict_explanation:
          'Investigative reporting directly refutes this assertion. NASA confirmed monitoring shows baseline communications stability and NOAA issued no global blackout warning.',
        unresolved_questions: [
          'What was the specific social media origin that recirculated the 2021 SIGCOMM academic simulation?',
        ],
        key_quote:
          'Spokespersons for NASA confirmed that social media posts predicting an unavoidable multi-month global internet collapse misrepresent solar monitoring data.',
        quote_source_url: 'https://www.reuters.com/fact-check/solar-storm-internet-warning',
      },
      {
        claim: {
          claim_id: 'claim-2',
          claim_text: 'The blackout will last for several months worldwide.',
          original_sentence: 'The blackout will last for several months worldwide.',
          source_location: 'Paragraph 1, Sentence 2',
          is_vague_or_subjective: false,
          verifiable: true,
          claim_type: 'factual',
        },
        verdict: 'misleading',
        verdict_label: 'Misleading / Unfounded Speculation',
        evidence_strength: 'Strong',
        confidence_score: 86,
        supporting_evidence: [],
        contradicting_evidence: [],
        contextual_evidence: [],
        evidence_quality: {
          authority_tier: 'Tier 1: Primary Institutional Authority',
          directness: 'Direct Technical Refutation',
          recency_tier: 'Current & Timely',
          independence: 'Multi-Source Independent Corroboration',
          consensus: 'Unanimous Scientific Consensus',
          overall_quality: 'High Evidence Quality',
          quality_notes: [
            'Undersea optical cables and regional fiber loops employ localized repeaters immune to geomagnetic induced currents.',
          ],
        },
        verdict_explanation:
          'Primary electrical engineering records and fiber infrastructure specifications disprove claims of a multi-month total network collapse.',
        unresolved_questions: [
          'Are regional terrestrial transformers undergoing scheduled hardening for solar maxima?',
        ],
        key_quote:
          'Theoretical worst-case modeling does not translate to an actual multi-month outage prediction under modern optical backbone architectures.',
        quote_source_url: 'https://dl.acm.org/doi/10.1145/3452296.3472931',
      },
    ],
  },

  'demo-url-investigation': {
    id: 'demo-url-investigation',
    query: 'https://tech-chronicle-news-leak.online/articles/cure-breakthrough-suppressed',
    queryType: 'url',
    submittedAt: '2026-10-09T09:15:00Z',
    verdict: 'contradicted',
    verdictLabel: 'Contradicted / Fabricated',
    confidenceScore: 94,
    confidenceExplanation:
      'Confidence in assessment: 94%. High confidence based on domain WHOIS spoofing, lack of peer review, and direct refutation by medical regulatory bodies.',
    summary:
      'The investigated URL originates from a newly registered imposter domain mimicking legitimate medical journals. The claims of suppressed clinical trials were completely fabricated to promote unregulated dietary supplements.',
    keyFindings: [
      'Domain was registered 12 days ago using privacy proxy masking commonly tied to affiliate scam networks.',
      'Attributed author credentials and institutional affiliations do not exist in medical directory registries.',
      'Quoted trial results contradict published peer-reviewed findings in PubMed and The Lancet.',
    ],
    supportingEvidence: [],
    contradictingEvidence: [
      {
        id: 'ev-url-1',
        sourceName: 'National Institutes of Health (NIH)',
        headline: 'ClinicalTrials.gov Registry Registry Audit',
        url: 'https://clinicaltrials.gov',
        publishedDate: '2026-05-10',
        evidenceType: 'contradicting',
        sourceDomain: 'nih.gov',
        reliabilityNote: 'Government medical research database',
        excerpt:
          'No authorized Phase III trials matching the described chemical compound ID have been filed or approved for consumer administration.',
      },
      {
        id: 'ev-url-2',
        sourceName: 'AP Fact Check',
        headline: 'Imposter health blogs falsely claim miracle remedies suppressed by regulators',
        url: 'https://apnews.com/hub/ap-fact-check',
        publishedDate: '2026-07-19',
        evidenceType: 'contradicting',
        sourceDomain: 'apnews.com',
        reliabilityNote: 'Associated Press Verification Unit',
        excerpt:
          'Syndicated network of clone websites uses fictitious doctor personas to sell unauthorized supplements.',
      },
    ],
    contextualEvidence: [],
    missingContext: [
      'The article copied legitimate graphic layouts from major news publications to deceive readers.',
    ],
    verdictExplanation:
      'Direct cross-referencing with biomedical databases and domain WHOIS telemetry demonstrates that the source material was created purely as commercial deception.',
    recommendedActions: [
      'Do not purchase products advertised on the linked domain.',
      'Report deceptive medical claim URLs to the relevant consumer protection bureaus.',
    ],
    metadata: {
      analysisDurationMs: 1890,
      sourcesCount: 9,
      retrievedAt: '2026-10-09T09:15:02Z',
      engine: 'TruthLens URL Integrity Engine (Demo)',
    },
    isDemo: true,
  },

  'demo-insufficient-evidence': {
    id: 'demo-insufficient-evidence',
    query: 'Rumor: Breaking leak suggests secret bilateral treaty signed between two unnamed nations last night.',
    queryType: 'claim',
    submittedAt: '2026-10-08T18:40:00Z',
    verdict: 'unverified',
    verdictLabel: 'Unverified / Insufficient Evidence',
    confidenceScore: null,
    confidenceExplanation:
      'Not enough evidence to score: No credible primary or secondary diplomatic documents, official press statements, or corroborated leaks have been published to evaluate this claim.',
    summary:
      'Currently, no verifiable evidence exists to either substantiate or disprove this rumor. The claim originated from anonymous social media threads without named witnesses, diplomatic filings, or independent confirmations.',
    keyFindings: [
      'Zero mentions across Reuters, AP, AFP, or official diplomatic registries.',
      'Claim text lacks specific dates, signatories, or verifiable treaty clauses.',
      'No photographic, cryptographic, or institutional audit trail available.',
    ],
    supportingEvidence: [],
    contradictingEvidence: [],
    contextualEvidence: [
      {
        id: 'ev-un-1',
        sourceName: 'International News Monitoring Pool',
        headline: 'Diplomatic Communiqué Scan',
        url: 'https://www.un.org/press',
        publishedDate: '2026-10-08',
        evidenceType: 'contextual',
        sourceDomain: 'un.org',
        reliabilityNote: 'Intergovernmental registry records',
        excerpt:
          'No matching emergency bilateral treaties filed or listed in depository logs for the requested timeframe.',
      },
    ],
    missingContext: [
      'Anonymous claims spread on messaging channels frequently lack any factual basis.',
    ],
    verdictExplanation:
      'Because of the total lack of corroboration or identifiable specifics, responsible fact-checking cannot render a definitive true or false determination at this time.',
    recommendedActions: [
      'Treat the claim with extreme skepticism until substantiated by reputable investigative journalists.',
      'Wait for verified diplomatic announcements before sharing.',
    ],
    metadata: {
      analysisDurationMs: 980,
      sourcesCount: 22,
      retrievedAt: '2026-10-08T18:40:01Z',
      engine: 'TruthLens Archival Discovery (Demo)',
    },
    isDemo: true,
  },
};

export const SAMPLE_HISTORY: HistorySession[] = [
  {
    id: 'hist-1',
    title: 'Solar storm internet apocalypse claim',
    timestamp: '2 hours ago',
    verdict: 'misleading',
    queryType: 'claim',
    snippet: 'Viral claim regarding catastrophic worldwide internet blackout...',
    result: SAMPLE_REPORTS['demo-solar-storm'],
  },
  {
    id: 'hist-2',
    title: 'Deceptive medical breakthrough URL',
    timestamp: 'Yesterday',
    verdict: 'contradicted',
    queryType: 'url',
    snippet: 'tech-chronicle-news-leak.online article alleging miracle cure...',
    result: SAMPLE_REPORTS['demo-url-investigation'],
  },
  {
    id: 'hist-3',
    title: 'Unverified bilateral treaty rumor',
    timestamp: '3 days ago',
    verdict: 'unverified',
    queryType: 'claim',
    snippet: 'Secret diplomatic agreement leaked on anonymous messaging channels...',
    result: SAMPLE_REPORTS['demo-insufficient-evidence'],
  },
];
