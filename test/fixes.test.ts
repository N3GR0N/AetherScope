import { describe, it, expect, beforeEach, vi } from "vitest";
import { getDisplayName } from "@/lib/auth/displayName";
import {
  getInitialSurveyState,
  clearPersistedSurveyState,
} from "@/context/SpaceContext";
import { DEFAULT_PRIMARY_SURVEY } from "@/lib/astronomy/surveys";

describe("getDisplayName", () => {
  it("returns saved displayName or username when present", () => {
    expect(
      getDisplayName({ id: "u1", email: "astro@example.com", displayName: "Carl Sagan" })
    ).toBe("Carl Sagan");
    expect(
      getDisplayName({ id: "u2", email: "astro@example.com", username: "cosmos_op" })
    ).toBe("cosmos_op");
  });

  it("derives local part from email when no saved username exists", () => {
    expect(getDisplayName({ id: "u3", email: "juan.perez@aetherscope.io" })).toBe(
      "juan.perez"
    );
  });

  it("falls back to neutral label when user or email is missing", () => {
    expect(getDisplayName(null)).toBe("Operador");
    expect(getDisplayName(undefined)).toBe("Operador");
    expect(getDisplayName({ id: "u4", email: "" })).toBe("Operador");
    expect(getDisplayName({ id: "u5", email: "@invalid.com" })).toBe("Operador");
  });
});

describe("SpaceContext initial survey state", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("always starts with DSS2 optical primary survey and zero overlay blend", () => {
    const initial = getInitialSurveyState();
    expect(initial.primarySurvey.id).toBe(DEFAULT_PRIMARY_SURVEY.id);
    expect(initial.primarySurvey.id).toBe("optical");
    expect(initial.secondarySurvey.id).toBe("optical");
    expect(initial.blendOpacity).toBe(0);
    expect(initial.isNasaComposite).toBe(false);
  });

  it("clears persisted survey keys from sessionStorage and localStorage", () => {
    const sessionRemove = vi.fn();
    const localRemove = vi.fn();
    vi.stubGlobal("window", {
      sessionStorage: { removeItem: sessionRemove },
      localStorage: { removeItem: localRemove },
    });

    clearPersistedSurveyState();

    expect(sessionRemove).toHaveBeenCalledWith("aetherscope_primary_survey");
    expect(sessionRemove).toHaveBeenCalledWith("aetherscope_secondary_survey");
    expect(sessionRemove).toHaveBeenCalledWith("aetherscope_blend_opacity");
    expect(sessionRemove).toHaveBeenCalledWith("aetherscope_active_survey");
    expect(localRemove).toHaveBeenCalledWith("aetherscope_primary_survey");
  });
});
