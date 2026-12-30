export function wheelPoint(radius: number, deg: number): { x: number; y: number } {
  const radians = (deg * Math.PI) / 180;
  return { x: radius * Math.cos(radians), y: radius * Math.sin(radians) };
}

export function round(value: number): number {
  return Math.round(value * 100) / 100;
}

export function annularPath(
  inner: number,
  outer: number,
  startDeg: number,
  endDeg: number,
): string {
  const outerStart = wheelPoint(outer, startDeg);
  const outerEnd = wheelPoint(outer, endDeg);
  const innerEnd = wheelPoint(inner, endDeg);
  const innerStart = wheelPoint(inner, startDeg);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return [
    `M ${round(outerStart.x)} ${round(outerStart.y)}`,
    `A ${outer} ${outer} 0 ${largeArc} 1 ${round(outerEnd.x)} ${round(outerEnd.y)}`,
    `L ${round(innerEnd.x)} ${round(innerEnd.y)}`,
    `A ${inner} ${inner} 0 ${largeArc} 0 ${round(innerStart.x)} ${round(innerStart.y)}`,
    "Z",
  ].join(" ");
}

export function splitWheelLabel(label: string): string[] {
  const words = label.split(" ").filter(Boolean);
  if (words.length <= 1) return [label];
  const target = label.length / 2;
  let best = 1;
  let bestDistance = Infinity;
  for (let index = 1; index < words.length; index += 1) {
    const width = words.slice(0, index).join(" ").length;
    const distance = Math.abs(width - target);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = index;
    }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}
