// Optional scene metadata for Replit workspace integrations. When the
// workspace's scene controls are enabled for this project, a viewer's click on
// a scene segment scopes their next chat request to that scene's source file.
// Fill one entry per SCENE_DURATIONS key in VideoTemplate.tsx only when a
// skill reference asks for it; otherwise leave the map empty. Scenes missing
// from the map still play and can be jumped to.
//
// Example:
//   export const SCENE_DETAILS: Record<string, SceneDetails> = {
//     open: { title: 'Intro', filePath: 'src/components/video/video_scenes/Scene1.tsx' },
//   };

export interface SceneDetails {
  title: string;
  filePath: string;
}

export const SCENE_DETAILS: Record<string, SceneDetails> = {
  scene1: { title: 'Soul Food Welcome', filePath: 'src/components/video/video_scenes/Scene1.tsx' },
  scene2: { title: 'Serve the Order', filePath: 'src/components/video/video_scenes/Scene2.tsx' },
  scene3: { title: 'Unlimited Levels', filePath: 'src/components/video/video_scenes/Scene3.tsx' },
  scene4: { title: 'Back End Stockroom', filePath: 'src/components/video/video_scenes/Scene4.tsx' },
  scene5: { title: 'One More Order', filePath: 'src/components/video/video_scenes/Scene5.tsx' },
};
