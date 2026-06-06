export function applyPicoExtractResult(data, { updatePico, updateTherapeuticArea }) {
  const { therapeuticArea, warnings, ...picoFields } = data;
  updatePico(picoFields);
  if (therapeuticArea?.primary) {
    updateTherapeuticArea({
      primary: therapeuticArea.primary,
      secondary: therapeuticArea.secondary || ''
    });
  }
  return warnings || [];
}
