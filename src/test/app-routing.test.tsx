import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

  it("matches a page for / instead of falling back to not found", () => {
    const matches = router.matchRoutes("/");
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    expect(matches.at(-1)?.routeId).toBe("/");
  });

  it("matches a page for /merchant (Merchant portal)", () => {
    const matches = router.matchRoutes("/merchant");
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    expect(matches.at(-1)?.routeId).toBe("/merchant");
  });

  it("matches a page for /admin (Admin dashboard)", () => {
    const matches = router.matchRoutes("/admin");
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    expect(matches.at(-1)?.routeId).toBe("/admin");
  });

  it("matches a dedicated game packages page for /games/$gameId", () => {
    for (const gameId of ["mlbb", "pubg", "freefire", "hok"]) {
      const matches = router.matchRoutes(`/games/${gameId}`);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
      expect(matches.at(-1)?.routeId).toBe("/games/$gameId");
      expect((matches.at(-1)?.params as Record<string, string>)?.["gameId"]).toBe(gameId);
    }
  });

  it("matches dedicated service pages for /services/$serviceId", () => {
    for (const serviceId of ["telegram", "gift-cards", "game-keys", "steam-topup", "steam-gifts", "manual"]) {
      const matches = router.matchRoutes(`/services/${serviceId}`);
      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
      expect(matches.at(-1)?.routeId).toBe("/services/$serviceId");
      expect((matches.at(-1)?.params as Record<string, string>)?.["serviceId"]).toBe(serviceId);
    }
  });
});
