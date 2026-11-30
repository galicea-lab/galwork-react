// typowane hooki dla komponentów pakietu - stan aplikacji musi
// mieć klucze `tasks`, `processInstances`, `processModels` (zob. `wfReducers`).
import type { ThunkDispatch, UnknownAction } from '@reduxjs/toolkit';
import { TypedUseSelectorHook, useDispatch, useSelector } from 'react-redux';
import type { ProcessInstancesState } from './processInstances';
import type { ProcessModelsState } from './processModels';
import type { TasksState } from './tasks';

export interface WfState {
  tasks: TasksState;
  processInstances: ProcessInstancesState;
  processModels: ProcessModelsState;
}

export type WfDispatch = ThunkDispatch<WfState, unknown, UnknownAction>;

export const useWfDispatch = () => useDispatch<WfDispatch>();
export const useWfSelector: TypedUseSelectorHook<WfState> = useSelector;
