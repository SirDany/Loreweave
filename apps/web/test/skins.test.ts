import { describe, expect, it } from "vitest";
import {
  BUILTIN_PATTERNS,
  BUILTIN_SKINS,
  DEFAULT_SKIN_ID,
  GRAPHITE_NOTES,
  buildPatternDataUrl,
  getSkinCssVars,
} from "../src/theme/skins.js";

const HSL_TRIPLET_RE = /^\d+(?:\.\d+)?\s+\d+(?:\.\d+)?%\s+\d+(?:\.\d+)?%$/;

describe("skins & patterns", () => {
  it("uses graphite-notes as the default skin", () => {
    expect(DEFAULT_SKIN_ID).toBe("graphite-notes");
    expect(BUILTIN_SKINS[0]?.id).toBe("graphite-notes");
    expect(GRAPHITE_NOTES.tokens.scheme).toBe("dark");
    expect(GRAPHITE_NOTES.category).toBe("minimal");
    expect(GRAPHITE_NOTES.tokens.panelPatternOpacity).toBe("0");
    expect(GRAPHITE_NOTES.patternId).toBe("dot-grid");
  });

  it("preserves all original skins for backwards compatibility", () => {
    const ids = new Set(BUILTIN_SKINS.map((s) => s.id));
    for (const legacyId of [
      "avl-ethereal",
      "cyber-dark",
      "precision-light",
      "ember",
      "titanium",
    ]) {
      expect(ids.has(legacyId)).toBe(true);
    }
  });

  it("includes all new genre themes under category 'genre'", () => {
    const byId = new Map(BUILTIN_SKINS.map((s) => [s.id, s]));
    for (const genreId of [
      "fantasy-grimoire",
      "gothic-horror",
      "aged-parchment",
      "mystery-rain",
      "eldritch-abyss",
    ]) {
      const skin = byId.get(genreId);
      expect(skin).toBeDefined();
      expect(skin?.category).toBe("genre");
    }
  });

  it("validates uniqueness, metadata, patterns, and HSL tokens for every builtin skin", () => {
    const seenIds = new Set<string>();
    const patternIds = new Set(BUILTIN_PATTERNS.map((p) => p.id));

    for (const skin of BUILTIN_SKINS) {
      expect(seenIds.has(skin.id)).toBe(false);
      seenIds.add(skin.id);

      expect(skin.name.trim().length).toBeGreaterThan(0);
      expect(skin.archetype.trim().length).toBeGreaterThan(0);
      expect(skin.description.trim().length).toBeGreaterThan(0);
      expect(patternIds.has(skin.patternId)).toBe(true);
      expect(["dark", "light"]).toContain(skin.tokens.scheme);

      for (const token of [
        skin.tokens.background,
        skin.tokens.foreground,
        skin.tokens.card,
        skin.tokens.cardForeground,
        skin.tokens.popover,
        skin.tokens.popoverForeground,
        skin.tokens.primary,
        skin.tokens.primaryForeground,
        skin.tokens.secondary,
        skin.tokens.secondaryForeground,
        skin.tokens.muted,
        skin.tokens.mutedForeground,
        skin.tokens.accent,
        skin.tokens.accentForeground,
        skin.tokens.destructive,
        skin.tokens.destructiveForeground,
        skin.tokens.border,
        skin.tokens.input,
        skin.tokens.ring,
      ]) {
        expect(token).toMatch(HSL_TRIPLET_RE);
      }
    }
  });

  it("exposes expected CSS variables from getSkinCssVars(GRAPHITE_NOTES)", () => {
    const vars = getSkinCssVars(GRAPHITE_NOTES);
    expect(vars["--panel-pattern-opacity"]).toBe("0");
    expect(vars["--background"]).toBe(GRAPHITE_NOTES.tokens.background);
    expect(vars["--foreground"]).toBe(GRAPHITE_NOTES.tokens.foreground);
    expect(vars["--primary"]).toBe(GRAPHITE_NOTES.tokens.primary);
    expect(vars["--skin-pattern-image"]).toContain("data:image/svg+xml,");
    expect(vars["--skin-pattern-size"]).toBe("28px 28px");
  });

  it("substitutes currentColor with a valid hsl(...) string in buildPatternDataUrl", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><circle fill="currentColor"/></svg>';
    const dataUrl = buildPatternDataUrl(svg, "215 65% 62%");
    expect(dataUrl).toMatch(/^url\("data:image\/svg\+xml,/);
    const decoded = decodeURIComponent(dataUrl);
    expect(decoded).not.toContain("currentColor");
    expect(decoded).toContain("hsl(215, 65%, 62%)");
  });
});
