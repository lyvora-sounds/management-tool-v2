import { afterEach, describe, expect, it, vi } from "vitest";

const isFunctionalStorageAllowedMock = vi.hoisted(() => vi.fn(() => true));

vi.mock("@/lib/cookieConsent", () => ({
  isFunctionalStorageAllowed: isFunctionalStorageAllowedMock,
}));

import {
  VOICE_LANG_KEY,
  defaultVoiceLangForLocale,
  readVoiceLang,
  writeVoiceLang,
} from "@/lib/voiceLang";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
  };
}

describe("voiceLang helpers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    isFunctionalStorageAllowedMock.mockReset();
    isFunctionalStorageAllowedMock.mockReturnValue(true);
  });

  it("maps UI locales to the expected default voice language", () => {
    expect(defaultVoiceLangForLocale("es")).toBe("es-ES");
    expect(defaultVoiceLangForLocale("es-ES")).toBe("es-ES");
    expect(defaultVoiceLangForLocale("en")).toBe("en-US");
    expect(defaultVoiceLangForLocale("tl")).toBe("en-US");
  });

  it("prefers explicit default, then stored preference, then locale fallback", () => {
    const storage = createMemoryStorage({ [VOICE_LANG_KEY]: "es-ES" });
    vi.stubGlobal("localStorage", storage);

    expect(readVoiceLang("en", "en-US")).toBe("en-US");
    expect(readVoiceLang("en")).toBe("es-ES");

    storage.setItem(VOICE_LANG_KEY, "fr-FR");
    expect(readVoiceLang("en")).toBe("en-US");
    expect(readVoiceLang("es")).toBe("es-ES");
  });

  it("writes to localStorage only when functional storage is allowed", () => {
    const storage = createMemoryStorage();
    vi.stubGlobal("localStorage", storage);

    writeVoiceLang("en-US");
    expect(storage.getItem(VOICE_LANG_KEY)).toBe("en-US");

    isFunctionalStorageAllowedMock.mockReturnValue(false);
    writeVoiceLang("es-ES");
    expect(storage.getItem(VOICE_LANG_KEY)).toBe("en-US");
  });
});
