export interface MotionRecord {
  id: string;
  label: string | null;
  open: string | null;
  inert: boolean;
  hidden: string | null;
  frames: ComputedKeyframe[];
}
declare global {
  interface Window {
    __dvMotionRecords: MotionRecord[];
  }
}
