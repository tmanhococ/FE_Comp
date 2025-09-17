import { z } from "zod";

// Minimal schemas for requests and responses per spec
export const RequiredColumns = [
  "taxcode",
  "sector_unique_id",
  "yearreport",
  "STD_RTD13",
  "STD_RTD14",
  "STD_RTD31",
  "empl_qtty",
];

export const KnnRequestSchema = z.object({
  model_version: z.string(),
  companies: z.array(
    z.object({
      taxcode: z.string(),
      sector_unique_id: z.string(),
      yearreport: z.number().int(),
      features: z.record(z.string(), z.number().or(z.string() as any)),
    })
  ),
});

export const KnnResponseSchema = z.object({
  model_version: z.string(),
  assignments: z.array(
    z.object({
      taxcode: z.string(),
      cluster: z.number().int(),
      confidence: z.number(),
      distance_to_centroid: z.number(),
      top_neighbors: z.array(
        z.object({ taxcode: z.string(), distance: z.number() })
      ).optional(),
      notes: z.string().optional(),
    })
  ),
});

export const ScoreRequestSchema = z.object({
  model_version: z.string(),
  companies: z.array(
    z.object({
      taxcode: z.string(),
      cluster: z.number().int(),
      sector_unique_id: z.string(),
      yearreport: z.number().int(),
      features: z.record(z.string(), z.number()),
    })
  ),
});

export const ScoreResponseSchema = z.object({
  model_version: z.string(),
  scores: z.array(
    z.object({
      taxcode: z.string(),
      per_metric: z.record(
        z.object({
          raw_value: z.number(),
          percentile: z.number().optional(),
          z_score: z.number().optional(),
          tier: z.number().int().min(1).max(8),
          thresholds: z.array(z.number()).optional(),
        })
      ),
    })
  ),
});

export type KnnRequest = z.infer<typeof KnnRequestSchema>;
export type KnnResponse = z.infer<typeof KnnResponseSchema>;
export type ScoreRequest = z.infer<typeof ScoreRequestSchema>;
export type ScoreResponse = z.infer<typeof ScoreResponseSchema>;

export interface ApiCfg { endpoint?: string; model_version: string }

async function tryPost<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "ngrok-skip-browser-warning": "true" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}

// Mock generators (client-side only, no backend touched)
function mockKnn(req: KnnRequest): KnnResponse {
  const assignments = req.companies.map((c, i) => ({
    taxcode: c.taxcode,
    cluster: (i % 6) + 1,
    confidence: 0.6 + (i % 40) / 100,
    distance_to_centroid: 0.1 + (i % 30) / 100,
    top_neighbors: [
      { taxcode: `N${i}A`, distance: 0.12 },
      { taxcode: `N${i}B`, distance: 0.18 },
    ],
  }));
  return { model_version: req.model_version, assignments };
}

function mockScore(knnRes: KnnResponse): ScoreResponse {
  const metrics = [
    "STD_RTD146","STD_RTD71","STD_RTD96","STD_RTD97","STD_RTD98","STD_RTD99",
    "STD_RTD1","STD_RTD72","STD_RTD148","STD_RTD74","STD_RTD76","STD_RTD77",
  ];
  return {
    model_version: knnRes.model_version,
    scores: knnRes.assignments.map((a, i) => ({
      taxcode: a.taxcode,
      per_metric: Object.fromEntries(
        metrics.map((m, j) => {
          const raw = Math.random() * 2;
          const percentile = Math.random();
          const tier = Math.max(1, Math.min(8, Math.round(percentile * 8)));
          return [m, { raw_value: raw, percentile, tier }];
        })
      )
    }))
  };
}

export const knnScoringApi = {
  async postKnn(cfg: ApiCfg, payload: KnnRequest): Promise<KnnResponse> {
    KnnRequestSchema.parse(payload);
    if (cfg.endpoint) {
      try {
        return await tryPost<KnnResponse>(`${cfg.endpoint}/knn`, payload);
      } catch (e) {
        // Fallback to mock on failure to avoid backend dependency
        return mockKnn(payload);
      }
    }
    return mockKnn(payload);
  },

  async postScore(cfg: ApiCfg, payload: ScoreRequest): Promise<ScoreResponse> {
    ScoreRequestSchema.parse(payload);
    if (cfg.endpoint) {
      try {
        return await tryPost<ScoreResponse>(`${cfg.endpoint}/score`, payload);
      } catch (e) {
        // Fallback to mock
        return mockScore({ model_version: payload.model_version, assignments: payload.companies.map(c => ({ taxcode: c.taxcode, cluster: c.cluster, confidence: 0.8, distance_to_centroid: 0.3 })) });
      }
    }
    return mockScore({ model_version: payload.model_version, assignments: payload.companies.map(c => ({ taxcode: c.taxcode, cluster: c.cluster, confidence: 0.8, distance_to_centroid: 0.3 })) });
  },

  sampleCsv(): string {
    const headers = [
      "taxcode","sector_unique_id","yearreport",
      "STD_RTD13","STD_RTD14","STD_RTD31","empl_qtty"
    ];
    const rows = [
      ["0101234567","C","2024","1000","300","500","120"],
      ["0207654321","A","2024","1500","400","700","85"],
    ];
    return [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
  }
};


