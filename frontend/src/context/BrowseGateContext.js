import { createContext, useContext } from 'react';

export const BrowseGateContext = createContext(null);

export function useBrowseGate() {
    return useContext(BrowseGateContext);
}
