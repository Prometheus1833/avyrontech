export type ThreadsAccount = { accountId: string; accessToken: string };
export class ThreadsError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export async function threadsRequest<T>(
  path: string,
  options: {
    bearer?: string;
    body?: URLSearchParams;
    query?: Record<string, string>;
  } = {},
): Promise<T> {
  const url = new URL("https://graph.threads.com/" + path);
  if (options.query) url.search = new URLSearchParams(options.query).toString();
  try {
    const response = await fetch(url, {
      method: options.body ? "POST" : "GET",
      body: options.body,
      headers: options.bearer
        ? { Authorization: "Bearer " + options.bearer }
        : {},
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      const error = (await response.json().catch(() => null)) as {
        error?: { code?: number };
      } | null;
      throw new ThreadsError(
        [10, 190, 200].includes(error?.error?.code ?? 0) ||
        [401, 403].includes(response.status)
          ? "threads_access_denied"
          : "threads_provider_unavailable",
      );
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ThreadsError) throw error;
    throw new ThreadsError("threads_provider_unavailable");
  }
}
function id(value: unknown) {
  if (typeof value !== "string" || !/^\d{1,32}$/.test(value))
    throw new ThreadsError("threads_invalid_provider_id");
  return value;
}
export async function createThreadsContainer(
  account: ThreadsAccount,
  input: {
    caption: string;
    imageUrl: string | null;
    videoUrl: string | null;
    altText?: string | null;
    replyControl?: string | null;
  },
) {
  if (input.imageUrl && input.videoUrl)
    throw new ThreadsError("threads_invalid_media");
  const body = new URLSearchParams({
    media_type: input.imageUrl ? "IMAGE" : input.videoUrl ? "VIDEO" : "TEXT",
    text: input.caption,
  });
  if (input.imageUrl) body.set("image_url", input.imageUrl);
  if (input.videoUrl) body.set("video_url", input.videoUrl);
  if (input.altText != null) {
    if (
      (!input.imageUrl && !input.videoUrl) ||
      !input.altText.trim() ||
      Array.from(input.altText).length > 1000
    )
      throw new ThreadsError("threads_invalid_alt_text");
    body.set("alt_text", input.altText);
  }
  if (input.replyControl != null) {
    if (
      ![
        "everyone",
        "accounts_you_follow",
        "followers_only",
        "mentioned_only",
      ].includes(input.replyControl)
    )
      throw new ThreadsError("threads_invalid_reply_control");
    body.set("reply_control", input.replyControl);
  }
  const data = await threadsRequest<{ id?: string }>(
    "v1.0/" + id(account.accountId) + "/threads",
    { bearer: account.accessToken, body },
  );
  return id(data.id);
}
export async function readThreadsContainer(
  account: ThreadsAccount,
  containerId: string,
): Promise<"FINISHED" | "PUBLISHED" | "IN_PROGRESS" | "ERROR"> {
  const { status } = await threadsRequest<{ status?: string }>(
    "v1.0/" + id(containerId),
    { bearer: account.accessToken, query: { fields: "status" } },
  );
  if (
    status === "FINISHED" ||
    status === "PUBLISHED" ||
    status === "IN_PROGRESS"
  )
    return status;
  return "ERROR";
}
export async function publishThreadsContainer(
  account: ThreadsAccount,
  containerId: string,
) {
  const result = await threadsRequest<{ id?: string }>(
    "v1.0/" + id(account.accountId) + "/threads_publish",
    {
      bearer: account.accessToken,
      body: new URLSearchParams({ creation_id: id(containerId) }),
    },
  );
  return id(result.id);
}
