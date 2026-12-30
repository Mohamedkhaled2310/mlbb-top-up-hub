import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import {
  FazerCardsService,
  hasCyrillic,
  isTemporaryUpstreamError,
  translateUpstreamErrorToArabic,
} from "../server/fazercards.service";

describe("Upstream Russian/Cyrillic error handling", () => {
  const originalKey = process.env["FAZER_API_KEY"];

  beforeEach(() => {
    process.env["FAZER_API_KEY"] = "test-key";
  });

  afterEach(() => {
    process.env["FAZER_API_KEY"] = originalKey;
    vi.restoreAllMocks();
  });

  it("detects Cyrillic strings accurately", () => {
    expect(hasCyrillic("Ошибка проверки игрока")).toBe(true);
    expect(hasCyrillic("Player not found")).toBe(false);
    expect(hasCyrillic("معرف اللاعب غير صحيح")).toBe(false);
  });

  it("classifies Russian temporary errors as retryable/temporary", () => {
    expect(isTemporaryUpstreamError("Ошибка сервера, попробуйте позже")).toBe(true);
    expect(isTemporaryUpstreamError("Слишком много запросов")).toBe(true);
    expect(isTemporaryUpstreamError("Could not validate player")).toBe(true);
  });

  it("translates Russian validation errors into clean Arabic without Cyrillic", () => {
    const invalidMsg = translateUpstreamErrorToArabic("Игрок не найден", "fallback");
    expect(hasCyrillic(invalidMsg)).toBe(false);
    expect(invalidMsg).toContain("غير صحيح");

    const unknownMsg = translateUpstreamErrorToArabic("Неизвестный сбой", "تعذر التحقق من الحساب");
    expect(hasCyrillic(unknownMsg)).toBe(false);
    expect(unknownMsg).toBe("تعذر التحقق من الحساب");
  });

  it("retries once when validate-id returns a Russian error on first attempt and succeeds on second", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: false, message: "Ошибка, попробуйте позже" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true, valid: true, player_name: "MetoHero", region: "global" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const res = await FazerCardsService.validatePlayer("123456789", "2024", "mlbb");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.valid).toBe(true);
    expect(res.username).toBe("MetoHero");
  });

  it("falls back cleanly with no Russian text if both validate-id attempts return temporary Russian error", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(JSON.stringify({ valid: false, message: "Временная ошибка, попробуйте позже" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const res = await FazerCardsService.validatePlayer("987654321", "4321", "mlbb");
    expect(res.valid).toBe(true);
    expect(hasCyrillic(res.error || "")).toBe(false);
    expect(hasCyrillic(res.username || "")).toBe(false);
  });
});
