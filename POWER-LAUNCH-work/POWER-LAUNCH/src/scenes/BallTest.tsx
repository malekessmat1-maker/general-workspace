import { AbsoluteFill } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { TennisBall } from '../components/Hero3D';
export const BallTest = () => <AbsoluteFill style={{ background: '#222' }}>
  <ThreeCanvas width={960} height={540} camera={{ position: [0, 0, 20], fov: 30 }}><directionalLight position={[-4, 6, 8]} intensity={3} /><mesh><sphereGeometry args={[2, 32, 32]} /><meshStandardMaterial color="orange" /></mesh></ThreeCanvas>
  <div style={{ position: 'absolute', left: 960, top: 0, width: 960, height: 540 }}><TennisBall w={960} h={540} x={480} y={270} rot={[0.3, 0.5, 0]} r={2} /></div>
</AbsoluteFill>;
