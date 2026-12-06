/**
 * Async iteration over a ReadableStream (`for await (const x of stream)`).
 *
 * Chromium and Firefox support it; WebKit (Safari, and the WKWebView inside the
 * macOS and iOS apps) does not. PDF.js reads page text that way
 * (`getTextContent`), so without this the statement import fails on Mac and Safari
 * with "TypeError: undefined is not a function (near '...of e...')".
 *
 * Import this for its side effect, before PDF.js runs.
 */
if (typeof ReadableStream !== "undefined" && !(Symbol.asyncIterator in ReadableStream.prototype)) {
  const iterate = async function* <T>(this: ReadableStream<T>): AsyncGenerator<T> {
    const reader = this.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) return;
        yield value;
      }
    } finally {
      reader.releaseLock();
    }
  };
  Object.defineProperty(ReadableStream.prototype, Symbol.asyncIterator, {
    value: iterate,
    configurable: true,
    writable: true,
  });
}

export {};
