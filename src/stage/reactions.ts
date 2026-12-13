import type { ToyReaction } from '../state/useStage';

export interface ReactionVisualState {
  label: string;
  liftY: number;
  tiltZ: number;
  speakBounce: boolean;
  slowNod: boolean;
  showSweat: boolean;
  showShhBubble: boolean;
  fillerShake: boolean;
  showCameraArrow: boolean;
  showThreeDots: boolean;
  showSparkles: boolean;
  showConfetti: boolean;
  sidekickSpin: boolean;
}

export function getReactionVisual(reaction: ToyReaction): ReactionVisualState {
  switch (reaction) {
    case 'speaking':
      return {
        label: 'Speaking question aloud',
        liftY: 0,
        tiltZ: 0,
        speakBounce: true,
        slowNod: false,
        showSweat: false,
        showShhBubble: false,
        fillerShake: false,
        showCameraArrow: false,
        showThreeDots: false,
        showSparkles: false,
        showConfetti: false,
        sidekickSpin: false,
      };
    case 'listening':
      return {
        label: 'Listening attentively',
        liftY: 10,
        tiltZ: (-3 * Math.PI) / 180,
        speakBounce: false,
        slowNod: true,
        showSweat: false,
        showShhBubble: false,
        fillerShake: false,
        showCameraArrow: false,
        showThreeDots: false,
        showSparkles: false,
        showConfetti: false,
        sidekickSpin: false,
      };
    case 'slowdown':
      return {
        label: 'Whoa, slow down a touch!',
        liftY: 0,
        tiltZ: 0,
        speakBounce: false,
        slowNod: false,
        showSweat: true,
        showShhBubble: false,
        fillerShake: false,
        showCameraArrow: false,
        showThreeDots: false,
        showSparkles: false,
        showConfetti: false,
        sidekickSpin: false,
      };
    case 'fillers':
      return {
        label: 'Try a silent pause instead of fillers',
        liftY: 0,
        tiltZ: 0,
        speakBounce: false,
        slowNod: false,
        showSweat: false,
        showShhBubble: true,
        fillerShake: true,
        showCameraArrow: false,
        showThreeDots: false,
        showSparkles: false,
        showConfetti: false,
        sidekickSpin: false,
      };
    case 'eyecontact':
      return {
        label: 'Look toward the camera lens',
        liftY: 0,
        tiltZ: (10 * Math.PI) / 180,
        speakBounce: false,
        slowNod: false,
        showSweat: false,
        showShhBubble: false,
        fillerShake: false,
        showCameraArrow: true,
        showThreeDots: false,
        showSparkles: false,
        showConfetti: false,
        sidekickSpin: false,
      };
    case 'thinking':
      return {
        label: 'Thinking about your answer…',
        liftY: 0,
        tiltZ: (3 * Math.PI) / 180,
        speakBounce: false,
        slowNod: false,
        showSweat: false,
        showShhBubble: false,
        fillerShake: false,
        showCameraArrow: false,
        showThreeDots: true,
        showSparkles: false,
        showConfetti: false,
        sidekickSpin: false,
      };
    case 'proud':
      return {
        label: 'Great pace and clarity!',
        liftY: 0,
        tiltZ: 0,
        speakBounce: false,
        slowNod: false,
        showSweat: false,
        showShhBubble: false,
        fillerShake: false,
        showCameraArrow: false,
        showThreeDots: false,
        showSparkles: true,
        showConfetti: false,
        sidekickSpin: false,
      };
    case 'celebrate':
      return {
        label: 'Session complete!',
        liftY: 0,
        tiltZ: 0,
        speakBounce: false,
        slowNod: false,
        showSweat: false,
        showShhBubble: false,
        fillerShake: false,
        showCameraArrow: false,
        showThreeDots: false,
        showSparkles: true,
        showConfetti: true,
        sidekickSpin: true,
      };
    case 'idle':
    default:
      return {
        label: 'Ready and attentive',
        liftY: 0,
        tiltZ: 0,
        speakBounce: false,
        slowNod: false,
        showSweat: false,
        showShhBubble: false,
        fillerShake: false,
        showCameraArrow: false,
        showThreeDots: false,
        showSparkles: false,
        showConfetti: false,
        sidekickSpin: false,
      };
  }
}
