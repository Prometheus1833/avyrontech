import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { StrictMode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import AiProjectPage from "../pages/intern/AiProjectPage";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MetaConnectionPanel from "../components/dashboard/MetaConnectionPanel";
import MetaDeliveryPanel from "../components/dashboard/MetaDeliveryPanel";
import type { SocialContent } from "../lib/socialManagerApi";

const api = vi.hoisted(() => ({
  completeMeta: vi.fn(),
  metaConnection: vi.fn(),
  metaDeliveries: vi.fn(),
  scheduleMeta: vi.fn(),
  disconnectMeta: vi.fn(),
}));
vi.mock("../lib/socialManagerApi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/socialManagerApi")>()),
  socialManagerApi: api,
}));

vi.mock("../lib/aiProjectsApi", () => ({
  aiProjectsApi: { detail: () => new Promise(() => {}) },
}));
vi.mock("../lib/seo", () => ({ setPageMeta: vi.fn() }));

function CurrentLocation() {
  return <output data-testid="location">{useLocation().search}</output>;
}
const account = {
  channel: "instagram",
  ready: true,
  accountId: "123",
  label: "@avyron",
  verifiedAt: 1,
};
const item: SocialContent = {
  id: "post",
  generated_by_agent: null,
  title: "Test",
  caption: "Text aprobat.",
  channels_json: '["instagram"]',
  format: "post",
  objective: "visibility",
  status: "approved",
  visual_direction: "",
  cta: "",
  hashtags_json: "[]",
  created_at: 4,
  updated_at: 5,
  scheduled_at: null,
  published_at: null,
  expires_at: Date.now() + 86400000,
};
const showDelivery = (
  options: Partial<React.ComponentProps<typeof MetaDeliveryPanel>> = {},
) =>
  render(
    <MemoryRouter>
      <MetaDeliveryPanel
        projectId="p"
        item={item}
        channels={["instagram"]}
        canSchedule
        {...options}
      />
    </MemoryRouter>,
  );

describe("AVYRON native publishing controls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.metaConnection.mockResolvedValue({
      configured: true,
      channels: [account],
      canConnect: true,
    });
    api.metaDeliveries.mockResolvedValue({ deliveries: [] });
  });
  afterEach(cleanup);

  it("exchanges the OAuth callback once and scrubs its parameters in StrictMode", async () => {
    api.completeMeta.mockResolvedValue({});
    render(
      <StrictMode>
        <MemoryRouter
          initialEntries={[
            "/intern/ai-projects/avyron-web?code=one-time-code&state=state&extra=keep",
          ]}
        >
          <Routes>
            <Route
              path="/intern/ai-projects/:slug"
              element={
                <>
                  <AiProjectPage />
                  <CurrentLocation />
                </>
              }
            />
          </Routes>
        </MemoryRouter>
      </StrictMode>,
    );
    await waitFor(() =>
      expect(screen.getByTestId("location")).toHaveTextContent(
        "?extra=keep&section=channels",
      ),
    );
    expect(screen.getByTestId("location")).not.toHaveTextContent("code=");
    expect(api.completeMeta).toHaveBeenCalledTimes(1);
    expect(api.completeMeta).toHaveBeenCalledWith(
      "aip_avyron_web",
      "one-time-code",
      "state",
    );
  });

  it("binds scheduling to the chosen account, approved revision and confirmed photo", async () => {
    showDelivery();
    const select = await screen.findByLabelText("Destinație");
    fireEvent.change(select, { target: { value: "instagram" } });
    const checkbox = screen.getByRole("checkbox");
    const button = screen.getByRole("button", {
      name: "Programează publicarea",
    });
    fireEvent.click(checkbox);
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/fotografiei JPEG/), {
      target: { value: "https://example.com/approved.jpg" },
    });
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);
    fireEvent.click(button);
    await waitFor(() =>
      expect(api.scheduleMeta).toHaveBeenCalledWith("p", "post", {
        channel: "instagram",
        accountId: "123",
        placement: "feed",
        caption: item.caption,
        expectedUpdatedAt: 5,
        scheduledAt: expect.any(Number),
        confirmed: true,
        imageUrl: "https://example.com/approved.jpg",
      }),
    );
  });

  it("publishes the matching Threads caption and keeps other accounts' variants out of the preview", async () => {
    api.metaConnection.mockResolvedValue({
      configured: true,
      canConnect: true,
      channels: [
        { ...account, channel: "threads", accountId: "789", label: "@avyron" },
      ],
    });
    showDelivery({
      channels: ["threads"],
      variants: [
        {
          channel: "threads",
          account: "other",
          placement: "feed",
          caption: "Other account content",
        },
        {
          channel: "threads",
          account: "",
          placement: "feed",
          caption: "Text Threads aprobat",
          altText: "Descrierea imaginii aprobate",
        },
        {
          channel: "threads",
          account: "",
          placement: "story",
          caption: "Other placement content",
        },
      ],
    });
    fireEvent.change(await screen.findByLabelText("Destinație"), {
      target: { value: "threads" },
    });
    expect(screen.getByLabelText("Textul care se publică")).toHaveTextContent(
      "Text Threads aprobat",
    );
    expect(screen.queryByText("Other account content")).toBeNull();
    expect(screen.queryByText("Other placement content")).toBeNull();
    fireEvent.change(screen.getByLabelText("Tip de conținut"), {
      target: { value: "photo" },
    });
    fireEvent.change(screen.getByLabelText("Adresă HTTPS a fotografiei"), {
      target: { value: "https://example.com/photo.jpg" },
    });
    const altInput = screen.getByLabelText(/Text alternativ pentru fișier/);
    expect(altInput).toHaveValue("Descrierea imaginii aprobate");
    const approve = screen.getByRole("checkbox");
    fireEvent.click(approve);
    fireEvent.change(altInput, {
      target: { value: "Descrierea exactă a fotografiei" },
    });
    expect(approve).not.toBeChecked();
    fireEvent.click(approve);
    fireEvent.change(screen.getByLabelText("Cine poate răspunde pe Threads"), {
      target: { value: "followers_only" },
    });
    expect(approve).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: "Programează publicarea" }),
    );
    await waitFor(() =>
      expect(api.scheduleMeta).toHaveBeenCalledWith(
        "p",
        "post",
        expect.objectContaining({
          channel: "threads",
          placement: "feed",
          caption: "Text Threads aprobat",
          altText: "Descrierea exactă a fotografiei",
          replyControl: "followers_only",
        }),
      ),
    );
  });

  it.each(["story", "reel"] as const)(
    "requires %s media and schedules the approved placement",
    async (format) => {
      showDelivery({ item: { ...item, format } });
      fireEvent.change(await screen.findByLabelText("Destinație"), {
        target: { value: "instagram" },
      });
      if (format === "story")
        fireEvent.change(screen.getByLabelText("Tip de conținut"), {
          target: { value: "video" },
        });
      fireEvent.click(screen.getByRole("checkbox"));
      const submit = screen.getByRole("button", {
        name: "Programează publicarea",
      });
      expect(submit).toBeDisabled();
      fireEvent.change(screen.getByLabelText("Adresă HTTPS a videoclipului"), {
        target: { value: "https://example.com/film.mp4" },
      });
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.click(submit);
      await waitFor(() =>
        expect(api.scheduleMeta).toHaveBeenCalledWith(
          "p",
          "post",
          expect.objectContaining({
            placement: format,
            videoUrl: "https://example.com/film.mp4",
          }),
        ),
      );
      expect(api.scheduleMeta.mock.calls[0][2].caption).toBe(
        format === "story" ? undefined : item.caption,
      );
    },
  );

  it("does not offer a duplicate for an uncertain provider result", async () => {
    api.metaDeliveries.mockResolvedValue({
      deliveries: [
        {
          id: "d",
          content_id: "post",
          account_id: "123",
          channel: "instagram",
          scheduled_at: Date.now(),
          status: "reconcile",
          error_code: null,
          external_id: null,
        },
      ],
    });
    showDelivery();
    expect(await screen.findByText(/Rezultat incert/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Programează publicarea" }),
    ).toBeNull();
  });

  it("hides write controls from viewers and requires confirmation to disconnect", async () => {
    api.metaConnection.mockResolvedValueOnce({
      configured: true,
      channels: [account],
      canConnect: false,
    });
    const first = render(<MetaConnectionPanel projectId="p" />);
    expect(
      await screen.findByText(/Conexiune verificată pentru publicare/),
    ).toBeVisible();
    expect(screen.queryByText("Autorizează în Meta")).toBeNull();
    first.unmount();
    render(<MetaConnectionPanel projectId="p" />);
    fireEvent.click(await screen.findByText("Deconectează Meta"));
    expect(api.disconnectMeta).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Confirmă deconectarea"));
    await waitFor(() =>
      expect(api.disconnectMeta).toHaveBeenCalledWith("p", "meta"),
    );
  });
});
