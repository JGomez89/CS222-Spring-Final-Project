import { createContext, useContext } from 'react';
import { useProjectIntelChecks } from '../hooks/useProjectIntelChecks.js';

const ProjectIntelChecksContext = createContext({
  forceRunAllChecks: async () => {}
});

export function ProjectIntelChecksProvider({ children }) {
  const checks = useProjectIntelChecks();
  return (
    <ProjectIntelChecksContext.Provider value={checks}>
      {children}
    </ProjectIntelChecksContext.Provider>
  );
}

export function useProjectIntelChecksContext() {
  return useContext(ProjectIntelChecksContext);
}
