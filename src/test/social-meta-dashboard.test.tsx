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
vi.mock("../lib/socialManagerApi", () => ({
  socialManagerApi: api,
  metaChannelNames: { facebook: "Facebook", instagram: "Instagram" },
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
const showDelivery = () =>
  render(
    <MemoryRouter>
      <MetaDeliveryPanel
        projectId="p"
        item={item}
        channels={["instagram"]}
        canSchedule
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
        expectedUpdatedAt: 5,
        scheduledAt: expect.any(Number),
        confirmed: true,
        imageUrl: "https://example.com/approved.jpg",
      }),
    );
  });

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
    await waitFor(() => expect(api.disconnectMeta).toHaveBeenCalledWith("p"));
  });
});
