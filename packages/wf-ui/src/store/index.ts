//  slice'y obiegów - aplikacja dokłada `wfReducers` do swojego
// `configureStore({ reducer: { ...wfReducers, ...własne } })`.
import type { Reducer } from '@reduxjs/toolkit';
import processInstancesReducer, { type ProcessInstancesState } from './processInstances';
import processModelsReducer, { type ProcessModelsState } from './processModels';
import tasksReducer, { type TasksState } from './tasks';

export * from './hooks';
export * from './processInstances';
export * from './processModels';
export * from './tasks';
export { processInstancesReducer, processModelsReducer, tasksReducer };

// typ jawny - wyliczony wskazywałby wewnętrzną ścieżkę redux w .d.ts
export const wfReducers: {
  tasks: Reducer<TasksState>;
  processInstances: Reducer<ProcessInstancesState>;
  processModels: Reducer<ProcessModelsState>;
} = {
  tasks: tasksReducer,
  processInstances: processInstancesReducer,
  processModels: processModelsReducer,
};
