export function generateDiagram({ studyType, cohortA, cohortB, indexEvent, psmRequired }) {
  const nodes = [
    { id: 'network', label: 'TriNetX Network (n=yyy,yyy)', x: 120, y: 10, w: 160, h: 36 },
    { id: 'inclusion', label: 'Inclusion criteria applied', x: 120, y: 60, w: 160, h: 36 },
    { id: 'exclusion', label: 'Exclusion criteria applied', x: 120, y: 110, w: 160, h: 36 },
    { id: 'cohortA', label: `Cohort A: ${cohortA?.description || 'Exposed'} (n=yyy,yyy)`, x: 20, y: 170, w: 160, h: 40 },
    { id: 'cohortB', label: `Cohort B: ${cohortB?.description || 'Comparator'} (n=yyy,yyy)`, x: 220, y: 170, w: 160, h: 40 }
  ];

  if (psmRequired) {
    nodes.push({ id: 'psm', label: 'PSM matched pairs (n=yyy,yyy)', x: 120, y: 230, w: 160, h: 36 });
    nodes.push({ id: 'outcomes', label: 'Primary outcome analysis', x: 120, y: 280, w: 160, h: 36 });
  } else {
    nodes.push({ id: 'outcomes', label: 'Outcome analysis', x: 120, y: 230, w: 160, h: 36 });
  }

  const edges = [
    { x1: 200, y1: 46, x2: 200, y2: 60 },
    { x1: 200, y1: 96, x2: 200, y2: 110 },
    { x1: 200, y1: 146, x2: 100, y2: 170 },
    { x1: 200, y1: 146, x2: 300, y2: 170 }
  ];

  if (psmRequired) {
    edges.push({ x1: 100, y1: 210, x2: 200, y2: 230 });
    edges.push({ x1: 300, y1: 210, x2: 200, y2: 230 });
    edges.push({ x1: 200, y1: 266, x2: 200, y2: 280 });
  } else {
    edges.push({ x1: 100, y1: 210, x2: 200, y2: 230 });
    edges.push({ x1: 300, y1: 210, x2: 200, y2: 230 });
  }

  return {
    diagramSpec: { nodes, edges, indexEvent: indexEvent?.description, studyType }
  };
}
