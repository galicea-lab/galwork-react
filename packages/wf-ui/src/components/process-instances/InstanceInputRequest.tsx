// 2026-11-27: krok systemowy czeka na dane od użytkownika (`input_request`
// z huba, np. brak daty „Obowiązuje od”) - formularz tylko brakujących pól,
// zapis przez POST /process-instances/{id}/input i od razu wykonanie kroku.
import React, { useMemo, useState } from 'react';
import { Icon } from '@iconify/react';
import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import { extractApiError } from '../../client';
import { SchemaForm } from '@galicea-lab/rjsf-widgets';
import type {
  ProcessInstanceInputDocument,
  ProcessInstanceInputRequest,
} from '../../types/processInstances';

interface InstanceInputRequestProps {
  request: ProcessInstanceInputRequest;
  /** Brak - użytkownik nie może uzupełnić danych (tylko komunikat). */
  onSubmit?: (data: Record<string, unknown>) => Promise<unknown>;
  /** 2026-11-27: wgranie pliku, na który czeka krok - hub od razu wykonuje krok. */
  onUploadDocument?: (file: File, document: ProcessInstanceInputDocument) => Promise<unknown>;
}

const isPdfFile = (file: File): boolean =>
  file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

/** 2026-11-27: krok czeka na plik - nowy dokument główny albo nowa wersja dokumentu. */
const DocumentUpload: React.FC<{
  document: ProcessInstanceInputDocument;
  onUpload?: (file: File, document: ProcessInstanceInputDocument) => Promise<unknown>;
}> = ({ document, onUpload }) => {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const what = document.document_id
    ? `nową wersję${document.pdf ? ' PDF' : ''} dokumentu „${document.title ?? ''}”`
    : `dokument ${document.role === 'main' ? 'główny ' : ''}${document.pdf ? '(PDF)' : ''}`.trim();

  if (!onUpload) {
    return <p className="mt-2 text-amber-800">Dodaj {what} w dokumentach sprawy.</p>;
  }

  const handleUpload = async () => {
    if (!file) {
      setError('Wybierz plik.');
      return;
    }
    if (document.pdf && !isPdfFile(file)) {
      setError('Ten krok wymaga pliku PDF (rozszerzenie .pdf).');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      await onUpload(file, document);
      setFile(null);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mt-3 space-y-2">
      <label className="block font-semibold">Dodaj {what}</label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="file"
          accept={document.pdf ? 'application/pdf,.pdf' : undefined}
          disabled={uploading}
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            setError(null);
          }}
          className="min-w-0 flex-1 rounded-lg border border-amber-100 bg-white px-3 py-2 text-xs text-slate-800 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-2 file:py-1 file:text-xs file:font-medium file:text-slate-700"
        />
        <button
          type="button"
          disabled={uploading || !file}
          onClick={handleUpload}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
        >
          <Icon
            icon={uploading ? 'mdi:loading' : 'mdi:upload'}
            className={`h-4 w-4 ${uploading ? 'animate-spin' : ''}`}
          />
          Wgraj i kontynuuj
        </button>
      </div>
      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700"
        >
          <Icon icon="mdi:alert-circle" className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};

const isEmpty = (value: unknown): boolean =>
  value == null || (typeof value === 'string' && value.trim() === '');

export const InstanceInputRequest: React.FC<InstanceInputRequestProps> = ({
  request,
  onSubmit,
  onUploadDocument,
}) => {
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { schema, uiSchema } = useMemo(() => {
    const properties: Record<string, unknown> = {};
    const ui: Record<string, unknown> = {};
    for (const field of request.fields) {
      properties[field.key] = { title: field.title, ...field.json_schema };
      if (field.ui_schema && Object.keys(field.ui_schema).length > 0) ui[field.key] = field.ui_schema;
    }
    return {
      schema: {
        type: 'object',
        required: request.fields.map((f) => f.key),
        properties,
      } as RJSFSchema,
      uiSchema: ui as UiSchema,
    };
  }, [request]);

  const missing = request.fields.filter((field) => isEmpty(formData[field.key]));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!onSubmit) return;
    if (missing.length > 0) {
      setError(
        `Uzupełnij: ${missing.map((f) => `„${f.title}”`).join(', ')}. ` +
          'Datę wpisz w całości (dzień, miesiąc i rok).'
      );
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const data: Record<string, unknown> = {};
      for (const field of request.fields) data[field.key] = formData[field.key];
      await onSubmit(data);
      setFormData({});
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="status"
      className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900"
    >
      <div className="flex items-start gap-2">
        <Icon icon="mdi:form-textbox" className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="min-w-0 flex-1">
          <p className="font-bold">
            Sprawa czeka na uzupełnienie danych - krok „{request.step}”
          </p>
          <p className="mt-1">{request.message}</p>

          {request.document && (
            <DocumentUpload document={request.document} onUpload={onUploadDocument} />
          )}

          {request.fields.length === 0 ? null : onSubmit ? (
            <form onSubmit={handleSubmit} noValidate className="mt-3 space-y-3">
              <div className="rounded-lg border border-amber-100 bg-white p-3 text-slate-800">
                <SchemaForm
                  schema={schema}
                  uiSchema={uiSchema}
                  formData={formData}
                  disabled={saving}
                  onChange={(data) => {
                    setFormData(data);
                    setError(null);
                  }}
                />
              </div>
              {error && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700"
                >
                  <Icon icon="mdi:alert-circle" className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
                >
                  <Icon
                    icon={saving ? 'mdi:loading' : 'mdi:content-save'}
                    className={`h-4 w-4 ${saving ? 'animate-spin' : ''}`}
                  />
                  Zapisz i kontynuuj
                </button>
              </div>
            </form>
          ) : (
            <p className="mt-2 text-amber-800">
              Dane może uzupełnić osoba prowadząca sprawę albo administrator obiegu.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default InstanceInputRequest;
