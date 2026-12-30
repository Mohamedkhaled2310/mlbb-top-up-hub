import { describe, expect, it, vi, beforeEach } from "vitest";
import { invalidateStoreDataCache } from "../server/store.service";

const mockRows = [
  {
    offer_id: "mobile_legends_global:weekly_pass",
    game_id: "mlbb",
    category: "weekly_pass",
    name: "Weekly Diamond Pass",
    diamonds: 220,
    bonus_diamonds: 0,
    currency_name: "Diamonds",
    cost_usd: 1.32,
    regions: ["global"],
    active: true,
    raw: {
      fazer_category_id: "mobile_legends_global",
      huge_unused_blob: "x".repeat(5000),
    },
  },
  {
    offer_id: "mobile_legends_brazil:86_diamonds",
    game_id: "mlbb",
    category: "diamonds",
    name: "86 Diamonds (BR)",
    diamonds: 86,
    bonus_diamonds: 0,
    currency_name: "Diamonds",
    cost_usd: 1.1,
    regions: ["br"],
    active: true,
    raw: {
      fazer_category_id: "mobile_legends_brazil",
      huge_unused_blob: "y".repeat(5000),
    },
  },
  {
    offer_id: "pubg_mobile_auto:60_uc",
    game_id: "pubg",
    category: "diamonds",
    name: "60 UC",
    diamonds: 60,
    bonus_diamonds: 0,
    currency_name: "UC",
    cost_usd: 0.9,
    regions: ["global"],
    active: true,
    raw: {
      fazer_category_id: "pubg_mobile_auto",
      huge_unused_blob: "z".repeat(5000),
    },
  },
];

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      if (table === "store_settings") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: 1, egp_rate: 50, packages_synced_at: new Date().toISOString() },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "fazer_packages") {
        let rows = [...mockRows];
        const chain: any = {
          select: () => chain,
          eq: (col: string, val: any) => {
            rows = rows.filter((r: any) => r[col] === val);
            return chain;
          },
          order: () => chain,
          range: async (from: number, to: number) => ({
            data: rows.slice(from, to + 1),
            error: null,
          }),
        };
        return chain;
      }
      return {
        select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
      };
    },
  }),
}));

describe("Lightweight per-page store endpoints", () => {
  beforeEach(() => {
    process.env["SUPABASE_URL"] = "https://example.supabase.co";
    process.env["SUPABASE_SERVICE_ROLE_KEY"] = "test-service-key";
    invalidateStoreDataCache();
  });

  it("GET /api/store/games returns counts and slim hotDeals without full package blobs", async () => {
    const { handleApiRoute } = await import("../server/api-handler");
    const res = await handleApiRoute(new Request("http://localhost/api/store/games"));
    expect(res?.status).toBe(200);
    const json = await res!.json();
    expect(json.success).toBe(true);
    expect(json.packageCounts.mlbb).toBe(2);
    expect(json.packageCounts.pubg).toBe(1);
    expect(json.packages).toBeUndefined();
    expect(json.hotDeals.length).toBeGreaterThan(0);
    expect(json.hotDeals[0].raw?.huge_unused_blob).toBeUndefined();
  });

  it("GET /api/store/regions returns ONLY regions for multi-region games and inline packages for 1-region games", async () => {
    const { handleApiRoute } = await import("../server/api-handler");

    // MLBB has 2 regions (global, br) -> must NOT return packages yet
    const mlbbRes = await handleApiRoute(new Request("http://localhost/api/store/regions?gameId=mlbb"));
    const mlbb = await mlbbRes!.json();
    expect(mlbb.success).toBe(true);
    expect(mlbb.regions.map((r: any) => r.region)).toEqual(["global", "br"]);
    expect(mlbb.packages).toBeUndefined();

    // PUBG has 1 region (global) -> returns inline slim packages in 1 trip
    const pubgRes = await handleApiRoute(new Request("http://localhost/api/store/regions?gameId=pubg"));
    const pubg = await pubgRes!.json();
    expect(pubg.success).toBe(true);
    expect(pubg.regions).toEqual([{ region: "global", count: 1 }]);
    expect(pubg.packages?.length).toBe(1);
    expect(pubg.packages[0].raw?.huge_unused_blob).toBeUndefined();
  });

  it("GET /api/store/packages returns ONLY the requested game+region slim packages", async () => {
    const { handleApiRoute } = await import("../server/api-handler");
    const res = await handleApiRoute(new Request("http://localhost/api/store/packages?gameId=mlbb&region=br"));
    const json = await res!.json();
    expect(json.success).toBe(true);
    expect(json.packages.length).toBe(1);
    expect(json.packages[0].offerId).toBe("mobile_legends_brazil:86_diamonds");
    expect(json.packages[0].raw?.huge_unused_blob).toBeUndefined();
  });

  it("GET /api/store/search returns slim matching packages", async () => {
    const { handleApiRoute } = await import("../server/api-handler");
    const res = await handleApiRoute(new Request("http://localhost/api/store/search?q=60%20uc"));
    const json = await res!.json();
    expect(json.success).toBe(true);
    expect(json.packages.length).toBe(1);
    expect(json.packages[0].gameId).toBe("pubg");
  });
});
