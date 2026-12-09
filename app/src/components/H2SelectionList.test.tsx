import type { ComponentProps } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { H2SelectionList } from "./H2SelectionList";

const items = [
  { index: 0, text: "Introduction", suggestion: "" },
  { index: 1, text: "Features", suggestion: "Top Features" },
  { index: 2, text: "Prices", suggestion: "" },
];

function setup(props: Partial<ComponentProps<typeof H2SelectionList>> = {}) {
  const onRegenerateOne = vi.fn().mockResolvedValue("Better heading");
  const onToast = vi.fn();
  const user = userEvent.setup();
  const view = render(
    <H2SelectionList
      items={items}
      suggestedIndex={1}
      onRegenerateOne={onRegenerateOne}
      onToast={onToast}
      {...props}
    />,
  );
  return { user, onRegenerateOne, onToast, ...view };
}

describe("H2SelectionList", () => {
  it("offers one heading by default (#108)", () => {
    setup();
    expect(screen.getByText("Features")).toBeInTheDocument();
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.queryByText("Generate All")).not.toBeInTheDocument();
  });

  it("shows every heading on request, then goes back to one", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Show all 3 headings" }));
    expect(screen.getAllByRole("textbox")).toHaveLength(3);
    expect(screen.getByText("Introduction")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show one heading" }));
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
  });

  it("has nothing to expand when the page has one H2", () => {
    setup({ items: [items[0]], suggestedIndex: 0 });
    expect(screen.queryByRole("button", { name: /headings/ })).not.toBeInTheDocument();
  });

  it("falls back to the first heading for results saved before 1.2.2", () => {
    setup({ suggestedIndex: undefined });
    expect(screen.getByText("Introduction")).toBeInTheDocument();
  });

  it("regenerates the heading that was clicked", async () => {
    const { user, onRegenerateOne } = setup();
    await user.click(screen.getByRole("button", { name: "Show all 3 headings" }));
    await user.click(screen.getAllByTitle("Regenerate")[2]);
    expect(onRegenerateOne).toHaveBeenCalledWith(2, "Prices");
    expect(screen.getAllByRole("textbox")[2]).toHaveValue("Better heading");
  });

  it("keeps an edited suggestion when the list is expanded", async () => {
    const { user } = setup();
    await user.clear(screen.getByRole("textbox"));
    await user.type(screen.getByRole("textbox"), "Edited heading");
    await user.click(screen.getByRole("button", { name: "Show all 3 headings" }));
    expect(screen.getAllByRole("textbox")[1]).toHaveValue("Edited heading");
  });

  it("copies a suggestion, and only when there is one", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Show all 3 headings" }));
    const copyButtons = screen.getAllByTitle("Copy");
    expect(copyButtons[0]).toBeDisabled();
    await user.click(copyButtons[1]);
    expect(await navigator.clipboard.readText()).toBe("Top Features");
  });

  it("shows the suggestion when it arrives after the first render", () => {
    const { rerender, onRegenerateOne, onToast } = setup({ items: [items[0]], suggestedIndex: 0 });
    rerender(
      <H2SelectionList
        items={[{ ...items[0], suggestion: "Baltimore SEO Basics" }]}
        suggestedIndex={0}
        onRegenerateOne={onRegenerateOne}
        onToast={onToast}
      />,
    );
    expect(screen.getByRole("textbox")).toHaveValue("Baltimore SEO Basics");
  });

  it("disables AI and says why when there is no AI path", async () => {
    const { user, onRegenerateOne } = setup({ aiDisabled: true });
    const button = screen.getByTitle("Activate Optia Pro or add your own Anthropic key in options");
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onRegenerateOne).not.toHaveBeenCalled();
    expect(
      screen.getByText("Activate Optia Pro or add your own Anthropic key in options to use AI suggestions."),
    ).toBeInTheDocument();
  });
});

describe("H2SelectionList inline failure messages", () => {
  it("marks only the failed item, until it regenerates", async () => {
    const onRegenerateOne = vi
      .fn()
      .mockRejectedValueOnce(new Error("fail"))
      .mockResolvedValueOnce("Better heading");
    const { user, onToast } = setup({ onRegenerateOne });
    await user.click(screen.getByRole("button", { name: "Show all 3 headings" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await user.click(screen.getAllByTitle("Regenerate")[0]);
    expect(screen.getByRole("alert")).toHaveTextContent("Failed to regenerate");
    expect(onToast).toHaveBeenCalledWith("Failed to regenerate");

    await user.click(screen.getAllByTitle("Regenerate")[0]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getAllByRole("textbox")[0]).toHaveValue("Better heading");
  });

  it("surfaces the AI service's own message", async () => {
    const quota = Object.assign(new Error("AI quota reached."), { name: "AiProxyError" });
    const { user } = setup({ onRegenerateOne: vi.fn().mockRejectedValue(quota) });
    await user.click(screen.getByTitle("Regenerate"));
    expect(screen.getByRole("alert")).toHaveTextContent("AI quota reached.");
  });
});
