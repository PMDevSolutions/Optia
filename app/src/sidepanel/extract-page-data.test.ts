import { extractPageData } from "./extract-page-data";
import { extractPageDataInline } from "@/lib/extract-page-data-inline";

const fromPanel = { title: "read by the panel" };
const fromWorker = { title: "read by the service worker" };

const executeScript = vi.fn();
const sendMessage = vi.mocked(chrome.runtime.sendMessage) as unknown as ReturnType<typeof vi.fn>;

function workerAnswers(response: unknown) {
  sendMessage.mockImplementation((_message: unknown, callback: (res: unknown) => void) => callback(response));
}

beforeEach(() => {
  executeScript.mockReset();
  sendMessage.mockReset();
  Object.assign(chrome, { scripting: { executeScript } });
});

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(chrome, "scripting");
});

describe("extractPageData", () => {
  it("reads the page with the panel's own extractor and never asks the worker (#106)", async () => {
    executeScript.mockResolvedValue([{ result: fromPanel }]);
    workerAnswers({ data: fromWorker });

    expect(await extractPageData(7)).toEqual(fromPanel);

    expect(executeScript).toHaveBeenCalledWith({ target: { tabId: 7 }, func: extractPageDataInline });
    expect(sendMessage).not.toHaveBeenCalled();
  });

  it("falls back to the worker when the panel cannot inject", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    executeScript.mockRejectedValue(new Error("No tab with id: 7"));
    workerAnswers({ data: fromWorker });

    expect(await extractPageData(7)).toEqual(fromWorker);
    expect(sendMessage.mock.calls[0][0]).toEqual({ type: "EXTRACT_PAGE_DATA", tabId: 7 });
  });

  it("falls back to the worker when the panel's injection hangs", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.useFakeTimers();
    executeScript.mockReturnValue(new Promise(() => undefined));
    workerAnswers({ data: fromWorker });

    const extraction = extractPageData(7);
    await vi.advanceTimersByTimeAsync(15_000);

    expect(await extraction).toEqual(fromWorker);
  });

  it("names both failures when neither can read the page", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    executeScript.mockRejectedValue(new Error("Cannot access a chrome:// URL"));
    workerAnswers({ error: "Cannot access contents of the page" });

    await expect(extractPageData(7)).rejects.toThrow(
      "Page extraction failed. Panel: Cannot access a chrome:// URL. Service worker: Cannot access contents of the page",
    );
  });
});
