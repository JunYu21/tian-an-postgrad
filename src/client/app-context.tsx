import { createContext, useContext } from 'react';
import type { DocumentDetail, DocumentMeta } from '../shared/types';

export interface AppContextValue {
  path: string;
  navigate: (to: string) => void;
  docs: DocumentMeta[];
  docsLoading: boolean;
  docsError: string;
  refreshDocs: () => Promise<void>;
  loadDoc: (id: string, force?: boolean) => Promise<DocumentDetail>;
  clearDocCache: () => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('AppContext is not ready');
  return value;
}
