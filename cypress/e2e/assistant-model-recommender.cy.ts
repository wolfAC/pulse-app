// Pure-function tests for the device-based model suggestion (no page is visited).
import { LLM_MODELS } from "../../src/features/ai/constants";
import type { BenchmarkResult, DeviceSignals } from "../../src/features/ai/types";
import { collectDeviceSignals } from "../../src/features/ai/utils/device-capabilities";
import {
  formatSeconds,
  memoryBudgetMB,
  pickRecommended,
  recommendModels,
} from "../../src/features/ai/utils/model-recommender";

const gpu = { available: true, shaderF16: true, maxBufferBytes: null, maxStorageBindingBytes: null, vendor: null, architecture: null };
const base: DeviceSignals = {
  isMobile: false,
  deviceMemoryGB: 8,
  cpuCores: 8,
  gpu,
  storageFreeMB: 50_000,
  effectiveType: "4g",
  saveData: false,
  batteryLevel: null,
  charging: null,
};

// Fixture devices.
const flagshipPhone: DeviceSignals = { ...base, isMobile: true, deviceMemoryGB: 8, cpuCores: 8 }; // POCO X8 Pro Max class
const midRangePhone: DeviceSignals = { ...base, isMobile: true, deviceMemoryGB: 4, cpuCores: 8 };
const tinyPhone: DeviceSignals = { ...base, isMobile: true, deviceMemoryGB: 2, cpuCores: 4 };
const appleSiliconMac: DeviceSignals = { ...base, cpuCores: 10 };
const linuxNoWebGpu: DeviceSignals = { ...base, gpu: { ...gpu, available: false, shaderF16: false } };

const bench = (generation: number, prompt: number, paramsB = 0.5): BenchmarkResult => ({
  modelId: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
  paramsB,
  promptTokensPerSec: prompt,
  generationTokensPerSec: generation,
  loadMs: 3000,
  measuredAt: 1,
  engine: "webllm",
});

const byParams = (recs: ReturnType<typeof recommendModels>, paramsB: number) =>
  recs.find((r) => r.model.paramsB === paramsB)!;

describe("model recommender: before a speed check", () => {
  it("suggests 1.5B on a flagship phone and leaves 3B untested", () => {
    const recs = recommendModels(flagshipPhone, null, LLM_MODELS);
    expect(byParams(recs, 1.5).label).to.equal("recommended");
    expect(byParams(recs, 3).label).to.equal("untested");
    expect(byParams(recs, 1.5).estimate).to.equal(null);
    expect(pickRecommended(recs)?.model.paramsB).to.equal(1.5);
  });

  it("suggests only 0.5B on a 4 GB phone, and hides models that do not fit", () => {
    const recs = recommendModels(midRangePhone, null, LLM_MODELS);
    expect(byParams(recs, 0.5).label).to.equal("recommended");
    expect(byParams(recs, 1.5).label).to.equal("unavailable");
    expect(byParams(recs, 1.5).reasons.join(" ")).to.contain("memory");
    expect(byParams(recs, 3).label).to.equal("unavailable");
  });

  it("offers nothing on a 2 GB phone", () => {
    const recs = recommendModels(tinyPhone, null, LLM_MODELS);
    expect(recs.every((r) => r.label === "unavailable")).to.equal(true);
    expect(pickRecommended(recs)).to.equal(null);
  });

  it("marks everything unavailable without WebGPU", () => {
    const recs = recommendModels(linuxNoWebGpu, null, LLM_MODELS);
    expect(recs.every((r) => r.label === "unavailable")).to.equal(true);
    expect(recs[0].reasons[0]).to.contain("WebGPU");
  });

  it("falls back to the f32 build when the GPU lacks shader-f16", () => {
    const noF16: DeviceSignals = { ...base, gpu: { ...gpu, shaderF16: false } };
    const recs = recommendModels(noF16, null, LLM_MODELS);
    expect(byParams(recs, 1.5).modelId).to.equal("Qwen2.5-1.5B-Instruct-q4f32_1-MLC");
    expect(recommendModels(base, null, LLM_MODELS)[1].modelId).to.equal("Qwen2.5-1.5B-Instruct-q4f16_1-MLC");
  });

  it("blocks models that do not fit in free storage", () => {
    const recs = recommendModels({ ...base, storageFreeMB: 600 }, null, LLM_MODELS);
    expect(byParams(recs, 0.5).label).to.not.equal("unavailable");
    expect(byParams(recs, 1.5).label).to.equal("unavailable");
    expect(byParams(recs, 1.5).reasons.join(" ")).to.contain("storage");
  });

  it("rules out a model that failed before, and anything larger", () => {
    const recs = recommendModels(base, null, LLM_MODELS, { failedModelIds: ["Qwen2.5-1.5B-Instruct-q4f16_1-MLC"] });
    expect(byParams(recs, 0.5).label).to.not.equal("unavailable");
    expect(byParams(recs, 1.5).label).to.equal("unavailable");
    expect(byParams(recs, 3).label).to.equal("unavailable");
    expect(byParams(recs, 3).reasons[0]).to.contain("failed");
  });

  it("assumes a modest memory budget when the browser does not say", () => {
    expect(memoryBudgetMB({ ...base, isMobile: true, deviceMemoryGB: null })).to.equal(2048);
    expect(memoryBudgetMB({ ...base, deviceMemoryGB: null })).to.equal(4096);
    expect(memoryBudgetMB({ ...base, deviceMemoryGB: 4 })).to.be.closeTo(1843.2, 0.1);
  });
});

describe("model recommender: with a speed check", () => {
  it("labels models by projected speed on a fast phone and times them", () => {
    // 0.5B measured at 45 tokens/s generating, 300 tokens/s reading the prompt.
    const recs = recommendModels(flagshipPhone, bench(45, 300), LLM_MODELS);
    expect(byParams(recs, 0.5).label).to.equal("recommended"); // 45 tok/s
    expect(byParams(recs, 1.5).label).to.equal("recommended"); // 15 tok/s
    expect(byParams(recs, 3).label).to.equal("works_slow"); // 7.5 tok/s
    expect(pickRecommended(recs)?.model.paramsB).to.equal(1.5);

    // 1.5B: 700/100 = 7 s to first words; 7 + 120/15 = 15 s in total (projected: -30% / +50%).
    const est = byParams(recs, 1.5).estimate!;
    expect(est.measured).to.equal(false);
    expect(est.firstWordSec[0]).to.be.closeTo(4.9, 0.05);
    expect(est.firstWordSec[1]).to.be.closeTo(10.5, 0.05);
    expect(est.totalSec[0]).to.be.closeTo(10.5, 0.05);
    expect(est.totalSec[1]).to.be.closeTo(22.5, 0.05);

    // The benchmarked model itself is measured, with a tighter range.
    const measured = byParams(recs, 0.5).estimate!;
    expect(measured.measured).to.equal(true);
    expect(measured.totalSec[0]).to.be.closeTo(4.25, 0.05);
    expect(measured.totalSec[1]).to.be.closeTo(6, 0.05);
  });

  it("prefers the largest comfortable model on a fast laptop", () => {
    const recs = recommendModels(appleSiliconMac, bench(120, 900), LLM_MODELS);
    expect(byParams(recs, 3).label).to.equal("recommended"); // 20 tok/s
    expect(pickRecommended(recs)?.model.paramsB).to.equal(3);
  });

  it("marks larger models not recommended on a slow phone and falls back to the one that works", () => {
    const recs = recommendModels(flagshipPhone, bench(8, 40), LLM_MODELS);
    expect(byParams(recs, 0.5).label).to.equal("works_slow"); // 8 tok/s
    expect(byParams(recs, 1.5).label).to.equal("not_recommended"); // 2.7 tok/s
    expect(byParams(recs, 3).label).to.equal("not_recommended"); // 1.3 tok/s
    expect(pickRecommended(recs)?.model.paramsB).to.equal(0.5);
  });

  it("ignores a broken benchmark", () => {
    const recs = recommendModels(flagshipPhone, bench(0, 0), LLM_MODELS);
    expect(byParams(recs, 1.5).label).to.equal("recommended");
    expect(byParams(recs, 1.5).estimate).to.equal(null);
  });

  it("warns about Wi-Fi on mobile and low battery", () => {
    const recs = recommendModels({ ...flagshipPhone, batteryLevel: 0.1, charging: false }, null, LLM_MODELS);
    const reasons = byParams(recs, 1.5).reasons.join(" ");
    expect(reasons).to.contain("Wi-Fi").and.to.contain("Battery");
  });
});

describe("model recommender: helpers", () => {
  it("formats ranges for people", () => {
    expect(formatSeconds([4.9, 10.5])).to.equal("about 5-11 s");
    expect(formatSeconds([0.2, 0.4])).to.equal("about 1 s");
  });

  it("collects device signals from this browser", () => {
    cy.wrap(null).then(async () => {
      const signals = await collectDeviceSignals();
      expect(signals.isMobile).to.equal(false);
      expect(signals.gpu.available).to.be.a("boolean");
      expect(signals.saveData).to.be.a("boolean");
      expect(signals.cpuCores === null || signals.cpuCores > 0).to.equal(true);
      const assumed = await collectDeviceSignals({ assumeGpu: true });
      expect(assumed.gpu.available).to.equal(true);
    });
  });
});
