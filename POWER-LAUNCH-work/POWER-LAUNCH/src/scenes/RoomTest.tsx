import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { PlaceRoom, PlaceKind } from '../components/PlaceRoom';
const K: PlaceKind[] = ['garage', 'office', 'dorm', 'warehouse'];
export const RoomTest = () => { const f = useCurrentFrame(); const kind = K[Math.floor(f / 10) % 4];
  return <AbsoluteFill style={{ filter: 'grayscale(1) contrast(1.3) brightness(1.05)' }}><PlaceRoom kind={kind} progress={(f % 10) / 9} lamp={1} /></AbsoluteFill>; };
