// Verifies the Serwist-generated service worker. The SW is only emitted by a
// production (`next build --webpack`) build and is registered only on
// non-localhost hosts, so these specs target a deployed preview URL. They skip
// gracefully against a dev server where no SW is expected.
describe("PWA / offline service worker", () => {
  it("serves a precaching service worker that caches the app shell", () => {
    cy.request({ url: "/sw.js", failOnStatusCode: false }).then((res) => {
      if (res.status !== 200) {
        // Dev server / unbuilt target — no SW generated.
        cy.log("No /sw.js served; skipping (expected on dev).");
        return;
      }
      // The generated SW embeds a precache manifest of the build assets.
      expect(res.body, "precaches Next build chunks").to.include("_next/static");
      expect(res.body, "is a Serwist worker").to.include("clientsClaim");
    });
  });

  it("registers and takes control of the page", function () {
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
      this.skip();
    }
    cy.visit("/login");
    cy.window({ timeout: 20_000 })
      .then((win) => win.navigator.serviceWorker.ready)
      .then((reg) => {
        expect(reg.active, "service worker is active").to.not.equal(null);
      });
  });
});
