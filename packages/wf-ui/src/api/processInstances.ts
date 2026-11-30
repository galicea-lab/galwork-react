import { wfClient } from '../client';
import {
  ProcessInstanceRead,
  ProcessInstanceCreate,
  ProcessInstanceAction,
  PageProcessInstanceRead,
  ProcessInstanceCounts,
  ProcessInstanceFilterParams,
  ProcessInstanceStatus,
} from '../types/processInstances';

export const processInstancesApi = {
  /**
   * 2026-11-25: liczba widocznych spraw dla wielu obiegów w jednym żądaniu.
   */
  async countByModel(processModelKeys: string[], status?: ProcessInstanceStatus): Promise<Record<string, number>> {
    if (processModelKeys.length === 0) return {};
    const params = new URLSearchParams();
    processModelKeys.forEach((key) => params.append('process_model_key', key));
    if (status) params.append('status', status);
    const response = await wfClient().get<ProcessInstanceCounts>('/process-instances/counts', { params });
    return response.data.counts;
  },

  /**
   * Pobiera stronicowaną listę instancji procesów z opcjonalnymi filtrami.
   */
  async listProcessInstances(
    params?: ProcessInstanceFilterParams
  ): Promise<PageProcessInstanceRead> {
    const response = await wfClient().get<PageProcessInstanceRead>('/process-instances', {
      params,
    });
    return response.data;
  },

  /**
   * Pobiera szczegóły pojedynczej instancji procesu.
   */
  async getProcessInstance(instanceId: string): Promise<ProcessInstanceRead> {
    const response = await wfClient().get<ProcessInstanceRead>(`/process-instances/${instanceId}`);
    return response.data;
  },

  /**
   * Startuje nową instancję procesu w silniku BPMN i zapisuje jej stan.
   */
  async startProcessInstance(data: ProcessInstanceCreate): Promise<ProcessInstanceRead> {
    const response = await wfClient().post<ProcessInstanceRead>('/process-instances', data);
    return response.data;
  },

  /**
   * 2026-11-13: ponownie wykonuje czekające kroki systemowe (serviceTask),
   * np. sprawdza status podpisu w Signius - bez czekania na cron.
   */
  async wakeProcessInstance(instanceId: string): Promise<ProcessInstanceRead> {
    const response = await wfClient().post<ProcessInstanceRead>(`/process-instances/${instanceId}/wake`);
    return response.data;
  },

  // 2026-11-27: plik dla kroku czekającego na dokument (input_request.document) -
  // nowy dokument z rolą albo nowa wersja `documentId`; hub od razu wykonuje krok
  async uploadInstanceDocument(
    instanceId: string,
    file: File,
    options: { role?: string | null; documentId?: string | null } = {}
  ): Promise<unknown> {
    const form = new FormData();
    form.append('file', file);
    if (options.documentId) form.append('document_id', options.documentId);
    else if (options.role) form.append('role', options.role);
    const response = await wfClient().post(`/process-instances/${instanceId}/documents`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    return response.data;
  },

  // 2026-11-27: dane dla kroku systemowego czekającego na użytkownika (input_request)
  async supplyProcessInstanceInput(
    instanceId: string,
    data: Record<string, unknown>,
    expectedLockVersion?: number
  ): Promise<ProcessInstanceRead> {
    const response = await wfClient().post<ProcessInstanceRead>(`/process-instances/${instanceId}/input`, {
      data,
      expected_lock_version: expectedLockVersion ?? null,
    });
    return response.data;
  },

  /**
   * Anuluje instancję procesu.
   */
  async cancelProcessInstance(
    instanceId: string,
    action: ProcessInstanceAction
  ): Promise<ProcessInstanceRead> {
    const response = await wfClient().post<ProcessInstanceRead>(
      `/process-instances/${instanceId}/cancel`,
      action
    );
    return response.data;
  },

  /**
   * Wstrzymuje (suspend) instancję procesu.
   */
  async suspendProcessInstance(
    instanceId: string,
    action: ProcessInstanceAction
  ): Promise<ProcessInstanceRead> {
    const response = await wfClient().post<ProcessInstanceRead>(
      `/process-instances/${instanceId}/suspend`,
      action
    );
    return response.data;
  },

  /**
   * Wznawia (resume) instancję procesu.
   */
  async resumeProcessInstance(
    instanceId: string,
    action: ProcessInstanceAction
  ): Promise<ProcessInstanceRead> {
    const response = await wfClient().post<ProcessInstanceRead>(
      `/process-instances/${instanceId}/resume`,
      action
    );
    return response.data;
  },
};
