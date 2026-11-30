# @galicea-lab/wf-ui

Wspólny interfejs obiegów (galwork-hub, `/v1/wf`) dla galwork-dashboard,
galwork-arena i galwork-edu. Wcześniej każda z tych aplikacji miała własną
kopię tych samych plików, więc każda zmiana API huba wymagała trzech poprawek.

Zawartość:

- typy kontraktu huba: zadania, instancje, modele, formularze, wdrożenia, komentarze,
- API: `tasksApi`, `processInstancesApi`, `processModelsApi`, `formsApi`, `rolloutsApi`,
- Redux: slice'y `tasks`, `processInstances`, `processModels` (`wfReducers`, thunki, akcje),
- komponenty: zadania (`TaskList`, `TaskDetail`, `TaskCompleteModal` z przyciskami
  decyzji bramki, `TaskClaimModal`, `TaskQuickActions`), instancje
  (`ProcessInstanceList`, `ProcessInstanceDetail`, `StartProcessInstanceModal`,
  `InstanceInputRequest`, `RelatedInstances`), modele (`ProcessModelList`,
  `ProcessModelDetail`, `ProcessModelVersionModal`), `ProcessRollouts`, komentarze
  oraz wspólne elementy (`Modal`, `Badge`, `Pagination`, `ConfirmDialog`, …).

Strony (`pages/`) i elementy specyficzne dla aplikacji zostają w aplikacjach.

## Użycie

```ts
// src/store/index.ts
import { configureStore } from '@reduxjs/toolkit';
import { configureWfUi, wfReducers } from '@galicea-lab/wf-ui';
import { apiClient } from '@/api/client';

// klient aplikacji: baseURL huba (`/v1/wf`) i token Keycloak
configureWfUi({ apiClient });

export const store = configureStore({
  reducer: { ...wfReducers, /* slice'y aplikacji */ },
});
```

```tsx
import { TaskCompleteModal, completeTask, type MyTaskItem } from '@galicea-lab/wf-ui';
```

Stan aplikacji musi mieć klucze `tasks`, `processInstances`, `processModels`:
komponenty czytają je przez `useWfSelector`.

Tailwind w aplikacji musi skanować pakiet (`tailwind.config.js`, `content`):

```js
"./node_modules/@galicea-lab/wf-ui/dist/**/*.{js,mjs}",
```

Pakiet wymaga (peer): `react`, `next`, `react-redux`, `@reduxjs/toolkit`, `axios`,
`@iconify/react`, `@rjsf/utils`, `@galicea-lab/rjsf-widgets`.

## Zasady zmian

- Zmiana kontraktu huba (`wf/schemas`, `wf/routers`) to zmiana typów i API tutaj,
  a nie w aplikacjach.
- Funkcja potrzebna tylko jednej aplikacji zostaje w niej. Wspólny komponent może
  przyjmować opcjonalne propsy (np. `onWakeClick`), które aplikacja przekazuje albo nie.
- Pakiet wystawia tylko eksporty nazwane. Importy z `next` piszemy z rozszerzeniem
  (`next/link.js`), bo SSR Next.js ładuje pakiet jako ESM.
