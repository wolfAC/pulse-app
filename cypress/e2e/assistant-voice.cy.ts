// Voice: the audio helpers, and talking to the assistant (fake microphone, speech engine and voice).
import { pickLocalVoice } from "../../src/features/ai/voice/pick-voice";
import { toBase64 } from "../../src/features/ai/voice/stt-engine";
import { concatChunks, floatToPcm16, resampleTo16k, rms, SilenceGate, speakable } from "../../src/features/ai/voice/audio";
import { splitSentences } from "../../src/features/ai/voice/speech-text";
import { typedDb } from "../../src/db/dexie";
import { assistantReplies, clearAnalytics, seedFinanceAnalytics, visitAssistant, visitModelSettings, waitForAnalytics } from "../support/assistant";
import { clearIDB, createAndLoginUser } from "../support/constants";
import { voiceLog } from "../support/voice";

describe("Voice: audio helpers", () => {
  it("encodes bytes as base64, also for a long clip", () => {
    expect(toBase64(new Uint8Array([104, 101, 108, 108, 111]))).to.equal("aGVsbG8=");
    expect(toBase64(new Uint8Array(0))).to.equal("");
    const long = new Uint8Array(200_000).map((_, i) => i % 251);
    expect(atob(toBase64(long)).length).to.equal(200_000);
  });

  it("resamples to 16 kHz and converts to 16-bit samples", () => {
    const tone = Float32Array.from({ length: 48000 }, (_, i) => Math.sin((i / 48000) * 2 * Math.PI * 440));
    const down = resampleTo16k(tone, 48000);
    expect(down.length).to.equal(16000);
    expect(resampleTo16k(tone, 16000)).to.equal(tone);
    const pcm = floatToPcm16(Float32Array.from([0, 1, -1, 2, -2, 0.5]));
    expect(Array.from(pcm)).to.deep.equal([0, 32767, -32768, 32767, -32768, 16384]);
    expect(concatChunks([Float32Array.from([1, 2]), Float32Array.from([3])])).to.deep.equal(Float32Array.from([1, 2, 3]));
    expect(rms(new Float32Array(10))).to.equal(0);
    expect(rms(Float32Array.from([0.5, -0.5]))).to.be.closeTo(0.5, 1e-6);
  });

  it("stops after speech and a pause, or when nothing is said", () => {
    const gate = new SilenceGate({ silenceSeconds: 1, patienceSeconds: 3, maxSeconds: 10 });
    expect(gate.push(0, 1)).to.equal("waiting");
    expect(gate.push(0.1, 0.5)).to.equal("speaking");
    expect(gate.push(0, 0.5)).to.equal("speaking");
    expect(gate.push(0, 0.6)).to.equal("stop");
    const quiet = new SilenceGate({ patienceSeconds: 2 });
    expect(quiet.push(0, 1)).to.equal("waiting");
    expect(quiet.push(0, 1.5)).to.equal("nothing_heard");
    const long = new SilenceGate({ maxSeconds: 2 });
    expect(long.push(0.2, 1)).to.equal("speaking");
    expect(long.push(0.2, 1.5)).to.equal("stop");
  });

  it("makes replies fit to be spoken", () => {
    expect(speakable("**Saved** your [goal](https://x.test) `now`")).to.equal("Saved your goal now");
    expect(speakable("See https://example.com for more")).to.equal("See for more");
    const long = `${"A sentence that goes on. ".repeat(30)}`;
    const cut = speakable(long, 100);
    expect(cut.length).to.be.lessThan(101);
    expect(cut.endsWith(".")).to.equal(true);
  });

  it("writes money, percents, dates, units and lists as spoken words", () => {
    expect(speakable("You spent ₹1,200.50 on food, 10% less than last week.")).to.equal(
      "You spent one thousand two hundred rupees and fifty paise on food, ten percent less than last week.",
    );
    expect(speakable("Due 5 Jan 2027 (monthly)")).to.equal("Due January fifth, twenty twenty seven, monthly");
    expect(speakable("- Ran 5 km in 28 min\n- Slept 7.5 hrs")).to.equal("Ran five kilometers in twenty eight minutes. Slept seven point five hours.");
    expect(splitSentences("One. Two! Three?")).to.deep.equal(["One.", "Two!", "Three?"]);
  });

  it("prefers the better-sounding local voice", () => {
    const voice = (name: string, localService = true, isDefault = false) => ({ name, lang: "en-US", localService, default: isDefault }) as SpeechSynthesisVoice;
    expect(pickLocalVoice([voice("Plain", true, true), voice("Ava (Premium)")])?.name).to.equal("Ava (Premium)");
    expect(pickLocalVoice([voice("Plain", true, true), voice("Other")])?.name).to.equal("Plain");
  });

  it("only uses voices that run on the device", () => {
    const voice = (name: string, lang: string, localService: boolean, isDefault = false) => ({ name, lang, localService, default: isDefault }) as SpeechSynthesisVoice;
    expect(pickLocalVoice([voice("Cloud", "en-US", false, true), voice("Local", "en-GB", true)])?.name).to.equal("Local");
    expect(pickLocalVoice([voice("Cloud", "en-US", false, true)])).to.equal(null);
    expect(pickLocalVoice([voice("Hindi", "hi-IN", true)])).to.equal(null);
  });
});

describe("Voice: talking to the assistant", () => {
  const testUser = { email: "voice@example.com", name: "Voice User", pin: "123456" };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  const open = (options: Parameters<typeof visitAssistant>[1]) => {
    clearAnalytics(testUser.email);
    visitAssistant("", { model: null, ...options });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.wait(3000); // the app works the numbers out again after a pause
  };
  const log = () => cy.window().then((win) => voiceLog(win));
  const talk = () => {
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "idle").click();
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "listening");
    cy.wait(600); // a moment of "speech"
    cy.get('[data-cy="assistant-mic"]').click();
  };

  it("has a mic in a plain browser, which offers its own on-device voice model", () => {
    // No fake engine: the browser's own (Whisper in a worker) is the one that answers.
    open({ voice: { realEngine: true } });
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "idle").click();
    cy.get('[data-cy="voice-setup"]').should("contain.text", "Whisper tiny").and("contain.text", "never recorded or uploaded");
  });

  it("has no mic where there is no speech engine", () => {
    open({ voice: { noEngine: true } });
    cy.get('[data-cy="assistant-input"]').should("exist");
    cy.get('[data-cy="assistant-mic"]').should("not.exist");
  });

  it("offers the model download first, then listens, sends what was heard and reads the plan back", () => {
    open({ voice: { transcripts: ["create a goal to learn guitar by next month, high priority"] } });
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "idle").click();
    cy.get('[data-cy="voice-setup"]').should("contain.text", "never recorded or uploaded");
    log().should((l) => expect(l.micRequests).to.equal(0));
    cy.get('[data-cy="voice-download"]').click();
    cy.get('[data-cy="voice-setup"]').should("not.exist");
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "idle");
    cy.get('[data-cy="voice-progress"]').should("not.exist");
    log().should((l) => expect(l.loaded).to.deep.equal(["whisper-tiny-en-q8"]));

    talk();
    cy.get('[data-cy="plan-card"]', { timeout: 10000 }).should("exist");
    cy.get('[data-cy="plan-field-title"]').should("have.value", "Learn guitar");
    cy.get('[data-cy="plan-field-priority-high"]').should("have.attr", "aria-pressed", "true");
    log().should((l) => {
      expect(l.samples).to.have.length(1);
      expect(l.samples[0]).to.be.greaterThan(8000); // about half a second of 16 kHz audio or more
      expect(l.spoken.join(" ")).to.contain("Say yes to save it");
    });
    cy.wrap(null).then(() => typedDb.goals.toArray()).should("have.length", 0);
  });

  it("only speaks after the person spoke, and can be muted", () => {
    open({ voiceModelReady: true, voice: { transcripts: ["how much did I spend this month?"] } });
    cy.get('[data-cy="assistant-input"]').type("how much did I spend this month?{enter}");
    assistantReplies().last().should("have.attr", "data-cy-source", "shortcut");
    log().should((l) => expect(l.spoken).to.have.length(0));

    talk();
    assistantReplies().should("have.length", 2);
    // A reply is read sentence by sentence, so count what was said, not utterances.
    let said = 0;
    log().should((l) => {
      said = l.spoken.length;
      expect(said).to.be.greaterThan(0);
    });

    cy.get('[data-cy="assistant-speak-toggle"]').click().should("have.attr", "aria-pressed", "false");
    talk();
    assistantReplies().should("have.length", 3);
    log().should((l) => expect(l.spoken).to.have.length(said));
  });

  it("does not use a voice that would send words away", () => {
    open({ voiceModelReady: true, voice: { transcripts: ["how much did I spend this month?"], voices: [{ name: "Cloud", lang: "en-US", localService: false, default: true }] } });
    talk();
    assistantReplies().should("have.length", 1);
    log().should((l) => expect(l.spoken).to.have.length(0));
  });

  it("says so when the microphone is blocked", () => {
    open({ voiceModelReady: true, voice: { micDenied: true } });
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "idle").click();
    cy.get('[data-cy="voice-status"]').should("contain.text", "Microphone access was blocked");
    cy.get('[data-cy="assistant-input"]').should("exist");
  });

  it("says so when no words were made out, and sends nothing", () => {
    open({ voiceModelReady: true, voice: { transcripts: [""] } });
    talk();
    cy.get('[data-cy="voice-status"]').should("contain.text", "couldn't make out any words");
    assistantReplies().should("have.length", 0);
  });

  it("reports a failed model download and keeps typing available", () => {
    open({ voice: { loadError: "The downloaded model failed its integrity check." } });
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "idle").click();
    cy.get('[data-cy="voice-download"]').click();
    cy.get('[data-cy="voice-status"]').should("contain.text", "integrity check");
    cy.get('[data-cy="assistant-input"]').type("hello{enter}");
    cy.get('[data-cy="chat-message"]').should("exist");
  });
});

describe("Voice: choosing a model in Settings", () => {
  const log = () => cy.window().then((win) => voiceLog(win));
  const testUser = { email: "voice-settings@example.com", name: "Voice Settings", pin: "123456" };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  const tiny = '[data-cy="voice-model-whisper-tiny-en-q8"]';
  const distil = '[data-cy="voice-model-whisper-distil-medium-en"]';
  const state = (sel: string, expected: string) => cy.get(sel).should("have.attr", "data-cy-state", expected);

  it("is not shown where there is no speech engine", () => {
    visitModelSettings({ voice: { noEngine: true } });
    cy.get("#assistant-model", { timeout: 15000 }).should("exist"); // the page has loaded
    cy.get('[data-cy="voice-models"]').should("not.exist");
  });

  /** The listening models are behind their row. */
  const openListening = () => cy.get('[data-cy="voice-model-row"]', { timeout: 15000 }).click();
  const radio = (id: string) => `[data-cy="voice-model-option"][data-cy-model="${id}"]`;
  /** Chooses a model that is not on the device, agrees to the download and waits for it. */
  const chooseAndDownload = (id: string) => {
    cy.get(radio(id), { timeout: 15000 }).click();
    cy.get('[data-cy="voice-download-confirm"]').should("exist");
    cy.get('[data-cy="voice-download-confirm-button"]').click();
  };

  it("offers three sizes, asks before downloading, switches between models, and deletes them", () => {
    visitModelSettings({ voice: {} });
    openListening();
    cy.get('[data-cy="voice-models"]', { timeout: 15000 }).should("contain.text", "never recorded, stored or uploaded");
    cy.get('[data-cy="voice-model-tier"]').then(($tiers) => expect([...$tiers].map((t) => t.textContent)).to.deep.equal(["small", "medium", "big"]));
    state(tiny, "not-downloaded");
    state(distil, "not-downloaded");
    cy.get('[data-cy="voice-delete-models"]').should("not.exist");

    // Choosing a model that is not on the device asks first, like the assistant model.
    cy.get(radio("whisper-distil-medium-en")).click();
    cy.get('[data-cy="voice-download-confirm"]').should("contain.text", "Download Whisper distil-medium").and("contain.text", "430 MB");
    cy.get('[data-cy="voice-download-cancel"]').click();
    state(distil, "not-downloaded");

    chooseAndDownload("whisper-distil-medium-en");
    cy.get('[data-cy="voice-progress"]').should("exist");
    state(distil, "in-use");
    cy.contains("Voice model ready").should("exist");
    log().should((l) => {
      expect(l.loaded).to.deep.equal(["whisper-distil-medium-en"]);
      expect(l.unloads).to.equal(1); // Settings checks the download, then frees the memory
    });

    chooseAndDownload("whisper-tiny-en-q8");
    state(tiny, "in-use");
    state(distil, "downloaded");
    // A model that is already on the device is used at once, with no question.
    cy.get(radio("whisper-distil-medium-en")).click();
    cy.get('[data-cy="voice-download-confirm"]').should("not.exist");
    state(distil, "in-use");
    state(tiny, "downloaded");

    cy.get('[data-cy="voice-delete-models"]').click();
    cy.get('[data-cy="voice-delete-confirm-button"]').click();
    state(tiny, "not-downloaded");
    state(distil, "not-downloaded");
    cy.get('[data-cy="voice-delete-models"]').should("not.exist");
  });

  it("checks the device and labels each downloaded model", () => {
    visitModelSettings({ voice: {} });
    openListening();
    cy.get('[data-cy="voice-models"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="voice-model-fit"]').each(($fit) => expect($fit.attr("data-cy-fit")).to.equal("untested"));
    // With nothing downloaded yet the check gets the smallest model first, then times it.
    cy.get('[data-cy="voice-check-device"]').click();
    cy.contains("Device checked", { timeout: 15000 }).should("exist");
    state(tiny, "in-use");
    cy.get(`${tiny} [data-cy="voice-model-fit"]`).should("have.attr", "data-cy-fit", "recommended");
    cy.get(`${distil} [data-cy="voice-model-fit"]`).should("have.attr", "data-cy-fit", "untested");
  });

  it("reports a failed download and keeps the choice as it was", () => {
    visitModelSettings({ voice: { loadError: "The downloaded model failed its integrity check." } });
    openListening();
    chooseAndDownload("whisper-distil-medium-en");
    cy.get('[data-cy="voice-error"]').should("contain.text", "integrity check");
    cy.contains("Couldn't get the voice model").should("exist");
    state(distil, "not-downloaded");
  });

  it("the mic uses the model that was chosen", () => {
    visitModelSettings({ voice: {} });
    openListening();
    chooseAndDownload("whisper-distil-medium-en");
    state(distil, "in-use");
    visitAssistant("", { voice: { transcripts: ["how much did I spend this month?"] } });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "idle").click();
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "listening");
    cy.get('[data-cy="voice-setup"]').should("not.exist");
    log().should((l) => expect(l.loaded).to.deep.equal(["whisper-distil-medium-en"]));
  });

  it("offers the chosen model's download from the mic when it is not on the device yet", () => {
    visitAssistant("", { voice: {} });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "idle").click();
    cy.get('[data-cy="voice-setup"]').should("contain.text", "Whisper tiny").and("contain.text", "Settings");
  });
});

// Needs the network: the browser downloads the voice model (about 40 MB) from Hugging Face and its small
// WebAssembly runtime from a CDN, then reads a spoken clip with the real Whisper in a worker.
describe("Voice: the browser's own speech model (real, needs the network)", () => {
  const testUser = { email: "voice-web@example.com", name: "Voice Web", pin: "123456" };

  beforeEach(() => {
    cy.clearLocalStorage();
    cy.visit("/login");
    clearIDB();
    cy.reload();
    createAndLoginUser(testUser);
  });

  it("downloads the model, hears a spoken request and builds the goal plan from it", () => {
    cy.readFile("cypress/fixtures/speech-create-goal.wav", "base64").then((clip) => {
      clearAnalytics(testUser.email);
      visitAssistant("", { model: null, voice: { realEngine: true, micClipBase64: clip } });
    });
    cy.get('[data-cy="assistant-page"]', { timeout: 15000 }).should("exist");
    waitForAnalytics(testUser.email);
    seedFinanceAnalytics(testUser.email);
    cy.wait(3000); // the app works the numbers out again after a pause

    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "idle").click();
    cy.get('[data-cy="voice-download"]').click();
    cy.get('[data-cy="assistant-mic"]', { timeout: 240000 }).should("have.attr", "data-cy-status", "idle");

    cy.get('[data-cy="assistant-mic"]').click();
    cy.get('[data-cy="assistant-mic"]').should("have.attr", "data-cy-status", "listening");
    cy.get('[data-cy="plan-card"]', { timeout: 90000 }).should("exist");
    cy.get('[data-cy="chat-message"][data-cy-role="user"]').first().invoke("text").should("match", /goal to learn guitar/i);
    cy.get('[data-cy="plan-field-title"]').should("have.value", "Learn guitar");
    cy.get('[data-cy="plan-field-priority-high"]').should("have.attr", "aria-pressed", "true");
  });
});
