// Wspólny interfejs obiegów (zadania, instancje, modele) dla
// galwork-dashboard, galwork-arena i galwork-edu - typy, API huba, slice'y
// Redux i komponenty. Wcześniej trzy kopie tych samych plików w aplikacjach.
// extractApiError zostaje wewnętrzny - aplikacje mają własny w api/client
export { configureWfUi, wfClient, type WfUiOptions } from './client';

export * from './types/common';
export * from './types/comments';
export * from './types/forms';
export * from './types/processInstances';
export * from './types/processModels';
export * from './types/rollouts';
export * from './types/tasks';

export * from './api/forms';
export * from './api/processInstances';
export * from './api/processModels';
export * from './api/rollouts';
export * from './api/tasks';

export * from './store';

export * from './components/common/Badge';
export * from './components/common/ConfirmDialog';
export * from './components/common/EmptyState';
export * from './components/common/LoadingSpinner';
export * from './components/common/Modal';
export * from './components/common/Pagination';
export * from './components/common/TableHeader';
export * from './components/comments/CommentForm';
export * from './components/comments/CommentList';
export * from './components/rollouts/ProcessRollouts';
export * from './components/tasks';
export * from './components/process-instances';
export * from './components/process-models';
