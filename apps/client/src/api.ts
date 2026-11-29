import { ErrorResponseSchema, JoinRoomResponseSchema, type JoinRoomResponse } from '@arena/shared';

export class ApiClientError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export class ApiClient {
  constructor(private readonly fetcher: typeof fetch = (...args) => fetch(...args)) {}

  createRoom(name: string): Promise<JoinRoomResponse> {
    return this.post('/api/rooms', { name });
  }

  joinRoom(code: string, name: string): Promise<JoinRoomResponse> {
    return this.post(`/api/rooms/${encodeURIComponent(code.trim().toUpperCase())}/join`, { name });
  }

  private async post(url: string, body: unknown): Promise<JoinRoomResponse> {
    let response: Response;
    try {
      response = await this.fetcher(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      throw new ApiClientError('network_error', 'Cannot reach the server');
    }

    const payload: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      const error = ErrorResponseSchema.safeParse(payload);
      throw error.success
        ? new ApiClientError(error.data.error.code, error.data.error.message)
        : new ApiClientError('unknown', `Request failed (${response.status})`);
    }
    return JoinRoomResponseSchema.parse(payload);
  }
}
