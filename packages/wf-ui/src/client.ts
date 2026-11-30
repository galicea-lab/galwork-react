// 2026-11-28: klient HTTP obiegów - aplikacja przekazuje swój egzemplarz
// axios (adres huba, token Keycloak) przez `configureWfUi` przed pierwszym
// żądaniem; moduły api/* pobierają go przez `wfClient()`.
import axios, { AxiosError, AxiosInstance } from 'axios';

let client: AxiosInstance | null = null;

export interface WfUiOptions {
  /** Klient axios aplikacji z `baseURL` API obiegów (np. `/v1/wf`) i nagłówkiem autoryzacji. */
  apiClient: AxiosInstance;
}

export const configureWfUi = (options: WfUiOptions): void => {
  client = options.apiClient;
};

export const wfClient = (): AxiosInstance => {
  if (!client) {
    throw new Error('@galicea-lab/wf-ui: brak klienta API - wywołaj configureWfUi({ apiClient }) przy starcie aplikacji');
  }
  return client;
};

export const extractApiError = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const axiosErr = error as AxiosError<{ detail?: string | Array<{ msg?: string; loc?: string[] }> }>;
    const data = axiosErr.response?.data;
    if (data?.detail) {
      if (typeof data.detail === 'string') {
        return data.detail;
      }
      if (Array.isArray(data.detail)) {
        return data.detail.map((d) => d.msg || JSON.stringify(d)).join(', ');
      }
    }
    if (axiosErr.message) {
      return axiosErr.message;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Wystąpił nieznany błąd podczas komunikacji z serwerem.';
};
